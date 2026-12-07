/**
 * 아주 작은 DOM 생성 도우미.
 *
 * 리액트의 JSX가 하는 일(태그·속성·자식을 적으면 화면 요소가 됨)을 프레임워크 없이 함수 하나로 합니다.
 *
 *   h("button", { class: "card", onclick: play, "aria-pressed": "false" }, "제우스")
 *   → <button class="card" aria-pressed="false">제우스</button> (누르면 play 실행)
 *
 * 규칙
 * - `on*` 속성은 이벤트로, `class`는 문자열·배열로, `style`은 객체로 받습니다.
 * - 값이 false·null·undefined인 속성은 붙이지 않습니다. true는 빈 속성으로 붙입니다.
 * - 자식의 false·null·undefined는 건너뛰고, 배열은 펼칩니다.
 *   그래서 `조건 && h(...)`나 `목록.map(...)`을 자식 자리에 그대로 적을 수 있습니다.
 */

// 자식으로 올 수 있는 값의 타입 이름. any(아무거나)로 두고 실제 규칙은 아래 append가 지킵니다.
/** @typedef {any} Child 노드, 글자, 숫자, 배열. false·null·undefined는 건너뜁니다. */

/**
 * HTML 요소를 만듭니다.
 * (children 앞의 `...`는 "나머지 매개변수"입니다. 셋째 인수부터 몇 개를 넘기든 배열 하나로 모아 줍니다)
 * @param {string} tag
 * @param {Record<string, any> | null} [props]
 * @param {...Child} children
 * @returns {HTMLElement}
 */
export function h(tag, props, ...children) {
  // 빈 요소를 하나 만듭니다. 아직 화면(document)에 붙지는 않았습니다.
  const el = document.createElement(tag);
  // props가 null·undefined면 빈 객체로 바꿔(??) 반복문이 그냥 지나가게 합니다.
  // Object.entries는 { a: 1 }을 [["a", 1]]처럼 [이름, 값] 쌍의 배열로 바꿔 줍니다.
  for (const [key, value] of Object.entries(props ?? {})) {
    // "붙이지 않음"을 뜻하는 값은 건너뜁니다. (0이나 ""는 뜻이 있는 값이라 건너뛰지 않습니다)
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith("on") && typeof value === "function") {
      // onclick → "click"처럼 앞의 "on"을 떼고 소문자로 바꿔 이벤트 이름으로 씁니다.
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === "class") {
      // 배열이면 거짓인 값(false·null·"")을 걸러 띄어쓰기로 잇습니다.
      // 예: ["button", 켜짐 && "is-on"] → 켜졌으면 "button is-on", 아니면 "button"
      el.className = Array.isArray(value) ? value.filter(Boolean).join(" ") : value;
    } else if (key === "style" && typeof value === "object") {
      // style을 객체로 주면 속성마다 따로 넣습니다. setProperty는 CSS 변수(--w 같은 이름)도 넣을 수 있습니다.
      for (const [prop, v] of Object.entries(value)) {
        if (v !== null && v !== undefined) el.style.setProperty(prop, String(v));
      }
    } else if (key === "html") {
      // 문자열을 HTML로 해석해 넣습니다. 사용자 입력을 넣으면 위험(XSS)하므로 직접 쓴 고정 문자열에만 씁니다.
      el.innerHTML = value;
    } else {
      // 그 밖의 속성. true는 값 없는 속성(disabled, hidden 등)으로, 나머지는 문자열로 바꿔 붙입니다.
      el.setAttribute(key, value === true ? "" : String(value));
    }
  }
  append(el, children);
  return el;
}

/**
 * SVG 요소를 만듭니다. 속성 규칙은 h와 같습니다.
 * SVG는 HTML과 "이름 공간"이 달라 createElement가 아니라 createElementNS로 만들어야 그림으로 그려집니다.
 */
export function svg(tag, props, ...children) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === false || value === null || value === undefined) continue;
    // SVG 요소의 className은 문자열이 아니라서(SVGAnimatedString) 속성으로 넣습니다.
    if (key === "class") el.setAttribute("class", Array.isArray(value) ? value.filter(Boolean).join(" ") : value);
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  append(el, children);
  return el;
}

// 자식들을 요소에 붙입니다. h와 svg가 함께 씁니다.
/** @param {Element} el @param {Child[]} children */
function append(el, children) {
  // flat(Infinity): 배열 안의 배열을 깊이에 상관없이 한 줄로 폅니다. [a, [b, [c]]] → [a, b, c]
  for (const child of children.flat(Infinity)) {
    if (child === false || child === null || child === undefined) continue;
    // 이미 노드면 그대로, 글자·숫자면 문자열로 바꿔 붙입니다(문자열은 글자 노드가 되어 HTML로 해석되지 않으므로 안전).
    el.append(child instanceof Node ? child : String(child));
  }
}

/** 화면 낭독기에만 들리는 글. `.sr-only`는 화면에서는 숨기고 낭독기에는 남기는 CSS 클래스입니다. */
export const srOnly = (text) => h("span", { class: "sr-only" }, text);
