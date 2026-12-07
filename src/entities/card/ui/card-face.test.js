// @vitest-environment jsdom
// 카드 앞면(cardFace)의 접근성 테스트. 클래스나 구조가 아니라 "사용자(낭독기)가 듣게 되는 이름"을 검사합니다.
import { describe, expect, it } from "vitest";

import { getCard } from "../model/build.js";

import { cardFace } from "./card-face.js";

// 보이는 글자 중 aria-hidden을 뺀 것 (버튼의 접근 가능한 이름과 같은 순서)
// 복사본에서 숨긴 요소를 지운 뒤 글자만 모읍니다(원본 요소는 건드리지 않음).
const nameOf = (el) => {
  const clone = el.cloneNode(true);
  clone.querySelectorAll("[aria-hidden='true']").forEach((n) => n.remove());
  return clone.textContent.replace(/\s+/g, " ").trim();
};

describe("cardFace", () => {
  // 낭독기가 "제우스, 그리스 신화, 권능, 힘 3 얻기 … 비용 2" 순서로 읽게 합니다. aria-label로 덮지 않고 실제 글자를 그대로 읽힙니다.
  it("버튼 카드의 이름은 카드 이름으로 시작하고 효과와 비용을 담습니다", () => {
    const el = cardFace(getCard("zeus"), { tag: "button" });
    expect(el.tagName).toBe("BUTTON");
    expect(el.getAttribute("type")).toBe("button");
    expect(el.hasAttribute("aria-label")).toBe(false);
    expect(nameOf(el)).toMatch(/^제우스그리스 신화 · 권능힘 3 얻기/);
    expect(nameOf(el)).toMatch(/비용 2$/);
  });

  // 버튼 안에 또 다른 버튼·링크를 넣으면 안 됩니다(키보드와 낭독기가 혼란스러워짐).
  it("버튼 안에는 대화형 요소가 없습니다", () => {
    const el = cardFace(getCard("athena"), { tag: "button", chain: "resonance" });
    expect(el.querySelector("a, button, input, [tabindex]")).toBeNull();
    expect(el.textContent).toContain("공명");
  });

  // 그림은 꾸밈이라 alt=""로 두어 낭독기가 건너뛰게 합니다(이름은 글자로 이미 있음).
  it("카드 그림은 장식이므로 대체 텍스트를 비웁니다", () => {
    const el = cardFace(getCard("odin"));
    expect(el.querySelector("img")?.getAttribute("alt")).toBe("");
  });

  // 강화 여부도 이름으로 알 수 있어야 합니다.
  it("강화 카드는 이름 뒤에 +를 붙입니다", () => {
    expect(nameOf(cardFace(getCard("quill", true), { tag: "button" }))).toMatch(/^필봉\+/);
  });
});
