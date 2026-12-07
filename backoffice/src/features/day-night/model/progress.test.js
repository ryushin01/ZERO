// 낮·밤 진행률(nightProgress) 테스트. nightProgress(구역의 화면상 위쪽 위치, 화면 높이, 동작 줄이기) → 0(낮)~1(밤)
// 스크롤 위치를 숫자로 받는 순수 함수라, 실제로 스크롤하지 않고도 검사할 수 있습니다.
import { describe, expect, it } from "vitest";

import { nightProgress } from "./progress.js";

describe("nightProgress", () => {
  // 구역이 아직 화면 아래쪽(높이의 90% 아래)에 있으면 0
  it("Works 구역이 화면 아래에 있으면 낮(0)입니다", () => {
    expect(nightProgress(1000, 800)).toBe(0);
    expect(nightProgress(720, 800)).toBe(0);
  });

  // 올라오는 동안 0과 1 사이, 충분히 올라오면 1. 지나쳐 화면 위로 사라져도 1
  it("구역이 올라오면서 0에서 1로 늘고, 지나간 뒤에는 밤(1)에 머뭅니다", () => {
    const mid = nightProgress(520, 800);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(nightProgress(320, 800)).toBe(1);
    expect(nightProgress(-2000, 800)).toBe(1);
  });

  // 지나온 길과 상관없이 위치로만 정해지므로, 위로 올라가면 다시 낮이 됩니다.
  it("같은 위치면 오르내려도 같은 값이라 위로 올라가면 낮으로 돌아옵니다", () => {
    expect(nightProgress(500, 800)).toBe(nightProgress(500, 800));
    expect(nightProgress(500, 800)).toBeGreaterThan(nightProgress(600, 800));
  });

  // 서서히 바뀌는 중간값 없이 0 아니면 1
  it("동작 줄이기에서는 보간 없이 0 또는 1입니다", () => {
    expect(nightProgress(700, 800, true)).toBe(0);
    expect(nightProgress(400, 800, true)).toBe(1);
  });
});
