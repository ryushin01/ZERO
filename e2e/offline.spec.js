// 오프라인 검사: localhost 밖으로 나가는 요청을 모두 끊은 채 모든 화면과 주요 상태가 내용과 함께 뜨는지 봅니다.
// 게임 자료(신·무구·그림·글꼴, Ark 소장 자료)는 모두 저장소에 있고 Ark는 동기화 때만 읽으므로, 실행 중에는 바깥 요청이 없어야 합니다.
// 테스트용 빌드에는 .env가 없어 Sentry도 켜지지 않습니다. 2인 듀얼은 한 기기에서 번갈아 두는 대전이라 서버가 없습니다.
// 전장 3D(Babylon.js)의 오프라인 검사는 소프트웨어 렌더러가 필요해 e2e/stage.spec.js에 있습니다.
// "한 번 방문한 뒤 인터넷이 완전히 끊겨도 열리는지"(서비스 워커)는 e2e/sw.spec.js가 봅니다.
//
// 배포본도 같은 검사로 확인합니다(배포 주소 밖 요청을 모두 끊음):
// `E2E_BASE_URL=https://zero-ryushin01.pages.dev pnpm exec playwright test offline stage`
import { expect, test } from "@playwright/test";

import { expectAccessible, goOffline, phaseOf } from "./helpers.js";

// 깨진 그림: 받기를 마쳤는데(complete) 크기가 0인(받지 못한) 그림의 주소 목록
// evaluateAll: 찾은 요소 전부를 브라우저 안의 함수에 넘겨 계산합니다.
const brokenImages = (page) =>
  page
    .locator("main img, dialog[open] img")
    .evaluateAll((list) =>
      list
        .filter(
          (img) =>
            /** @type {HTMLImageElement} */ (img).complete && /** @type {HTMLImageElement} */ (img).naturalWidth === 0,
        )
        .map((img) => img.getAttribute("src")),
    );

// 그림이 하나 이상 있고 모두 받아졌는지
const imagesLoaded = (locator) =>
  locator.evaluateAll((list) => list.length > 0 && list.every((img) => img.complete && img.naturalWidth > 0));

// 화면이 내용과 함께 떴는지: 제목이 있고, 본문이 비지 않았고, 깨진 그림이 없고, axe 위반이 없음
async function expectScreen(page, heading) {
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await expect(page.locator("main")).not.toBeEmpty();
  await expect.poll(() => brokenImages(page)).toEqual([]);
  await expectAccessible(page);
}

// 잡지 못한 예외(pageerror)를 모읍니다. 끝에서 하나도 없었는지 봅니다.
function pageErrors(page) {
  /** @type {string[]} */
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test.describe("오프라인", () => {
  // 게임의 주소를 하나씩 열어 봅니다: 처음 화면, 새 판, 오늘의 신화, 도움말, 듀얼, 없는 주소, 판이 없을 때의 판 주소
  test("게임의 모든 주소가 바깥 요청 없이 내용과 함께 뜨고 접근성 검사를 통과합니다 @mobile", async ({
    page,
    context,
  }) => {
    const blocked = await goOffline(context);
    const errors = pageErrors(page);

    await page.goto("/");
    await expectScreen(page, /Zero/);
    await expect.poll(() => imagesLoaded(page.locator(".title__tile img"))).toBe(true);

    await page.goto("/#/new");
    await expectScreen(page, "길잡이 신화를 고르세요");
    await expect(page.getByRole("button", { name: /로 시작$/ }).first()).toBeVisible();

    await page.goto("/#/new/daily");
    await expectScreen(page, /오늘의 신화 · \d+월 \d+일/);
    await expect(page.getByRole("button", { name: /로 시작$/ }).first()).toBeVisible();

    await page.goto("/#/guide");
    await expectScreen(page, "도움말");
    await expect(page.getByRole("table", { name: /계열별 효과/ })).toBeVisible();

    await page.goto("/#/duel");
    await expectScreen(page, "2인 듀얼");
    await expect(page.getByRole("button", { name: "듀얼 시작" })).toBeVisible();

    await page.goto("/#/없는-주소");
    await expectScreen(page, "이 기록은 이미 지워졌습니다");

    // 판이 없는데 판 주소로 오면 새 판 화면으로 보냅니다.
    await page.goto("/#/run");
    await expectScreen(page, "길잡이 신화를 고르세요");

    // 끊긴 바깥 요청도, 잡지 못한 예외도 없어야 합니다.
    expect(blocked).toEqual([]);
    expect(errors).toEqual([]);
  });

  // 도감: 탭 이름을 화면에서 읽어 와 탭마다 눌러 봅니다(탭을 더해도 테스트를 고칠 필요가 없음).
  test("도감의 모든 탭과 카드 상세(Ark 소장 자료·소개·계보)가 바깥 요청 없이 뜹니다", async ({ page, context }) => {
    // 탭마다 카드 수백 장을 axe로 검사하므로 제한 시간을 늘립니다.
    test.setTimeout(120_000);
    const blocked = await goOffline(context);
    const errors = pageErrors(page);

    await page.goto("/#/codex");
    await expectScreen(page, "도감");
    const names = await page.getByRole("tablist", { name: "도감 구분" }).getByRole("tab").allTextContents();
    expect(names.length).toBeGreaterThan(3);
    for (const name of names) {
      await page.getByRole("tab", { name, exact: true }).click();
      const panel = page.getByRole("tabpanel", { name });
      await expect(panel).toBeVisible();
      await expect(panel).not.toBeEmpty();
      await expect.poll(() => brokenImages(page)).toEqual([]);
      await expectAccessible(page);
    }

    // 카드 상세의 Ark 소장 자료(그림)·소개·계보는 따로 받는 묶음이지만 모두 같은 출처의 파일입니다.
    await page.getByRole("tab", { name: names[0], exact: true }).click();
    await page.getByLabel("이름·영역으로 찾기").fill("제우스");
    await page.getByRole("button", { name: /^제우스 / }).click();
    const detail = page.getByRole("dialog", { name: "제우스" });
    const source = detail.locator(".card-detail__source img");
    await expect(source).toBeVisible();
    // 자료 그림의 실제 주소(currentSrc)가 이 사이트와 같은 출처인지 확인합니다.
    const sourceUrl = await source.evaluate((img) => /** @type {HTMLImageElement} */ (img).currentSrc);
    expect(new URL(sourceUrl).origin).toBe(new URL(page.url()).origin);
    await expect.poll(() => imagesLoaded(detail.locator("img"))).toBe(true);
    await expect(detail.locator(".card-detail__summary")).not.toBeEmpty();
    await expect(detail.getByRole("definition").filter({ hasText: "크로노스" })).toBeVisible();
    await expectAccessible(page, "dialog");
    await page.keyboard.press("Escape");
    await expect(detail).toBeHidden();

    expect(blocked).toEqual([]);
    expect(errors).toEqual([]);
  });

  // 한 판을 처음부터 끝까지 실제로 눌러 봅니다(이기든 지든 끝까지).
  test("오늘의 신화로 시작해 덱 보기·장착·지도·전투(2D)를 거쳐 한 판을 끝까지 합니다", async ({ page, context }) => {
    // 판 전체를 실제로 눌러 끝까지 가므로 다른 E2E보다 오래 걸립니다.
    test.setTimeout(300_000);
    const blocked = await goOffline(context);
    const errors = pageErrors(page);

    await page.goto("/#/new/daily");
    await page
      .getByRole("button", { name: /로 시작$/ })
      .first()
      .click();
    await expectScreen(page, /1장/);

    // 덱 보기 대화상자
    await page.getByRole("button", { name: /^덱 \d+장$/ }).click();
    const deck = page.getByRole("dialog", { name: "내 덱" });
    await expect(deck).toBeVisible();
    await expect.poll(() => brokenImages(page)).toEqual([]);
    await expectAccessible(page, "dialog");
    await page.keyboard.press("Escape");
    await expect(deck).toBeHidden();

    // 장착 화면
    await page.locator("[data-action='open-gear']").click();
    await expectScreen(page, "장착");
    await page.getByRole("button", { name: "지도로 돌아가기" }).click();

    // 처음 만난 단계마다 화면을 검사하고, 단계에 맞는 동작을 하나씩 합니다. 1500걸음 안에 끝나야 합니다.
    const seen = new Set();
    for (let step = 0; step < 1500; step += 1) {
      const phase = await phaseOf(page);
      if (phase === "victory" || phase === "defeat") break;
      if (!seen.has(phase)) {
        seen.add(phase);
        await expect(page.locator("main h1")).toBeVisible();
        await expect.poll(() => brokenImages(page)).toEqual([]);

        // 전투는 피해 숫자가 떠오르는 동안 명도 대비를 잴 수 없으므로 첫 카드를 내기 전에 검사합니다.
        await expectAccessible(page);
      }
      // 지도: 갈 수 있는 첫 칸으로 / 전투: 낼 수 있는 카드를 내고 없으면 턴 넘기기 / 보상: 카드를 받거나 떠나기 / 카드 고르기: 그만두기
      if (phase === "map") {
        await page.locator("[data-action='enter']").first().click();
      } else if (phase === "battle") {
        const card = page.locator("[data-hand] button.card:not([aria-disabled='true'])").first();
        if (await card.count()) {
          await card.click();
          const target = page.locator("[data-action='target']").first();
          if (await target.count()) await target.click();
        } else {
          await page.getByRole("button", { name: "턴 끝내기" }).click();
        }
      } else if (phase === "reward") {
        const take = page.locator("[data-action='take-card']:not([disabled]):not([aria-disabled='true'])").first();
        if (await take.count()) await take.click();
        else await page.locator("[data-action='leave-reward']").click();
      } else if (phase === "pick") {
        await page.locator("[data-action='cancel-pick']").click();
      } else {
        // 쉼터·성소·사건: 고를 수 있는 첫 선택지
        await page.locator("main button[data-action]:not([disabled]):not([aria-disabled='true'])").first().click();
      }
    }

    // 승리나 패배로 끝났고, 적어도 지도와 전투는 거쳤으며, 결과 화면이 제대로 떴는지
    const end = await phaseOf(page);
    expect(["victory", "defeat"]).toContain(end);
    expect([...seen]).toEqual(expect.arrayContaining(["map", "battle"]));
    await expectScreen(page, /./);
    await expect(page.getByRole("button", { name: "결과 복사하기" })).toBeVisible();

    expect(blocked).toEqual([]);
    expect(errors).toEqual([]);
  });

  // 듀얼을 끝까지 둡니다: 넘기기 화면이면 패를 펼치고, 낼 카드가 있으면 내고, 없으면 차례를 넘깁니다.
  test("2인 듀얼을 바깥 요청 없이 끝까지 둡니다(서버 없이 한 기기에서 번갈아 둠)", async ({ page, context }) => {
    test.setTimeout(180_000);
    const blocked = await goOffline(context);
    const errors = pageErrors(page);

    await page.goto("/#/duel");
    await page.getByRole("button", { name: "듀얼 시작" }).click();
    await expectScreen(page, "플레이어 1의 차례");
    await page.getByRole("button", { name: /패 보기/ }).click();
    await expectScreen(page, /플레이어 1의 차례/);

    const duelPhase = () => page.evaluate(() => JSON.parse(localStorage.getItem("zero:duel") ?? "null")?.phase);
    for (let step = 0; step < 800; step += 1) {
      const phase = await duelPhase();
      if (phase === "over") break;
      if (phase === "handoff") {
        await page.getByRole("button", { name: /패 보기/ }).click();
        continue;
      }
      const card = page.locator("[data-action='duel-card']:not([aria-disabled='true'])").first();
      if (await card.count()) await card.click();
      else await page.getByRole("button", { name: "차례 끝내기" }).click();
    }
    expect(await duelPhase()).toBe("over");
    await expectScreen(page, /의 승리$/);
    await expect(page.getByRole("button", { name: "같은 클래스로 다시" })).toBeVisible();

    expect(blocked).toEqual([]);
    expect(errors).toEqual([]);
  });

  // 백오피스: 입장, 대시보드, 모든 목록 화면, 없는 주소, 카드·무구 편집 화면
  test("백오피스의 모든 화면이 바깥 요청 없이 내용과 함께 뜹니다", async ({ page, context }) => {
    const blocked = await goOffline(context);
    const errors = pageErrors(page);

    await page.goto("/backoffice/");
    await expectScreen(page, /ZERO 운영 백오피스/);
    await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
    await expect(page).toHaveTitle("대시보드 — ZERO 백오피스");
    await expectScreen(page, /./);

    for (const hash of [
      "#/cards",
      "#/armaments",
      "#/metrics",
      "#/daily",
      "#/world",
      "#/duels",
      "#/skirmish",
      "#/assets",
      "#/data",
      "#/없는",
    ]) {
      await page.goto(`/backoffice/${hash}`);
      await expectScreen(page, /./);
    }

    // 편집 화면
    await page.goto("/backoffice/#/cards");
    await page.getByLabel("이름·아이디·영역으로 찾기").fill("제우스");
    await page.getByRole("link", { name: "제우스" }).click();
    await expect(page).toHaveTitle("제우스 카드 편집 — ZERO 백오피스");
    await expectScreen(page, /제우스/);
    await page.goto("/backoffice/#/armaments");
    await page.locator("main a[href*='#/armaments/']").first().click();
    await expect(page).toHaveTitle(/편집 — ZERO 백오피스/);
    await expectScreen(page, /./);

    expect(blocked).toEqual([]);
    expect(errors).toEqual([]);
  });

  // 서비스 워커가 없는 상황(E2E 기본 설정)에서의 대비책을 봅니다.
  test("연결이 끊긴 뒤 아직 받지 않은 화면으로 가면 새로 고치지 않고 안내하고, 연결되면 그 화면을 엽니다", async ({
    page,
    context,
  }) => {
    // 첫 화면을 받은 뒤 연결이 끊긴 상황: 도움말 묶음은 아직 받지 못했습니다. (한가할 때 미리 받기 전에 끊김)
    const guideChunk = /\/assets\/guide-[^/]+\.js$/;
    await context.route(guideChunk, (route) => route.abort("internetdisconnected"));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Zero");

    // 브라우저를 오프라인으로 바꾸고, 주소만 바꿔(새로 고침 없이) 도움말로 갑니다.
    await context.setOffline(true);
    await page.evaluate(() => (window.location.hash = "#/guide"));

    // 새로 고치면 브라우저의 오류 화면만 남으므로, 게임 안에서 안내합니다.
    await expectScreen(page, "연결이 끊겨 이 화면을 받지 못했습니다");
    await expect(page).toHaveTitle("연결 끊김 — ZERO");
    await expect(page.getByRole("link", { name: "처음 화면으로" })).toBeVisible();

    // 연결되면 그 화면을 다시 받아 엽니다(사용자가 다시 누르지 않아도).
    await context.unroute(guideChunk);
    await context.setOffline(false);
    await expect(page.getByRole("heading", { level: 1, name: "도움말" })).toBeVisible();
  });
});
