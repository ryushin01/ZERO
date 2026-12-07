// 시각 회귀: 게임·백오피스 주요 화면(데스크톱·휴대폰)을 기준 이미지와 비교합니다. 모양이 뜻하지 않게 바뀌면 알려 줍니다.
// - 기준 이미지는 Linux(CI와 같은 Playwright Docker 이미지)에서 만듭니다. 글자 그리기가 운영체제마다 달라 다른 OS에서는 건너뜁니다.
//   다시 만들기: `pnpm test:visual:update` (Docker 필요) 또는 CI를 「시각 회귀 기준 이미지 다시 만들기」로 실행한 결과물(visual-snapshots-*)
// - 날짜는 고정하고(오늘의 신화), Math.random은 시드로 고정합니다. 애니메이션은 멈추고, 3D 캔버스·먼지 같은 장식은 가립니다.
import { expect, test } from "@playwright/test";

// 조건이 참이면 이 파일의 테스트를 모두 건너뜁니다(이유를 함께 적음).
test.skip(
  process.platform !== "linux",
  "기준 이미지는 Linux(Playwright Docker 이미지) 기준입니다. pnpm test:visual:update를 쓰세요.",
);

// 고정할 시각(UTC). 오늘의 신화가 날짜로 정해지므로 날짜가 바뀌면 화면이 달라집니다.
const FIXED_TIME = new Date("2026-11-27T03:00:00Z");

// 테스트마다 먼저: 시계를 고정하고, 무작위를 정해진 순서로 바꿉니다.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.addInitScript(() => {
    // 화면에 쓰는 무작위(새 판 후보, 처음 화면 고리 등)를 시드로 고정합니다. (mulberry32: 작은 난수 생성기)
    // Math.random을 같은 시드로 시작하는 함수로 바꿔치기해, 언제 돌려도 같은 수가 같은 순서로 나옵니다.
    let seed = 20261127;
    Math.random = () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
});

// 글꼴과 화면 안의 그림을 모두 받은 뒤까지 기다립니다(화면 밖 그림은 늦게 받으므로 보지 않음).
async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.images]
          .filter((img) => {
            const r = img.getBoundingClientRect();
            return r.bottom > 0 && r.top < innerHeight && r.width > 0;
          })
          .every((img) => img.complete),
      ),
    )
    .toBe(true);
}

/** @param {import("@playwright/test").Page} page @param {string} name */
// 화면을 찍어 기준 이미지와 비교합니다. 없으면(로컬) 새로 만들고, CI에서는 없거나 다르면 실패합니다.
// mask: 그 요소를 색 상자로 가립니다(3D 캔버스·먼지·입자는 찍을 때마다 달라짐).
async function snap(page, name) {
  await settle(page);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    animations: "disabled",
    caret: "hide",
    mask: [page.locator("canvas.battle-stage"), page.locator(".intro__dust"), page.locator(".intro__grain")],
    maxDiffPixelRatio: 0.002,
  });
}

// 인트로는 빈 저장소로 처음 화면에 들어온 방문자에게만 보입니다. 그래서 기본 설정("인트로 건너뛰기"가 저장됨)을 쓰지 않는 새 context를 만듭니다.
test("입장 인트로(정지 화면) @mobile", async ({ browser }, testInfo) => {
  const context = await browser.newContext({ ...testInfo.project.use, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_TIME);
  await page.goto("/");
  await expect(page.getByRole("region", { name: "ZERO 입장" })).toBeVisible();
  await snap(page, "intro");
  await context.close();
});

// 게임 화면: [기준 이미지 이름, 주소]
const GAME = [
  ["title", "/"],
  ["new", "/#/new"],
  ["daily", "/#/new/daily"],
  ["codex", "/#/codex"],
  ["guide", "/#/guide"],
  ["duel", "/#/duel"],
  ["not-found", "/#/없는-주소"],
];

// 화면마다 테스트 하나
for (const [name, path] of GAME) {
  test(`게임 ${name} @mobile`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await snap(page, `game-${name}`);
  });
}

// 오늘의 신화로 시작해(날짜가 고정이라 늘 같은 판) 지도와 첫 전투를 찍습니다.
test("게임 지도와 전투(2D) @mobile", async ({ page }) => {
  await page.goto("/#/new/daily");
  await page
    .getByRole("button", { name: /로 시작$/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1, name: /1장/ })).toBeVisible();
  await snap(page, "game-map");
  await page.locator("[data-action='enter']").first().click();
  await expect(page.getByRole("button", { name: "턴 끝내기" })).toBeVisible();
  await snap(page, "game-battle");
});

// 백오피스 화면: [기준 이미지 이름, 해시 주소]
const BACKOFFICE = [
  ["dashboard", ""],
  ["cards", "#/cards"],
  ["card-editor", "#/cards/zeus"],
  ["armaments", "#/armaments"],
  ["metrics", "#/metrics"],
  ["daily", "#/daily"],
  ["world", "#/world"],
  ["duels", "#/duels"],
  ["data", "#/data"],
];

// 입장 화면(데모로 들어가기 전)
test("백오피스 입장 @mobile", async ({ page }) => {
  await page.goto("/backoffice/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await snap(page, "bo-entry");
});

// 데모로 들어간 뒤 화면마다 테스트 하나
for (const [name, hash] of BACKOFFICE) {
  test(`백오피스 ${name} @mobile`, async ({ page }) => {
    await page.goto("/backoffice/");
    await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
    if (hash) await page.goto(`/backoffice/${hash}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await snap(page, `bo-${name}`);
  });
}
