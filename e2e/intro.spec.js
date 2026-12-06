import { expect, test } from "@playwright/test";

import { expectAccessible, goOffline } from "./helpers.js";

/**
 * 입장 인트로(레퍼런스: before-we-met.vercel.app). 처음 화면 주소로 들어온 첫 방문자에게만 보입니다.
 * 다른 E2E는 건너뛰기를 저장한 상태로 시작하므로(playwright.config.js), 여기서는 빈 저장소로 시작합니다.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const intro = (page) => page.getByRole("region", { name: "ZERO 입장" });
const enter = (page) => page.getByRole("button", { name: /STEP INTO THE VOID\. ENTER/ });

test.describe("입장 인트로", () => {
  test.describe("움직임이 있는 환경", () => {
    test.use({ reducedMotion: "no-preference" });

    test("입장을 누르면 틈으로 다가가는 연출 뒤 처음 화면으로 들어가고 제목에 초점이 옵니다 @mobile", async ({
      page,
    }) => {
      await page.goto("/");
      await expect(intro(page)).toBeVisible();
      await expect(page.getByText("STEP INTO THE VOID.")).toBeVisible();
      // 뒤의 처음 화면은 인트로가 닫힐 때까지 조작할 수 없습니다.
      await expect(page.locator("main")).toHaveAttribute("inert", "");
      await enter(page).click();
      await expect(intro(page)).toHaveAttribute("data-state", "entering");
      await expect(intro(page)).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      await expect(page.locator("main")).not.toHaveAttribute("inert", "");
      await expect(page.getByRole("link", { name: "새 기록 시작" })).toBeVisible();
    });

    test("키보드만으로 입장합니다(Tab으로 입장 단추, Enter로 들어감)", async ({ page }) => {
      await page.goto("/");
      await page.keyboard.press("Tab");
      await expect(enter(page)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(intro(page)).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    });

    test("소리는 켜기 전에는 나지 않고, 켜면 단추가 눌린 상태가 됩니다", async ({ page }) => {
      await page.addInitScript(() => {
        const Original = window.AudioContext;
        /** @type {any} */ (window).__audioContexts = 0;
        window.AudioContext = class extends Original {
          constructor(...args) {
            super(...args);
            /** @type {any} */ (window).__audioContexts += 1;
          }
        };
      });
      await page.goto("/");
      const sound = page.getByRole("button", { name: /TAP TO ENABLE SOUND/ });
      await expect(sound).toHaveAttribute("aria-pressed", "false");
      expect(await page.evaluate(() => /** @type {any} */ (window).__audioContexts)).toBe(0);
      // 화면에서는 숨겨져 있고 키보드 초점이 오면 보입니다.
      await sound.focus();
      await sound.click();
      await expect(page.getByRole("button", { name: /SOUND ON/ })).toHaveAttribute("aria-pressed", "true");
      expect(await page.evaluate(() => /** @type {any} */ (window).__audioContexts)).toBe(1);
    });
  });

  test("건너뛰기는 바로 처음 화면으로 들어가고, Escape도 같습니다", async ({ page }) => {
    await page.goto("/");
    const skip = page.getByRole("button", { name: "건너뛰기" });
    await skip.focus();
    await skip.click();
    await expect(intro(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();

    await page.reload();
    await expect(intro(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await expect(intro(page)).toHaveCount(0);
  });

  test("「다음부터 바로 시작」을 고르면 다시 방문해도 인트로 없이 처음 화면이 뜹니다", async ({ page }) => {
    await page.goto("/");
    const remember = page.getByRole("checkbox", { name: "다음부터 바로 시작" });
    await remember.focus();
    await remember.check();
    await enter(page).click();
    await expect(intro(page)).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Zero");
    await expect(intro(page)).toHaveCount(0);
  });

  test("다른 주소로 바로 들어오면 인트로 없이 그 화면을 엽니다", async ({ page }) => {
    await page.goto("/#/codex");
    await expect(page.getByRole("heading", { level: 1, name: "도감" })).toBeVisible();
    await expect(intro(page)).toHaveCount(0);
  });

  test("동작 줄이기에서는 정지 화면이고, 입장하면 연출 없이 바로 들어갑니다 @mobile", async ({ page }) => {
    await page.goto("/");
    await expect(intro(page)).toHaveClass(/intro--still/);
    const animations = await page.evaluate(() =>
      document.getAnimations().filter((a) => a.effect?.target instanceof Element && a.effect.target.closest(".intro")),
    );
    expect(animations).toHaveLength(0);
    await enter(page).click();
    await expect(intro(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  });

  test("바깥 요청 없이 뜨고, 장식은 숨기며 접근성 검사를 통과합니다 @mobile", async ({ page, context }) => {
    const blocked = await goOffline(context);
    await page.goto("/");
    await expect(intro(page)).toBeVisible();
    // 글꼴(Cinzel·JetBrains Mono)은 저장소 묶음의 파일입니다.
    await expect.poll(() => page.evaluate(() => document.fonts.check('500 30px "Cinzel"'))).toBe(true);
    for (const decor of [".intro__scene", ".intro__dust", ".intro__vignette", ".intro__flash", ".intro__grain"]) {
      await expect(page.locator(decor)).toHaveAttribute("aria-hidden", "true");
    }
    await expectAccessible(page);
    expect(blocked).toEqual([]);
  });
});
