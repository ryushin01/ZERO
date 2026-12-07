/**
 * 기존 DOM을 새로 만든 DOM 모양으로 고칩니다. 바뀐 속성과 글자만 손대므로
 * 다시 그려도 초점, 스크롤, CSS 전환 효과가 그대로 이어집니다.
 *
 * 왜 필요한가: 화면을 통째로 지우고 새로 넣으면(replaceChildren) 입력하던 칸의 초점과 커서가 사라지고
 * 돌던 애니메이션이 처음부터 다시 돕니다. 리액트가 "가상 DOM 비교"로 푸는 문제를, 여기서는
 * "새 DOM을 일단 만들고 → 기존 DOM과 나란히 비교해 → 다른 곳만 고치기"로 풉니다.
 *
 * - `data-key`가 있는 자식은 키로 짝을 짓고, 없으면 같은 자리의 같은 태그끼리 짝을 짓습니다.
 * - 이벤트는 새 노드에 붙인 리스너가 옮겨지지 않으므로, 화면 이벤트는 위임(data-action)으로 처리합니다.
 * - `data-morph="skip"`인 요소는 안을 건드리지 않습니다. (직접 관리하는 영역)
 */

// 노드의 짝짓기 키. 요소가 아니면(글자 노드 등) 키가 없습니다.
/** @param {Node} node */
const keyOf = (node) => (node instanceof Element ? node.getAttribute("data-key") : null);

// 두 노드를 "같은 것"으로 보고 고쳐 쓸 수 있는지. 종류가 같고, 요소라면 태그와 키까지 같아야 합니다.
/** @param {Node} a @param {Node} b */
function same(a, b) {
  // nodeType: 요소(1), 글자(3), 주석(8) 같은 노드의 종류 번호
  if (a.nodeType !== b.nodeType) return false;
  if (a instanceof Element && b instanceof Element) {
    return a.tagName === b.tagName && keyOf(a) === keyOf(b);
  }
  // 글자 노드끼리는 내용만 바꾸면 되므로 언제나 짝이 됩니다.
  return true;
}

// 기존 요소(from)의 속성을 새 요소(to)와 같게 맞춥니다.
/** @param {Element} from @param {Element} to */
function syncAttributes(from, to) {
  // attributes는 "살아 있는 목록"이라 돌면서 지우면 순서가 꼬입니다. [...]로 복사해 둔 뒤 돕니다.
  // 1) 새 요소에 없는 속성은 지웁니다.
  for (const { name } of [...from.attributes]) {
    if (!to.hasAttribute(name)) from.removeAttribute(name);
  }
  // 2) 값이 다른 속성만 다시 씁니다. (같은 값을 또 쓰면 CSS 전환이 다시 시작될 수 있음)
  for (const { name, value } of [...to.attributes]) {
    if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  }
  // 3) 입력칸은 속성(value="...")과 지금 값(el.value)이 따로라서 지금 값도 맞춥니다.
  if (from instanceof HTMLInputElement && to instanceof HTMLInputElement) {
    if (from.type === "checkbox" || from.type === "radio") from.checked = to.checked;
    // 사용자가 지금 입력 중인 칸(초점이 있는 칸)은 덮어쓰지 않습니다. 덮으면 커서가 끝으로 튑니다.
    else if (from.value !== to.value && document.activeElement !== from) from.value = to.value;
  }
}

// 짝이 된 노드 하나를 고칩니다. from이 기존 노드, to가 새 노드입니다.
/** @param {Node} from @param {Node} to */
function morphNode(from, to) {
  // 글자·주석 노드는 내용만 비교해 바꿉니다.
  if (from.nodeType === Node.TEXT_NODE || from.nodeType === Node.COMMENT_NODE) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return;
  }
  if (!(from instanceof Element) || !(to instanceof Element)) return;
  syncAttributes(from, to);
  // 직접 관리하는 영역(첫 화면의 도는 고리 등)은 속성만 맞추고 안쪽은 그대로 둡니다.
  if (from.getAttribute("data-morph") === "skip") return;
  // 자식들도 같은 방식으로 고칩니다(재귀: 함수가 자기와 같은 일을 하는 함수를 다시 부름).
  morphChildren(from, to);
}

/**
 * parent의 자식들을 next의 자식들과 같은 모양으로 고칩니다.
 * @param {Element} parent 기존 부모
 * @param {Element | DocumentFragment} next 새 자식을 담은 부모
 */
export function morphChildren(parent, next) {
  // childNodes도 살아 있는 목록이라, 고치는 동안 변하지 않게 배열로 복사합니다.
  const incoming = [...next.childNodes];
  const existing = [...parent.childNodes];
  // 키가 있는 기존 노드를 "키 → 노드" 표(Map)에 담아, 키로 바로 찾을 수 있게 합니다.
  /** @type {Map<string, Node>} */
  const keyed = new Map();
  for (const node of existing) {
    const key = keyOf(node);
    if (key) keyed.set(key, node);
  }
  // 이미 짝이 된 기존 노드(같은 노드를 두 번 쓰지 않게 적어 둠)
  const used = new Set();
  // 키 없는 노드는 앞에서부터 차례로 짝을 찾습니다. 어디까지 봤는지 기억하는 자리표입니다.
  let cursor = 0;

  // 1) 새 자식마다 짝이 될 기존 노드를 찾습니다.
  const matches = incoming.map((target) => {
    const key = keyOf(target);
    /** @type {Node | undefined} */
    let match;
    if (key) {
      // 키가 있으면 같은 키의 기존 노드를 찾습니다. 이미 썼거나 태그가 다르면 짝이 아닙니다.
      match = keyed.get(key);
      if (match && (used.has(match) || !same(match, target))) match = undefined;
    } else {
      // 키가 없으면 자리표(cursor) 뒤에서 처음 나오는 "키 없는 같은 종류" 노드와 짝을 짓습니다.
      for (let i = cursor; i < existing.length; i += 1) {
        const candidate = existing[i];
        if (!used.has(candidate) && !keyOf(candidate) && same(candidate, target)) {
          match = candidate;
          cursor = i + 1;
          break;
        }
      }
    }
    if (match) used.add(match);
    return match;
  });

  // 2) 짝이 없는 기존 노드를 먼저 지웁니다. 그래야 남은 노드가 제자리에 있어 옮길 필요가 없습니다.
  //    (노드를 옮기면 CSS 애니메이션이 처음부터 다시 돕니다.)
  for (const node of existing) {
    if (!used.has(node) && node.parentNode === parent) parent.removeChild(node);
  }

  // 3) 차례대로 고치고, 순서가 실제로 다를 때만 옮기거나 넣습니다.
  incoming.forEach((target, index) => {
    const match = matches[index];
    // 짝이 있으면 기존 노드를 고쳐 쓰고, 없으면 새 노드를 그대로 넣습니다.
    const node = match ?? target;
    if (match) morphNode(match, target);
    // 지금 이 자리에 있는 노드. 끝을 넘었으면 null(insertBefore에 null을 주면 맨 뒤에 붙음)
    const reference = parent.childNodes[index] ?? null;
    if (node !== reference) parent.insertBefore(node, reference);
  });
}
