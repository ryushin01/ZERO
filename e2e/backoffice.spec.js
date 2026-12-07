import { expect, test } from "@playwright/test";

import { expectAccessible, goOffline, productionHeaders } from "./helpers.js";

/**
 * 운영 백오피스(/backoffice/) 공개 데모.
 * 데모 입장 → 카드 수정 → 게임 데모에 반영을 바깥 요청을 모두 끊은 채(오프라인) 확인합니다.
 */

/** 입장 화면에서 데모 관리자로 들어갑니다. */
async function enter(page, hash = "") {
  await page.goto(`/backoffice/${hash}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ZERO 운영 백오피스");
  await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
}

test.describe("운영 백오피스", () => {
  test("오프라인: 데모 입장 → 카드 수정 → 게임 데모에 반영", async ({ page, context }) => {
    const blocked = await goOffline(context);

    await page.goto("/backoffice/");
    await expect(page).toHaveTitle("입장 — ZERO 백오피스");
    await expect(page.getByText("공개 데모입니다.")).toBeVisible();
    await expect(page.getByText("데이터 초기화:")).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
    await expect(page).toHaveTitle("대시보드 — ZERO 백오피스");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(page.getByRole("heading", { name: "Cards" })).toBeVisible();
    await expectAccessible(page);

    await page.goto("/backoffice/#/cards");
    await page.getByLabel("이름·아이디·영역으로 찾기").fill("제우스");
    await page.getByRole("link", { name: "제우스" }).click();
    await expect(page).toHaveTitle("제우스 카드 편집 — ZERO 백오피스");
    await page.getByLabel("1번 효과 수치").fill("7");
    await page.getByRole("button", { name: "저장" }).click();
    await expect(page.getByRole("status").filter({ hasText: "저장했습니다" })).toBeVisible();
    await expectAccessible(page);

    // 같은 출처의 게임을 새로 열면 고친 값으로 보입니다.
    await page.goto("/#/codex");
    await page.getByLabel("이름·영역으로 찾기").fill("제우스");
    await expect(page.getByRole("button", { name: /^제우스 .*힘 7 얻기/ })).toBeVisible();

    expect(blocked).toEqual([]);
  });

  test("숨긴 카드는 게임 도감에서 빠지고, 초기화하면 돌아옵니다", async ({ page }) => {
    await enter(page, "#/cards");
    await page.getByLabel("이름·아이디·영역으로 찾기").fill("아테나");
    await page.getByRole("button", { name: "아테나 출시" }).click();
    await expect(page.getByRole("button", { name: "아테나 출시" })).toHaveAttribute("aria-pressed", "false");

    await page.goto("/#/codex");
    await page.getByLabel("이름·영역으로 찾기").fill("아테나");
    await expect(page.getByRole("button", { name: /^아테나 / })).toHaveCount(0);

    await page.goto("/backoffice/#/data");
    await page.getByRole("button", { name: "데모 데이터 초기화" }).click();
    const dialog = page.getByRole("dialog", { name: "데모 데이터를 초기화할까요?" });
    await expect(dialog).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole("button", { name: "초기화" }).click();
    await expect(page.getByRole("status").filter({ hasText: "초기화했습니다" })).toBeVisible();

    await page.goto("/#/codex");
    await page.getByLabel("이름·영역으로 찾기").fill("아테나");
    await expect(page.getByRole("button", { name: /^아테나 / })).toHaveCount(1);
  });

  test("잘못 적으면 그 칸으로 초점이 가고 오류가 이어집니다", async ({ page }) => {
    await enter(page, "#/armaments/mjolnir");
    await expect(page).toHaveTitle("묠니르 무구 편집 — ZERO 백오피스");
    await page.getByLabel("쉬는 턴").fill("0");
    await page.getByRole("button", { name: "저장" }).click();
    const cooldown = page.getByLabel("쉬는 턴");
    await expect(cooldown).toBeFocused();
    await expect(cooldown).toHaveAttribute("aria-invalid", "true");
    await expect(cooldown).toHaveAccessibleDescription(/1에서 99 사이의 정수/);
    await expectAccessible(page);
  });

  test("편집 화면의 이름표는 그림 위에만 겹치고 아래 자료 목록을 가리지 않습니다 @mobile", async ({ page }) => {
    await enter(page);
    for (const hash of ["#/cards/odin", "#/armaments/mjolnir"]) {
      await page.goto(`/backoffice/${hash}`);
      await expect(page.locator(".editor__media .tag")).toBeVisible();
      const box = (selector) => page.locator(selector).boundingBox();
      const tag = await box(".editor__media .tag");
      const art = await box(".editor__media .art");
      const facts = await box(".editor__facts");
      // 이름표의 아랫변이 그림 안쪽에 있고, 자료 목록의 윗변보다 위에 있어야 합니다.
      expect(tag.y + tag.height).toBeLessThanOrEqual(art.y + art.height);
      expect(tag.y + tag.height).toBeLessThanOrEqual(facts.y);
    }
  });

  test("지표 화면은 이 브라우저의 실제 기록(제시·선택·든 판·이긴 판)을 데모 값과 나란히 보입니다", async ({ page }) => {
    // 게임이 남기는 기록과 같은 모양을 넣어 둡니다(제우스: 네 번 제시돼 한 번 고름, 든 두 판 가운데 한 판 승리).
    await page.addInitScript(() => {
      localStorage.setItem(
        "zero:records",
        JSON.stringify({ runs: 2, wins: 1, cards: { zeus: { offered: 4, taken: 1, runs: 2, wins: 1 } } }),
      );
    });
    await enter(page, "#/metrics");
    await page.getByLabel("정렬").selectOption("real");
    const row = page.getByRole("row", { name: /제우스/ });
    await expect(row.getByRole("cell", { name: "25.0% (1/4)" })).toBeVisible();
    await expect(row.getByRole("cell", { name: "50.0% (1/2)" })).toBeVisible();
    await expect(page.getByText("이 브라우저에 실제 기록이 있는 카드")).toBeVisible();
    await expectAccessible(page);
  });

  test("메뉴는 모달로 열리고 Escape로 닫히면 메뉴 단추로 초점이 돌아옵니다", async ({ page }) => {
    await enter(page);
    const menu = page.getByRole("button", { name: "메뉴 열기" });
    await menu.click();
    const nav = page.getByRole("dialog", { name: "백오피스 메뉴" });
    await expect(nav.getByRole("link", { name: /Balance/ })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press("Escape");
    await expect(nav).toBeHidden();
    await expect(menu).toBeFocused();
    await menu.click();
    await nav.getByRole("link", { name: /World/ }).click();
    await expect(page).toHaveTitle("전장·괴물·보스 — ZERO 백오피스");
  });

  test("화면마다 고유한 제목이 있고 axe 위반이 없습니다", async ({ page }) => {
    await enter(page);
    const titles = {
      "#/cards": "카드",
      "#/armaments": "무구",
      "#/metrics": "밸런스 지표",
      "#/daily": "오늘의 신화 일정",
      "#/world": "전장·괴물·보스",
      "#/duels": "2인 듀얼 현황",
      "#/data": "데이터",
    };
    for (const [hash, title] of Object.entries(titles)) {
      await page.goto(`/backoffice/${hash}`);
      await expect(page).toHaveTitle(`${title} — ZERO 백오피스`);
      await expectAccessible(page);
    }
  });

  test("가져올 파일이 틀리면 하나도 바꾸지 않고 이유를 알립니다", async ({ page }) => {
    await enter(page, "#/data");
    await page.getByLabel("밸런스 JSON 파일").setInputFiles({
      name: "wrong.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ kind: "zero-balance", version: 1, cards: { "no-such-god": { cost: 1 } } })),
    });
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("게임에 없는 아이디");
    await expect(alert).toBeFocused();

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "JSON 내보내기" }).click();
    expect((await download).suggestedFilename()).toMatch(/^zero-balance-\d{4}-\d{2}-\d{2}\.json$/);
  });

  test("운영과 같은 CSP에서 위반이 없습니다", async ({ page }) => {
    const headers = productionHeaders("/backoffice/");
    expect(headers["content-security-policy"]).toContain("script-src 'self'");
    await page.route(
      (url) => url.pathname === "/backoffice/" || url.pathname === "/backoffice/index.html",
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, headers: { ...response.headers(), ...headers } });
      },
    );
    await page.addInitScript(() => {
      /** @type {string[]} */
      const found = [];
      Object.defineProperty(window, "__cspViolations", { value: found });
      document.addEventListener("securitypolicyviolation", (event) =>
        found.push(`${event.violatedDirective} ${event.blockedURI}`),
      );
    });
    await enter(page, "#/cards/zeus");
    await expect(page.getByRole("img", { name: /제우스/ })).toBeVisible();
    await page.goto("/backoffice/#/metrics");
    await expect(page.getByRole("table")).toBeVisible();
    expect(await page.evaluate(() => /** @type {any} */ (window).__cspViolations)).toEqual([]);
  });

  test("Works 구역에 닿으면 라이트에서 다크로 바뀌고, 위로 올라가면 라이트로 돌아옵니다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" }); // 설정 기본값은 동작 줄이기라 보간을 보려면 끕니다
    await enter(page);
    const night = () => page.evaluate(() => Number(document.documentElement.style.getPropertyValue("--night") || 0));
    const tone = () => page.evaluate(() => document.documentElement.dataset.tone);
    const scrollToWorks = (offset) =>
      page.evaluate((offset) => {
        const works = /** @type {HTMLElement} */ (document.querySelector("[data-night-trigger]"));
        window.scrollTo(0, works.getBoundingClientRect().top + window.scrollY - offset);
      }, offset);
    const bg = () => page.evaluate(() => getComputedStyle(document.querySelector("main")).backgroundColor);

    await expect(page.getByRole("heading", { name: "Works" })).toBeAttached();
    expect(await night()).toBe(0);
    const dayBg = await bg();

    // 구역이 화면 아래쪽에 닿는 만큼 진행률이 오릅니다.
    const height = page.viewportSize()?.height ?? 800;
    await scrollToWorks(height * 0.65);
    await expect.poll(night).toBeGreaterThan(0);
    await expect.poll(night).toBeLessThan(1);

    // 충분히 올라오면 다크: 배경이 바뀌고 모든 글자가 대비 기준을 지킵니다.
    await scrollToWorks(height * 0.3);
    await expect.poll(night).toBe(1);
    expect(await tone()).toBe("night");
    expect(await bg()).not.toBe(dayBg);
    await expectAccessible(page);

    // 다시 위로 올라가면 라이트로 돌아옵니다.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(night).toBe(0);
    expect(await tone()).toBe("day");
    expect(await bg()).toBe(dayBg);
    await expectAccessible(page);
  });

  test("동작 줄이기에서는 중간 색 없이 바로 바뀝니다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await enter(page);
    await expect(page.getByRole("heading", { name: "Works" })).toBeAttached();
    const seen = new Set();
    for (const offset of [0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) {
      await page.evaluate((fraction) => {
        const works = /** @type {HTMLElement} */ (document.querySelector("[data-night-trigger]"));
        window.scrollTo(0, works.getBoundingClientRect().top + window.scrollY - innerHeight * fraction);
      }, offset);
      await page.waitForTimeout(100);
      seen.add(await page.evaluate(() => document.documentElement.style.getPropertyValue("--night") || "0"));
    }
    expect([...seen].sort()).toEqual(["0", "1"]);
  });

  test("휴대폰에서도 입장하고 메뉴를 엽니다 @mobile", async ({ page }) => {
    await enter(page);
    await expect(page).toHaveTitle("대시보드 — ZERO 백오피스");
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    await expect(page.getByRole("dialog", { name: "백오피스 메뉴" })).toBeVisible();
    await expectAccessible(page);
  });
});
