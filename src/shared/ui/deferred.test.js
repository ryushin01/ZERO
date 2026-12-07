// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { h } from "../lib/dom.js";
import { fillWhenLoaded } from "./deferred.js";

/** 약속(then·catch)이 끝나기를 기다립니다. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("fillWhenLoaded", () => {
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
