// Storybook 스토리마다: axe 위반이 있으면 실패하고(.storybook/preview.js의 a11y.test = "error"와 같은 기준),
// Linux에서는 기준 이미지와 비교합니다(시각 회귀). 빌드에 함께 들어간 dist/storybook을 씁니다.
import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { expectAccessible } from "./helpers.js";

// Storybook이 빌드하며 만든 스토리 목록(index.json)을 읽어, 스토리마다 테스트를 하나씩 만듭니다.
const index = JSON.parse(readFileSync(new URL("../dist/storybook/index.json", import.meta.url), "utf8"));
/** @type {{ id: string, title: string, name: string }[]} */
const stories = Object.values(index.entries).filter((entry) => entry.type === "story");

test.describe("Storybook 스토리", () => {
  // 목록을 읽지 못해 테스트가 0개가 되어도 "통과"로 보이지 않게 하는 안전장치
  test("스토리가 있습니다", () => {
    expect(stories.length).toBeGreaterThan(10);
  });

  // 반복문으로 테스트를 만듭니다. 스토리를 더하면 테스트도 저절로 늘어납니다.
  for (const story of stories) {
    test(`${story.title} / ${story.name}`, async ({ page }) => {
      // addon-a11y가 스토리를 그릴 때 스스로 axe를 돌리면 같은 문서에서 두 axe가 겹치므로(“Axe is already running”), 자동 실행을 끕니다.
      // 기준은 같습니다(이 검사가 위반이면 실패). iframe.html은 스토리 하나만 그리는 문서입니다.
      await page.goto(`/storybook/iframe.html?id=${story.id}&viewMode=story&globals=a11y.manual:!true`);
      const root = page.locator("#storybook-root");
      await expect(root).not.toBeEmpty();
      // 글꼴과 그림을 모두 받은 뒤에 검사합니다. expect.poll: 값이 기대와 같아질 때까지 되풀이해 확인
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => page.evaluate(() => [...document.images].every((img) => img.complete))).toBe(true);

      await expectAccessible(page);

      // 글자 그리기가 운영체제마다 달라 기준 이미지 비교는 Linux에서만 합니다. 0.2%까지의 화소 차이는 봐줍니다.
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
