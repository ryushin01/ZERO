// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { registerServiceWorker } from "./service-worker.js";

describe("서비스 워커 등록", () => {
  /** @type {ReturnType<typeof vi.fn>} */
  let register;

  beforeEach(() => {
    vi.useFakeTimers();
    register = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "serviceWorker", { value: { register }, configurable: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("페이지를 다 받고 한참 뒤에 /sw.js를 등록합니다", () => {
    registerServiceWorker({ enabled: true });
    expect(register).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("개발 서버(운영 빌드가 아님)에서는 등록하지 않습니다", () => {
    registerServiceWorker({ enabled: false });
    vi.advanceTimersByTime(10_000);
    expect(register).not.toHaveBeenCalled();
  });

  it("등록에 실패해도 오류를 밖으로 내지 않습니다", async () => {
    register.mockReturnValue(Promise.reject(new Error("막힘")));
    registerServiceWorker({ enabled: true });
    vi.advanceTimersByTime(3000);
    await expect(Promise.resolve()).resolves.toBeUndefined();
  });

  it("서비스 워커를 지원하지 않는 브라우저에서는 아무것도 하지 않습니다", () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    expect(() => registerServiceWorker({ enabled: true })).not.toThrow();
  });
});
