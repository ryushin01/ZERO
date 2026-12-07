// @vitest-environment jsdom
// 피규어 게임의 판 결과 집계: 놀이 방식·시나리오별로 판 수와 이긴 수가 쌓이는지 봅니다.
import { beforeEach, describe, expect, it } from "vitest";

import { readStats, recordResult } from "./stats.js";

describe("피규어 게임 결과 집계", () => {
  beforeEach(() => localStorage.clear());

  it("끝난 판마다 놀이 방식·시나리오별로 더합니다", () => {
    recordResult({ mode: "expedition", scenario: "hunt", winner: 0 });
    recordResult({ mode: "expedition", scenario: "hunt", winner: 1 });
    recordResult({ mode: "versus", winner: 0 });
    expect(readStats()).toEqual({ "expedition:hunt": { played: 2, won: 1 }, "versus:duel": { played: 1, won: 1 } });
  });

  it("모양이 틀린 저장 값은 버립니다", () => {
    localStorage.setItem(
      "zero:skirmish-stats",
      JSON.stringify({ a: { played: "x" }, "expedition:hold": { played: 3, won: 2 } }),
    );
    expect(readStats()).toEqual({ "expedition:hold": { played: 3, won: 2 } });
  });
});
