// @vitest-environment jsdom
// 입장 인트로를 보일지 정하는 규칙(visit.js) 테스트
import { beforeEach, describe, expect, it } from "vitest";

import { isIntroSkipped, rememberIntroSkip, shouldShowIntro } from "./visit.js";

describe("입장 인트로를 보일지", () => {
  beforeEach(() => localStorage.clear());

  // 주소(해시)가 비었거나 "#/"일 때만 보입니다. 다른 화면으로 바로 온 방문자는 인트로를 거치지 않습니다.
  it("처음 화면 주소로 들어온 첫 방문이면 보이고, 다른 주소로 바로 들어오면 보이지 않습니다", () => {
    expect(shouldShowIntro("")).toBe(true);
    expect(shouldShowIntro("#/")).toBe(true);
    expect(shouldShowIntro("#/codex")).toBe(false);
    expect(shouldShowIntro("#/run")).toBe(false);
  });

  // 고른 값은 브라우저 저장소에 남고, 풀면 다시 보입니다.
  it("다음부터 바로 시작을 고르면 보이지 않고, 풀면 다시 보입니다", () => {
    rememberIntroSkip(true);
    expect(isIntroSkipped()).toBe(true);
    expect(shouldShowIntro("")).toBe(false);
    rememberIntroSkip(false);
    expect(isIntroSkipped()).toBe(false);
    expect(shouldShowIntro("")).toBe(true);
  });
});
