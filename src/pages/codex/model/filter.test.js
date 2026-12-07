// 도감 거르기(filterCards) 테스트. 화면 없이 "카드 목록 + 조건 → 걸러진 목록"만 봅니다.
import { describe, expect, it } from "vitest";

import { FIGURE_CARDS } from "#entities/card/index.js";

import { filterCards } from "./filter.js";

describe("filterCards", () => {
  // 이름뿐 아니라 관장 영역("번개")으로도 찾습니다.
  it("영역으로 찾습니다", () => {
    const ids = filterCards(FIGURE_CARDS, { query: "번개" }).map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(["zeus", "perun"]));
    expect(filterCards(FIGURE_CARDS, { query: "천둥" }).map((c) => c.id)).toContain("thor");
  });

  // 대소문자 구분 없이
  it("영문 이름은 대소문자를 가리지 않습니다", () => {
    expect(filterCards(FIGURE_CARDS, { query: "ODIN" }).map((c) => c.id)).toContain("odin");
  });

  // 시험용으로 ZERO 전설 확장 카드 하나를 목록에 더해, 출처 거르기가 그것만 고르는지 봅니다.
  it("출처로 거릅니다", () => {
    const cards = [...FIGURE_CARDS, { ...FIGURE_CARDS[0], id: "legend-only", source: /** @type {const} */ ("zero") }];
    expect(filterCards(cards, { source: "zero" }).map((c) => c.id)).toEqual(["legend-only"]);
    expect(filterCards(cards, { source: "ark" }).map((c) => c.id)).not.toContain("legend-only");
  });

  // 서가에 복원한 신(seen)만
  it("복원한 신만 볼 수 있습니다", () => {
    const cards = filterCards(FIGURE_CARDS, { seenOnly: true, seen: ["zeus", "odin"] });
    expect(cards.map((c) => c.id).sort()).toEqual(["odin", "zeus"]);
  });

  // every로 "걸러진 카드가 모두 조건에 맞는지" 확인합니다. 속성은 주 속성이나 보조 속성 어느 쪽이든 맞으면 됩니다.
  it("대륙과 속성으로 거릅니다", () => {
    const cards = filterCards(FIGURE_CARDS, { continent: "oceania", aspect: "all" });
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => c.continent === "oceania")).toBe(true);
    const war = filterCards(FIGURE_CARDS, { aspect: "war" });
    expect(war.every((c) => c.aspect === "war" || c.secondary === "war")).toBe(true);
  });
});
