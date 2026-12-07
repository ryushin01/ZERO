// @vitest-environment jsdom
// 화면 제목으로 초점 옮기기(focus.js) 테스트. 화면이 바뀌면 낭독기 사용자가 새 화면을 알 수 있게 h1으로 초점을 옮깁니다.
import { describe, expect, it } from "vitest";

import { h } from "../lib/dom.js";
import { focusHeading } from "./focus.js";

describe("focusHeading", () => {
  // document.activeElement: 지금 초점이 있는 요소
  it("화면의 제목(h1)으로 초점을 옮기고, Tab 순서에는 넣지 않습니다", () => {
    const main = h("main", null, h("h1", null, "도감"), h("button", { type: "button" }, "닫기"));
    document.body.replaceChildren(main);

    expect(focusHeading(main)).toBe(true);

    const heading = main.querySelector("h1");
    expect(document.activeElement).toBe(heading);

    // tabindex="-1": 코드로는 초점을 줄 수 있지만 Tab 키로는 들르지 않는 값
    expect(heading?.getAttribute("tabindex")).toBe("-1");
  });

  // 제목이 없는 화면에서는 아무것도 하지 않고 false를 돌려줍니다(초점은 body에 그대로).
  it("제목이 없으면 초점을 옮기지 않고 false를 돌려줍니다", () => {
    const main = h("main", null, h("button", { type: "button" }, "닫기"));
    document.body.replaceChildren(main);

    expect(focusHeading(main)).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });
});
