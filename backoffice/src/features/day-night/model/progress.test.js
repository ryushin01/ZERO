import { describe, expect, it } from "vitest";

import { nightProgress } from "./progress.js";

describe("nightProgress", () => {
  it("Works 구역이 화면 아래에 있으면 낮(0)입니다", () => {
    expect(nightProgress(1000, 800)).toBe(0);
    expect(nightProgress(720, 800)).toBe(0);
  });

  it("구역이 올라오면서 0에서 1로 늘고, 지나간 뒤에는 밤(1)에 머뭅니다", () => {
    const mid = nightProgress(520, 800);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(nightProgress(320, 800)).toBe(1);
    expect(nightProgress(-2000, 800)).toBe(1);
  });

  it("같은 위치면 오르내려도 같은 값이라 위로 올라가면 낮으로 돌아옵니다", () => {
    expect(nightProgress(500, 800)).toBe(nightProgress(500, 800));
    expect(nightProgress(500, 800)).toBeGreaterThan(nightProgress(600, 800));
  });

  it("동작 줄이기에서는 보간 없이 0 또는 1입니다", () => {
    expect(nightProgress(700, 800, true)).toBe(0);
    expect(nightProgress(400, 800, true)).toBe(1);
  });
});
