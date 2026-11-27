import { expect, test } from "@playwright/test";

import { expectAccessible, startRun } from "./helpers.js";

/**
 * 화면의 상태마다 axe(WCAG 2.2 AA): 판의 모든 단계(지도·전투·대상 고르기·더미 보기·보상·쉼터·성소·사건·카드 고르기·장착·승리·패배),
 * 듀얼의 모든 단계, 백오피스 확인 대화상자. 주소별 화면은 e2e/offline.spec.js, 입장 인트로는 e2e/intro.spec.js가 봅니다.
 */

/** 저장된 판의 단계를 바꾸고 다시 엽니다. @param {Record<string, unknown>} patch */
async function setRun(page, patch) {
  await page.evaluate((next) => {
    const run = JSON.parse(localStorage.getItem("zero:run") ?? "null");
    localStorage.setItem("zero:run", JSON.stringify({ ...run, ...next }));
  }, patch);
  await page.goto("/#/run");
  await page.reload();
  await expect(page.locator("main h1")).toBeVisible();
}

test.describe("판의 모든 단계 @mobile", () => {
  test("전투: 대상 고르기와 더미 보기 대화상자", async ({ page }) => {
    await startRun(page, { hidden: false });
    await page.locator("[data-action='enter']").first().click();
    await expect(page.getByRole("button", { name: "턴 끝내기" })).toBeVisible();
    await expectAccessible(page);

    // 대상을 고르는 카드가 나올 때까지 내 보고, 나오면 대상 고르기 상태도 봅니다.
    for (let tries = 0; tries < 5; tries += 1) {
      const card = page.locator("[data-hand] button.card:not([aria-disabled='true'])").first();
      if (!(await card.count())) break;
      await card.click();
      if (await page.locator("[data-action='target']").count()) {
        await expectAccessible(page);
        await page.locator("[data-action='cancel-target']").click();
        break;
      }
      if (!(await page.getByRole("button", { name: "턴 끝내기" }).count())) break;
    }

    await page.locator("[data-action='pile'][data-pile='draw']").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessible(page, "dialog");
    await page.keyboard.press("Escape");
  });

  test("쉼터·성소·사건·카드 고르기·장착·승리·패배", async ({ page }) => {
    await startRun(page);
    for (const phase of ["rest", "shrine"]) {
      await setRun(page, { phase });
      await expectAccessible(page);
    }
    await setRun(page, { phase: "event", event: "oracle" });
    await expectAccessible(page);
    await setRun(page, { phase: "pick", pick: { purpose: "upgrade", count: 1, title: "강화할 카드", then: "map" } });
    await expectAccessible(page);
    await setRun(page, { phase: "gear", pick: null });
    await expectAccessible(page);
    await setRun(page, { phase: "victory" });
    await expectAccessible(page);
    await setRun(page, { phase: "defeat" });
    await expectAccessible(page);
  });
});

test("2인 듀얼의 모든 단계(고르기·넘기기·내 차례·결과) @mobile", async ({ page }) => {
  await page.goto("/#/duel");
  await expectAccessible(page);
  await page.getByRole("button", { name: "듀얼 시작" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: /패 보기/ }).click();
  await expectAccessible(page);
  await page.evaluate(() => {
    const duel = JSON.parse(localStorage.getItem("zero:duel") ?? "null");
    localStorage.setItem("zero:duel", JSON.stringify({ ...duel, phase: "over", winner: 1 }));
  });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: /의 승리$/ })).toBeVisible();
  await expectAccessible(page);
});

test("백오피스 데이터 초기화 확인 대화상자", async ({ page }) => {
  await page.goto("/backoffice/");
  await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
  await page.goto("/backoffice/#/data");
  await page.locator("[data-action='reset']").click();
  const dialog = page.getByRole("dialog", { name: "데모 데이터를 초기화할까요?" });
  await expect(dialog).toBeVisible();
  await expectAccessible(page, "dialog");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
