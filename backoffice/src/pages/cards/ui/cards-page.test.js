// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { emptyBalance } from "#shared/lib/balance/index.js";

import { cardsPage } from "./cards-page.js";

/** 화면을 그려 문서에 붙입니다. @param {Record<string, any>} ui @param {import("#shared/lib/balance/index.js").Balance} [balance] */
function render(ui = {}, balance = emptyBalance()) {
  const ctx = /** @type {any} */ ({ ui, balance, draft: balance, route: { name: "cards", params: [] } });
  document.body.replaceChildren(...[cardsPage.view(ctx)].flat());
  return document.body;
}

const rowNames = (root) => [...root.querySelectorAll("tbody th a")].map((a) => a.textContent);

describe("카드 목록 화면", () => {
  it("이름으로 찾으면 맞는 카드만 보이고, 숫자를 알려 줍니다", () => {
    const root = render({ q: "제우스" });
    expect(rowNames(root)).toEqual(["제우스"]);
    expect(root.querySelector("[role=status]")?.textContent).toBe("1장 · 1 / 1쪽");
  });

  it("숨긴 카드는 상태 단추가 ‘숨김’이고 눌림이 꺼져 있습니다", () => {
    const balance = { ...emptyBalance(), cards: { zeus: { released: false } } };
    const root = render({ q: "제우스" }, balance);
    const toggle = root.querySelector("button[aria-label='제우스 출시']");
    expect(toggle?.textContent).toBe("숨김");
    expect(toggle?.getAttribute("aria-pressed")).toBe("false");
    expect(rowNames(render({ status: "hidden" }, balance))).toEqual(["제우스"]);
  });

  it("거르기 칸마다 레이블이 있습니다", () => {
    const root = render();
    for (const label of ["이름·아이디·영역으로 찾기", "희귀도", "속성", "신화 계열", "상태"]) {
      const el = [...root.querySelectorAll("label")].find((l) => l.textContent === label);
      expect(el && root.querySelector(`#${el.getAttribute("for")}`)).toBeTruthy();
    }
  });
});
