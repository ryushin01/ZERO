import { describe, expect, it } from "vitest";

import { getCard } from "#entities/card/index.js";

import { cardMetric, realMetric } from "./metrics.js";

describe("실제 기록으로 본 지표", () => {
  it("제시된 횟수 가운데 고른 비율과, 든 판 가운데 이긴 비율을 냅니다", () => {
    expect(realMetric({ offered: 4, taken: 1, runs: 2, wins: 1 })).toEqual({
      offered: 4,
      runs: 2,
      pickRate: 0.25,
      winRate: 0.5,
    });
  });

  it("표본이 없는 칸은 0%가 아니라 '없음'(null)입니다", () => {
    expect(realMetric(undefined)).toEqual({ offered: 0, runs: 0, pickRate: null, winRate: null });
    // 길잡이가 넣어 준 카드처럼 제시된 적 없이 덱에만 든 카드
    expect(realMetric({ offered: 0, taken: 0, runs: 3, wins: 3 })).toMatchObject({ pickRate: null, winRate: 1 });
  });
});

describe("데모 지표", () => {
  it("같은 카드는 언제나 같은 값이고, 비율은 0~1 사이입니다", () => {
    const zeus = getCard("zeus");
    const metric = cardMetric(zeus);
    expect(cardMetric(zeus)).toEqual(metric);
    expect(metric.pickRate).toBeGreaterThan(0);
    expect(metric.pickRate).toBeLessThanOrEqual(0.6);
    expect(metric.winRate).toBeGreaterThanOrEqual(0.2);
    expect(metric.winRate).toBeLessThanOrEqual(0.8);
  });
});
