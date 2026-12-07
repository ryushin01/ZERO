// 성능 지표 보내기(reportMetric) 테스트. Sentry DSN(오류 수집 주소)이 없는 환경에서도 게임이 멀쩡해야 합니다.
import { afterEach, describe, expect, it, vi } from "vitest";

import { reportMetric } from "./index.js";

/** @returns {import("web-vitals").Metric} */
// web-vitals가 넘겨주는 지표와 같은 모양의 값을 만듭니다(LCP: 가장 큰 내용이 그려진 시각).
const metric = (rating) => ({
  name: "LCP",
  value: 4200,
  rating,
  delta: 4200,
  id: "v1",
  entries: [],
  navigationType: "navigate",
});

describe("reportMetric", () => {
  // 바꿔치기한 것(console.debug)을 테스트가 끝날 때마다 되돌립니다.
  afterEach(() => vi.restoreAllMocks());

  // 보낼 곳이 없어도 오류를 내지 않습니다.
  it("DSN이 없으면 나쁜 지표도 오류 없이 넘긴다", () => {
    expect(() => reportMetric(metric("poor"))).not.toThrow();
  });

  // vi.spyOn: 있는 함수를 "부른 기록을 남기는" 가짜로 바꿉니다. mockImplementation으로 실제 출력은 막습니다.
  it("개발 모드에서는 지표를 콘솔에 남긴다", () => {
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    reportMetric(metric("good"));
    expect(debug).toHaveBeenCalledWith(expect.stringContaining("LCP 4200.0 (good)"));
  });
});
