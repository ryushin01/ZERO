// 속성 상성표 검사: 티어별 배율과 3티어 순환이 정한 대로인지 봅니다.
import { describe, expect, it } from "vitest";

import { BEATS, elementOf, elementRate, ELEMENTS, isElement, rateNote } from "./element.js";

const THIRD = Object.keys(BEATS);

describe("속성 상성", () => {
  it("무속성은 빛·어둠에 2배, 3티어에 3배를 줍니다", () => {
    expect(elementRate("none", "light")).toBe(2);
    expect(elementRate("none", "dark")).toBe(2);
    for (const e of THIRD) expect(elementRate("none", /** @type {any} */ (e))).toBe(3);
    expect(elementRate("none", "none")).toBe(1);
  });

  it("빛·어둠은 서로와 3티어에 1.5배, 같은 속성끼리는 1배입니다", () => {
    expect(elementRate("light", "dark")).toBe(1.5);
    expect(elementRate("dark", "light")).toBe(1.5);
    expect(elementRate("light", "light")).toBe(1);
    expect(elementRate("dark", "fire")).toBe(1.5);
  });

  it("낮은 티어가 높은 티어를 치면 한 등급 0.75배, 두 등급 0.5배입니다", () => {
    expect(elementRate("fire", "light")).toBe(0.75);
    expect(elementRate("light", "none")).toBe(0.75);
    expect(elementRate("fire", "none")).toBe(0.5);
  });

  it("3티어 여덟 속성은 저마다 유리 2·불리 2이고, 유리하면 1.5배·불리하면 0.75배입니다", () => {
    expect(THIRD).toHaveLength(8);
    for (const a of THIRD) {
      const wins = THIRD.filter((d) => elementRate(/** @type {any} */ (a), /** @type {any} */ (d)) === 1.5);
      const losses = THIRD.filter((d) => elementRate(/** @type {any} */ (a), /** @type {any} */ (d)) === 0.75);
      expect(wins, a).toHaveLength(2);
      expect(losses, a).toHaveLength(2);
    }
    expect(elementRate("water", "fire")).toBe(1.5);
    expect(elementRate("fire", "water")).toBe(0.75);
    expect(elementRate("fire", "fire")).toBe(1);
  });

  it("속성이 없는 쪽과는 1배이고, 배율을 말로 적습니다", () => {
    expect(elementRate(null, "fire")).toBe(1);
    expect(elementRate("fire", undefined)).toBe(1);
    expect(rateNote(1.5)).toBe("상성 ×1.5");
    expect(rateNote(0.5)).toBe("역상성 ×0.5");
    expect(rateNote(1)).toBe("");
    expect(isElement("ice")).toBe(true);
    expect(isElement("war")).toBe(false);
    expect(Object.keys(ELEMENTS)).toHaveLength(11);
  });

  it("영역 낱말로 속성을 정합니다: 자연 낱말 → 성격 낱말 → 신화권 순", () => {
    expect(elementOf("x", ["하늘", "번개"], "greek")).toBe("thunder");
    expect(elementOf("x", ["지혜", "바다"], "greek")).toBe("water");
    expect(elementOf("x", ["전쟁"], "greek")).toBe("fire");
    expect(elementOf("x", ["모르는 낱말"], "norse")).toBe("ice");
    expect(elementOf("apollo", ["예언"], "greek")).toBe("light");
  });
});
