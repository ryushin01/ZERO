// @vitest-environment jsdom
// 가림막: 해시 계산이 맞는지, 틀린 비밀번호로는 열리지 않는지, 열린 표시를 읽는지 봅니다.
import { beforeEach, describe, expect, it } from "vitest";
import { hashPass, isUnlocked, PASS_HASH, unlock } from "./gate.js";

describe("피규어 게임의 가림막", () => {
  beforeEach(() => localStorage.clear());

  it("글자를 SHA-256 해시(16진수 64자)로 바꾸고, 앞뒤 빈칸은 무시합니다", async () => {
    // printf 'zero-skirmish:abc' | shasum -a 256 으로 구한 값
    expect(await hashPass("abc")).toBe("9f6eaa341200767e44b8fc7707fdbe2583d7abf8488cb936a7bde1b5676b6d20");
    expect(await hashPass("  abc ")).toBe(await hashPass("abc"));
  });

  it("코드에는 해시만 있습니다(16진수 64자)", () => {
    expect(PASS_HASH).toMatch(/^[0-9a-f]{64}$/);
  });

  it("틀린 비밀번호로는 열리지 않고, 열린 표시도 남기지 않습니다", async () => {
    expect(await unlock("틀린 비밀번호")).toBe(false);
    expect(isUnlocked()).toBe(false);
    expect(localStorage.getItem("zero:skirmish-pass")).toBeNull();
  });

  it("맞힌 해시가 브라우저 저장소에 있으면 열린 것으로 봅니다", () => {
    localStorage.setItem("zero:skirmish-pass", JSON.stringify(PASS_HASH));
    expect(isUnlocked()).toBe(true);
  });
});
