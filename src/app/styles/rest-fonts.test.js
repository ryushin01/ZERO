// @vitest-environment jsdom
// 나머지 한글 글꼴 CSS를 늦게 붙이기(rest-fonts.js) 테스트. 첫 화면에 쓰지 않는 글꼴 조각의 CSS는 페이지를 다 받은 뒤에 붙입니다.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { attachRestFonts } from "./rest-fonts.js";

// 붙인 <link>를 찾는 도우미
const restLink = () => document.head.querySelector('link[href="/rest.css"]');

describe("attachRestFonts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // media="print"로 붙이면 브라우저가 "지금 화면에는 필요 없는 CSS"로 보고 낮은 우선순위로 받습니다.
  // 다 받으면(load) media를 "all"로 바꿔 적용합니다. 그림 그리기를 막지 않고 CSS를 받는 방법입니다.
  it("페이지를 다 받고 1초 뒤에 나머지 글꼴 CSS를 낮은 우선순위로 붙이고, 받으면 적용한다", () => {
    const cancel = attachRestFonts("/rest.css");
    expect(restLink()).toBeNull();

    vi.advanceTimersByTime(1000);

    // jsdom에는 requestIdleCallback이 없어 기다린 뒤 바로 붙입니다.
    const link = /** @type {HTMLLinkElement} */ (restLink());
    expect(link.rel).toBe("stylesheet");
    expect(link.media).toBe("print");

    link.dispatchEvent(new Event("load"));
    expect(link.media).toBe("all");

    cancel();
    expect(restLink()).toBeNull();
  });

  // 취소하면 붙이지 않습니다.
  it("붙이기 전에 취소하면 아무것도 붙이지 않는다", () => {
    const cancel = attachRestFonts("/rest.css");
    cancel();
    vi.advanceTimersByTime(5000);
    expect(restLink()).toBeNull();
  });
});
