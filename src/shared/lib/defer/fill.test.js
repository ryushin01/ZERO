// @vitest-environment jsdom
// "빈 자리를 두었다가 받은 뒤 채우기"(fill.js) 테스트. 카드 상세의 소개·계보처럼 따로 받는 내용에 씁니다.
import { describe, expect, it } from "vitest";

import { h } from "../dom.js";
import { fillWhenLoaded } from "./fill.js";

// 약속(then·catch)이 끝나기를 기다립니다. setTimeout 0은 "지금 쌓인 약속들이 모두 처리된 다음"에 실행됩니다.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("fillWhenLoaded", () => {
  // 처음에는 빈 자리(.slot)가 있고, 받은 뒤에는 그 자리가 내용으로 바뀝니다.
  it("받은 뒤 빈 자리를 내용으로 바꿉니다", async () => {
    const box = h(
      "div",
      null,
      fillWhenLoaded(
        h("p", { class: "slot" }),
        async () => undefined,
        () => h("p", null, "소개"),
      ),
    );
    expect(box.querySelector(".slot")).not.toBeNull();
    await settle();
    expect(box.querySelector(".slot")).toBeNull();
    expect(box.textContent).toBe("소개");
  });

  // 내용이 없거나(null) 받기에 실패하면 빈 자리를 남기지 않고 치웁니다(빈 상자가 화면에 남지 않게).
  it("보여 줄 것이 없거나 받지 못하면 빈 자리를 치웁니다", async () => {
    const empty = h(
      "div",
      null,
      fillWhenLoaded(
        h("p"),
        async () => undefined,
        () => null,
      ),
    );
    const failed = h(
      "div",
      null,
      fillWhenLoaded(
        h("p"),
        () => Promise.reject(new Error("끊김")),
        () => h("p", null, "x"),
      ),
    );
    await settle();
    expect(empty.childNodes.length).toBe(0);
    expect(failed.childNodes.length).toBe(0);
  });
});
