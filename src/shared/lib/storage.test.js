// @vitest-environment jsdom
// 저장소(storage) 쓰기 실패 알림과 옛 id 옮기기(renameLegacyIds) 테스트: 값과 열쇠의 옛 id만 바꾸고, 다른 낱말 속 글자는 그대로 둡니다.
import { afterEach, describe, expect, it, vi } from "vitest";

import { renameLegacyIds, storage } from "./storage.js";

describe("옛 id 옮기기", () => {
  it("값과 열쇠 속 옛 히든 카드 id를 새 id로 바꿉니다", () => {
    expect(renameLegacyIds({ deck: ["zeus", "yushin"], cards: { yushin: { runs: 1 } } })).toEqual({
      deck: ["zeus", "ryushin"],
      cards: { ryushin: { runs: 1 } },
    });
  });

  it("옛 id가 없으면 받은 값을 그대로 돌려주고, 다른 낱말 속 글자는 건드리지 않습니다", () => {
    const saved = { note: "yushin-fan", deck: ["zeus"] };
    expect(renameLegacyIds(saved)).toBe(saved);
    expect(renameLegacyIds(null)).toBeNull();
  });
});

describe("저장하지 못했을 때", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("저장에 성공하면 true를 돌려주고 실패 표시는 꺼져 있습니다", () => {
    expect(storage.write("zero:test", { a: 1 })).toBe(true);
    expect(storage.read("zero:test", null)).toEqual({ a: 1 });
    expect(storage.failed).toBe(false);
  });

  it("용량 초과처럼 쓰기가 막히면 false를 돌려주고, 화면 낭독기 알림은 한 번만 보냅니다", () => {
    // announce는 60ms 뒤에 글자를 넣으므로 가짜 타이머로 시간을 넘깁니다.
    vi.useFakeTimers();
    // jsdom의 localStorage는 Storage.prototype의 메서드를 쓰므로 원형을 지켜봅니다.
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });

    expect(storage.write("zero:test", { a: 2 })).toBe(false);
    expect(storage.failed).toBe(true);
    vi.advanceTimersByTime(100);
    const region = /** @type {HTMLElement} */ (document.querySelector("[data-announcer]"));
    expect(region.textContent).toContain("저장하지 못했습니다");

    // 같은 안내를 저장할 때마다 되풀이하지 않습니다(전투 기록 알림을 덮지 않게).
    region.textContent = "";
    expect(storage.write("zero:test", { a: 3 })).toBe(false);
    vi.advanceTimersByTime(100);
    expect(region.textContent).toBe("");
  });

  it("다시 저장에 성공하면 실패 표시가 꺼집니다", () => {
    expect(storage.write("zero:test", { a: 4 })).toBe(true);
    expect(storage.failed).toBe(false);
  });
});
