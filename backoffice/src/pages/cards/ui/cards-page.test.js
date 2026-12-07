// @vitest-environment jsdom
// 백오피스 카드 목록 화면 테스트. 화면을 실제로 그려(jsdom) 사용자가 보는 것을 확인합니다:
// 표의 줄, 상태를 알리는 글(role="status"), 버튼의 이름과 눌림 상태, 입력칸의 레이블
import { describe, expect, it } from "vitest";

import { emptyBalance } from "#shared/lib/balance/index.js";

import { cardsPage } from "./cards-page.js";

/** @param {Record<string, any>} ui @param {import("#shared/lib/balance/index.js").Balance} [balance] */
// 화면을 그려 문서에 붙입니다. ctx는 화면 함수가 받는 값(화면 상태 ui, 밸런스, 주소)을 흉내 낸 것입니다.
function render(ui = {}, balance = emptyBalance()) {
  const ctx = /** @type {any} */ ({ ui, balance, draft: balance, route: { name: "cards", params: [] } });
  document.body.replaceChildren(...[cardsPage.view(ctx)].flat());
  return document.body;
}

// 표의 줄 이름들(줄 머리 칸 th 안의 링크 글자)
const rowNames = (root) => [...root.querySelectorAll("tbody th a")].map((a) => a.textContent);

describe("카드 목록 화면", () => {
  // 찾기 결과와, 낭독기에 알리는 "N장 · 쪽" 글
  it("이름으로 찾으면 맞는 카드만 보이고, 숫자를 알려 줍니다", () => {
    const root = render({ q: "제우스" });
    expect(rowNames(root)).toEqual(["제우스"]);
    expect(root.querySelector("[role=status]")?.textContent).toBe("1장 · 1 / 1쪽");
  });

  // 출시 단추는 눌림 상태(aria-pressed)로 켜짐·꺼짐을 알립니다. "상태: 숨김"으로 거르면 숨긴 카드만 나옵니다.
  it("숨긴 카드는 상태 단추가 ‘숨김’이고 눌림이 꺼져 있습니다", () => {
    const balance = { ...emptyBalance(), cards: { zeus: { released: false } } };
    const root = render({ q: "제우스" }, balance);
    const toggle = root.querySelector("button[aria-label='제우스 출시']");
    expect(toggle?.textContent).toBe("숨김");
    expect(toggle?.getAttribute("aria-pressed")).toBe("false");
    expect(rowNames(render({ status: "hidden" }, balance))).toEqual(["제우스"]);
  });

  // 레이블의 for가 가리키는 id의 입력칸이 실제로 있는지: placeholder만 있는 입력칸은 낭독기가 이름을 읽지 못합니다.
  it("거르기 칸마다 레이블이 있습니다", () => {
    const root = render();
    for (const label of ["이름·아이디·영역으로 찾기", "희귀도", "속성", "신화 계열", "상태"]) {
      const el = [...root.querySelectorAll("label")].find((l) => l.textContent === label);
      expect(el && root.querySelector(`#${el.getAttribute("for")}`)).toBeTruthy();
    }
  });
});
