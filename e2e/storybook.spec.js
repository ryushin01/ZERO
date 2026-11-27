import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { expectAccessible } from "./helpers.js";

/**
 * Storybook 스토리마다: axe 위반이 있으면 실패하고(.storybook/preview.js의 a11y.test = "error"와 같은 기준),
 * Linux에서는 기준 이미지와 비교합니다(시각 회귀). 빌드에 함께 들어간 dist/storybook을 씁니다.
 */
const index = JSON.parse(readFileSync(new URL("../dist/storybook/index.json", import.meta.url), "utf8"));
/** @type {{ id: string, title: string, name: string }[]} */
const stories = Object.values(index.entries).filter((entry) => entry.type === "story");

test.describe("Storybook 스토리", () => {
  test("스토리가 있습니다", () => {
    expect(stories.length).toBeGreaterThan(10);
  });

  for (const story of stories) {
    test(`${story.title} / ${story.name}`, async ({ page }) => {
      // addon-a11y가 스토리를 그릴 때 스스로 axe를 돌리면 같은 문서에서 두 axe가 겹치므로(“Axe is already running”), 자동 실행을 끕니다.
      // 기준은 같습니다(이 검사가 위반이면 실패).
      await page.goto(`/storybook/iframe.html?id=${story.id}&viewMode=story&globals=a11y.manual:!true`);
      const root = page.locator("#storybook-root");
      await expect(root).not.toBeEmpty();
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => page.evaluate(() => [...document.images].every((img) => img.complete))).toBe(true);

      await expectAccessible(page);

      if (process.platform === "linux") {
        await expect(page).toHaveScreenshot(`story-${story.id}.png`, {
          animations: "disabled",
          caret: "hide",
          maxDiffPixelRatio: 0.002,
        });
      }
    });
  }
});
