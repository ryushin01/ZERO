// @vitest-environment jsdom
// 다시 그리기(morph.js) 테스트. 맨 위의 `@vitest-environment jsdom`은 이 파일만 가짜 브라우저(jsdom)에서 돌리라는 지시입니다
// (document가 필요하므로). morph는 "새 화면"과 "지금 화면"을 견줘 달라진 곳만 고치는 함수입니다.
// 검사하는 것은 화면의 결과와 "같은 요소가 그대로 남았는가"(초점·애니메이션이 유지되는 근거)입니다.
import { describe, expect, it } from "vitest";

import { h } from "./dom.js";
import { morphChildren } from "./morph.js";

// 요소 여러 개를 담는 조각(DocumentFragment)을 만듭니다. morphChildren의 "새 화면" 인수로 씁니다.
const frag = (...nodes) => {
  const f = document.createDocumentFragment();
  f.append(...nodes);
  return f;
};

describe("morphChildren", () => {
  // 버튼을 새로 만들지 않고 같은 버튼의 글자·속성만 바꿉니다. toBe(button): 바로 그 요소여야 합니다.
  it("같은 요소는 남기고 글자와 속성만 바꿉니다", () => {
    const root = h("div", null, h("button", { class: "a" }, "하나"));
    const button = root.firstChild;
    morphChildren(root, frag(h("button", { class: "b", "aria-pressed": "true" }, "둘")));
    expect(root.firstChild).toBe(button);
    expect(button.className).toBe("b");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.textContent).toBe("둘");
  });

  // 목록 항목은 data-key로 짝을 짓습니다. 순서가 바뀌고 새 항목(c)이 끼어도, a와 b는 원래 요소가 자리를 옮길 뿐입니다.
  it("키로 짝을 지어 순서를 바꿔도 요소를 유지합니다", () => {
    const root = h("ul", null, h("li", { "data-key": "a" }, "A"), h("li", { "data-key": "b" }, "B"));
    const [a, b] = root.children;
    morphChildren(
      root,
      frag(h("li", { "data-key": "b" }, "B"), h("li", { "data-key": "c" }, "C"), h("li", { "data-key": "a" }, "A")),
    );
    expect([...root.children].map((li) => li.textContent)).toEqual(["B", "C", "A"]);
    expect(root.children[0]).toBe(b);
    expect(root.children[2]).toBe(a);
  });

  // 손패에서 맨 앞 카드를 내도 뒤 카드들을 다시 끼워 넣지 않아야 합니다(다시 끼우면 등장 애니메이션이 또 돎).
  it("앞의 항목이 빠져도 뒤 항목은 옮기지 않습니다 (애니메이션이 다시 돌지 않게)", () => {
    const root = h(
      "ul",
      null,
      h("li", { "data-key": "a" }),
      h("li", { "data-key": "b" }),
      h("li", { "data-key": "c" }),
    );
    const [, b, c] = root.children;
    // insertBefore를 "부른 것을 적어 두는" 함수로 바꿔치기해, 옮긴 요소가 하나도 없는지 봅니다.
    const moved = [];
    const original = root.insertBefore.bind(root);
    root.insertBefore = (node, ref) => {
      moved.push(node);
      return original(node, ref);
    };
    morphChildren(root, frag(h("li", { "data-key": "b" }), h("li", { "data-key": "c" })));
    expect([...root.children]).toEqual([b, c]);
    expect(moved).toEqual([]);
  });

  // 새 화면에 없는 요소는 지웁니다.
  it("없어진 자식은 지웁니다", () => {
    const root = h("div", null, h("p", null, "1"), h("p", null, "2"));
    morphChildren(root, frag(h("p", null, "1")));
    expect(root.children).toHaveLength(1);
  });

  // 키보드 사용자가 버튼에 초점을 둔 채 화면이 다시 그려져도 초점이 그 버튼에 남아야 합니다. 초점은 문서에 붙은 요소만 받으므로 body에 붙였다가 끝나면 뗍니다.
  it("초점이 있는 요소를 지키므로 다시 그려도 초점이 남습니다", () => {
    const root = h("div", null, h("button", null, "끝내기"));
    document.body.append(root);
    root.firstChild.focus();
    morphChildren(root, frag(h("button", { disabled: true }, "끝내기")));
    expect(document.activeElement).toBe(root.firstChild);
    root.remove();
  });
});
