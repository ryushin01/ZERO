// @vitest-environment jsdom
// "페이지를 다 받은 뒤 한가할 때 부르기"(idle.js) 테스트.
// 실제로 몇 초씩 기다릴 수 없으므로 가짜 시계(vi.useFakeTimers)를 써서 시간을 손으로 넘깁니다.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { afterLoadIdle } from "./idle.js";

describe("afterLoadIdle", () => {
  // 테스트마다: 시작 전에 가짜 시계를 켜고, 끝나면 진짜 시계와 바꿔치기한 전역을 되돌립니다(다른 테스트에 새지 않게).
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("페이지를 다 받은 뒤 기다렸다가 부르고, 한가할 때를 기다릴 수 있으면 기다립니다", () => {
    // vi.fn(): 불렸는지·몇 번 불렸는지를 기록하는 가짜 함수
    const fn = vi.fn();
    /** @type {(() => void) | undefined} */
    let idle;
    // 브라우저의 requestIdleCallback을 "넘겨받은 콜백을 변수에 담아 두기만 하는" 가짜로 바꿉니다. 테스트가 원할 때 직접 부릅니다.
    vi.stubGlobal("requestIdleCallback", (/** @type {() => void} */ cb) => ((idle = cb), 7));
    vi.stubGlobal("cancelIdleCallback", vi.fn());
    afterLoadIdle(fn, { delay: 500 });
    // 499ms: 아직 기다리는 중 → 1ms 더: 한가할 때를 예약함(아직 부르지 않음) → 한가해짐(idle 호출): 그제서야 부름
    vi.advanceTimersByTime(499);
    expect(idle).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(fn).not.toHaveBeenCalled();
    idle?.();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  // 돌려받은 취소 함수를 부르면, 시간이 아무리 지나도 부르지 않습니다.
  it("부르기 전에 취소하면 부르지 않습니다", () => {
    const fn = vi.fn();
    const cancel = afterLoadIdle(fn);
    cancel();
    vi.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
  });
});
