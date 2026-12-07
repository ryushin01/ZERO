import { expect, test } from "@playwright/test";

import { phaseOf, startRun } from "./helpers.js";

/**
 * 서비스 워커 검사: 한 번 방문한 뒤 인터넷을 끊어도(서버에 닿지 못해도) 게임과 백오피스가 열리는지 봅니다.
 * 다른 E2E는 서비스 워커를 막고 돕니다(playwright.config.js의 serviceWorkers: "block").
 * 받아 둔 파일이 테스트의 요청 가로채기를 가리지 않게 하려는 것이라, 이 파일에서만 허용합니다.
 */
test.use({ serviceWorkers: "allow" });

/** 서비스 워커가 설치를 마치고 이 페이지를 맡을 때까지 기다립니다(등록은 첫 화면 뒤 한가할 때 시작). */
async function waitForWorker(page) {
  // navigator.serviceWorker.ready: 워커가 켜지면(active) 끝나는 약속
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // controller: 지금 이 페이지의 요청을 맡고 있는 워커. clients.claim() 뒤에 생깁니다.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

test.describe("서비스 워커", () => {
  test("한 번 방문한 뒤에는 인터넷이 끊겨도 가 보지 않은 화면까지 열리고 한 판을 시작할 수 있습니다", async ({
    page,
    context,
  }) => {
    /** @type {string[]} */
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    await waitForWorker(page);

    // 인터넷을 끊습니다. 이제부터 서버에 닿는 요청은 모두 실패합니다.
    await context.setOffline(true);

    // 새로 고침: 문서를 받아 둔 것으로 돌려줍니다.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: /Zero/ })).toBeVisible();

    // 가 보지 않은 화면: 화면 코드가 미리 받아져 있어 "연결할 수 없음" 안내 없이 뜹니다.
    for (const hash of ["#/codex", "#/guide", "#/records"]) {
      await page.goto(`/${hash}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("button", { name: "다시 시도" })).toHaveCount(0);
    }

    // 한 판을 시작해 전투까지 들어갑니다.
    await page.goto("/");
    await startRun(page);
    await expect.poll(() => phaseOf(page)).toBeTruthy();
    expect(errors).toEqual([]);
  });

  test("게임만 방문했어도 인터넷이 끊긴 채 백오피스가 열리고 데모로 들어갈 수 있습니다", async ({ page, context }) => {
    await page.goto("/");
    await waitForWorker(page);
    await context.setOffline(true);

    await page.goto("/backoffice/");
    await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
    // 입장하면 입장 버튼이 사라지고 백오피스 화면이 뜹니다.
    await expect(page.getByRole("button", { name: "관리자로 둘러보기" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("새 배포가 나오면 지난 배포의 묶음 저장소를 지웁니다", async ({ page }) => {
    await page.goto("/");
    // 지난 배포가 남긴 저장소를 흉내 냅니다.
    await page.evaluate(() => caches.open("zero-shell-old").then(() => undefined));
    await waitForWorker(page);
    await expect
      .poll(() => page.evaluate(() => caches.keys().then((names) => names.filter((n) => n.startsWith("zero-shell-")))))
      .toHaveLength(1);
  });
});
