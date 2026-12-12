// 운영 백오피스(/backoffice/) 공개 데모.
// 데모 입장 → 카드 수정 → 게임 데모에 반영을 바깥 요청을 모두 끊은 채(오프라인) 확인하고,
// 숨김·초기화, 오류 초점, 이름표 위치, 지표, 메뉴 모달, 화면별 제목·axe, 가져오기, CSP, 낮·밤 전환을 봅니다.
import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { expectAccessible, goOffline, productionHeaders } from "./helpers.js";

// 입장 화면에서 데모 관리자로 들어갑니다. hash를 주면 그 화면 주소로 들어갑니다(입장하면 그 화면이 열림).
async function enter(page, hash = "") {
  await page.goto(`/backoffice/${hash}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ZERO 운영 백오피스");
  await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
}

test.describe("운영 백오피스", () => {
  test("오프라인: 데모 입장 → 카드 수정 → 게임 데모에 반영", async ({ page, context }) => {
    // 바깥 요청을 모두 끊고 시작합니다. 끝에서 "끊긴 요청이 하나도 없었는지" 봅니다(백오피스는 서버가 없어야 함).
    const blocked = await goOffline(context);

    await page.goto("/backoffice/");
    // 입장 화면: 고유한 문서 제목, 데모 안내와 데이터 초기화 안내가 보이고 axe를 통과합니다.
    await expect(page).toHaveTitle("입장 — ZERO 백오피스");
    await expect(page.getByText("공개 데모입니다.")).toBeVisible();
    await expect(page.getByText("데이터 초기화:")).toBeVisible();
    await expectAccessible(page);

    // 입장하면 대시보드가 열리고 제목으로 초점이 갑니다.
    await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
    await expect(page).toHaveTitle("대시보드 — ZERO 백오피스");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(page.getByRole("heading", { name: "Cards" })).toBeVisible();
    await expectAccessible(page);

    // 카드 목록에서 제우스를 찾아 편집 화면으로 가서, 1번 효과 수치를 7로 고쳐 저장합니다.
    // getByLabel: 레이블 글로 입력칸을 찾습니다(레이블이 입력칸과 이어져 있어야 찾아짐 — 접근성 검사를 겸함).
    await page.goto("/backoffice/#/cards");
    await page.getByLabel("이름·아이디·영역으로 찾기").fill("제우스");
    await page.getByRole("link", { name: "제우스" }).click();
    await expect(page).toHaveTitle("제우스 카드 편집 — ZERO 백오피스");
    await page.getByLabel("1번 효과 수치").fill("7");
    await page.getByRole("button", { name: "저장" }).click();
    // 저장 결과는 role="status" 영역에 뜹니다(화면 낭독기가 읽어 줌).
    await expect(page.getByRole("status").filter({ hasText: "저장했습니다" })).toBeVisible();
    await expectAccessible(page);

    // 같은 출처의 게임을 새로 열면 고친 값으로 보입니다(브라우저 저장소 zero:balance를 게임이 읽음).
    await page.goto("/#/codex");
    await page.getByLabel("이름·영역으로 찾기").fill("제우스");
    await expect(page.getByRole("button", { name: /^제우스 .*힘 7 얻기/ })).toBeVisible();

    expect(blocked).toEqual([]);
  });

  // 카드의 "출시"를 끄면 게임 도감에서 빠지고, 데모 데이터를 초기화하면 돌아옵니다.
  test("숨긴 카드는 게임 도감에서 빠지고, 초기화하면 돌아옵니다", async ({ page }) => {
    await enter(page, "#/cards");
    await page.getByLabel("이름·아이디·영역으로 찾기").fill("아테나");
    await page.getByRole("button", { name: "아테나 출시" }).click();
    await expect(page.getByRole("button", { name: "아테나 출시" })).toHaveAttribute("aria-pressed", "false");

    await page.goto("/#/codex");
    await page.getByLabel("이름·영역으로 찾기").fill("아테나");
    await expect(page.getByRole("button", { name: /^아테나 / })).toHaveCount(0);

    // 초기화는 되돌릴 수 없으므로 확인 대화상자를 거칩니다.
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

  // 폼 오류의 접근성: 틀린 칸으로 초점이 가고, aria-invalid가 붙고, 오류 문구가 그 칸의 설명(aria-describedby)으로 이어집니다.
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

  // 버그를 고치며 넣은 검사: 어두운 이름표가 그림 아래 자료 목록을 가리던 문제(요소들의 화면상 위치를 재서 확인).
  test("편집 화면의 이름표는 그림 위에만 겹치고 아래 자료 목록을 가리지 않습니다 @mobile", async ({ page }) => {
    await enter(page);
    for (const hash of ["#/cards/odin", "#/armaments/mjolnir"]) {
      await page.goto(`/backoffice/${hash}`);
      await expect(page.locator(".editor__media .tag")).toBeVisible();
      // boundingBox(): 요소의 화면상 위치와 크기({ x, y, width, height })
      const box = (selector) => page.locator(selector).boundingBox();
      const tag = await box(".editor__media .tag");
      const art = await box(".editor__media .art");
      const facts = await box(".editor__facts");

      // 이름표의 아랫변이 그림 안쪽에 있고, 자료 목록의 윗변보다 위에 있어야 합니다.
      expect(tag.y + tag.height).toBeLessThanOrEqual(art.y + art.height);
      expect(tag.y + tag.height).toBeLessThanOrEqual(facts.y);
    }
  });

  // 지표 화면: 게임이 남긴 실제 기록(제시·선택·든 판·이긴 판)이 데모 값 옆에 보입니다.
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
    // 제우스 줄에서 선택률 25.0%(1/4)와 승률 50.0%(1/2) 칸을 찾습니다.
    const row = page.getByRole("row", { name: /제우스/ });
    await expect(row.getByRole("cell", { name: "25.0% (1/4)" })).toBeVisible();
    await expect(row.getByRole("cell", { name: "50.0% (1/2)" })).toBeVisible();
    await expect(page.getByText("이 브라우저에 실제 기록이 있는 카드")).toBeVisible();
    await expectAccessible(page);
  });

  // 모달의 접근성: 열리면 대화상자로 읽히고, Escape로 닫히며, 닫힌 뒤 연 단추로 초점이 돌아옵니다.
  test("피규어 게임 설정: 유신의 체력을 고쳐 저장하면 밸런스 패치에 유신 칸으로 남는다", async ({ page }) => {
    await page.goto("/backoffice/#/skirmish");
    await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
    const hp = page.getByLabel(/^유신.* 체력$/);
    await hp.fill("40");
    await page.getByRole("button", { name: "저장" }).click();
    await expect(page.getByText(/피규어 게임 수치를 저장했습니다/)).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("zero:balance") ?? "null")?.skirmish);
    expect(saved).toEqual({ ryushin: { hp: 40 } });
  });

  test("피규어 게임 설정: 신의 체력을 고쳐 저장하면 게임의 신 유닛 체력이 바뀌고, 틀린 값은 칸으로 초점이 갑니다", async ({
    page,
  }) => {
    await page.goto("/backoffice/#/skirmish");
    await page.getByRole("button", { name: "관리자로 둘러보기" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "피규어 게임 설정" })).toBeVisible();
    const hp = page.getByLabel("신 체력");
    await hp.fill("99");
    await page.getByRole("button", { name: "저장" }).click();
    await expect(hp).toBeFocused();
    await expect(hp).toHaveAttribute("aria-invalid", "true");
    await hp.fill("15");
    await page.getByRole("button", { name: "저장" }).click();
    await expect(page.getByText(/피규어 게임 수치를 저장했습니다/)).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("zero:balance") ?? "null")?.skirmish);
    expect(saved).toEqual({ god: { hp: 15 } });

    // 게임: 가림막을 연 채로 원정을 시작하면 지휘관(신)의 최대 체력이 15를 바탕으로 계산됩니다(희귀도 보정 +0~3).
    const hash = /PASS_HASH = "([0-9a-f]{64})"/.exec(readFileSync("src/pages/skirmish/lib/gate.js", "utf8"))?.[1];
    await page.evaluate((value) => localStorage.setItem("zero:skirmish-pass", JSON.stringify(value)), hash);
    await page.goto("/#/skirmish");
    await page.getByRole("button", { name: "판 시작" }).click();
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem("zero:skirmish") ?? "null"));
    const leader = state.units.find((unit) => unit.side === 0 && unit.leader);
    expect(leader.kind).toBe("god");
    expect(leader.maxHp).toBeGreaterThanOrEqual(15);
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

  // 교체 현황: 바꾸고 싶은 대상을 찾으면 art/custom에 넣을 파일 이름이 보이고, 육각 칸 모델 12종이 보입니다.
  test("교체 현황: 대상을 찾으면 넣을 파일 이름과 지금 그림이 보입니다", async ({ page }) => {
    await enter(page);
    await page.goto("/backoffice/#/assets");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Assets");
    await page.getByLabel("이름·아이디로 찾기").fill("제우스");
    const row = page.getByRole("row", { name: /^제우스 / });
    await expect(row).toContainText("art/custom/figure-zeus.png");
    await expect(row).toContainText(/기본 그림|교체 그림/);
    await expect(page.getByRole("region", { name: "육각 칸 모델 표" }).getByRole("row")).toHaveCount(13);
  });

  // 화면마다 문서 제목(<title>)이 다르고 axe를 통과합니다.
  test("화면마다 고유한 제목이 있고 axe 위반이 없습니다", async ({ page }) => {
    await enter(page);
    const titles = {
      "#/cards": "카드",
      "#/armaments": "무구",
      "#/metrics": "밸런스 지표",
      "#/daily": "오늘의 신화 일정",
      "#/world": "전장·괴물·보스",
      "#/duels": "2인 듀얼 현황",
      "#/skirmish": "피규어 게임 설정",
      "#/assets": "교체 현황",
      "#/data": "데이터",
    };
    for (const [hash, title] of Object.entries(titles)) {
      await page.goto(`/backoffice/${hash}`);
      await expect(page).toHaveTitle(`${title} — ZERO 백오피스`);
      await expectAccessible(page);
    }
  });

  // 가져오기: 게임에 없는 아이디가 든 파일은 하나도 반영하지 않고, role="alert"로 이유를 알리며 그리로 초점을 옮깁니다.
  test("가져올 파일이 틀리면 하나도 바꾸지 않고 이유를 알립니다", async ({ page }) => {
    await enter(page, "#/data");
    // setInputFiles: 파일 고르기 창을 띄우지 않고 파일을 넣습니다. 실제 파일 대신 메모리의 내용(buffer)을 줄 수 있습니다.
    await page.getByLabel("밸런스 JSON 파일").setInputFiles({
      name: "wrong.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ kind: "zero-balance", version: 1, cards: { "no-such-god": { cost: 1 } } })),
    });
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("게임에 없는 아이디");
    await expect(alert).toBeFocused();

    // 내보내기: 누르기 전에 "내려받기가 시작되기를 기다리는 약속"을 먼저 만들어 두고, 누른 뒤 파일 이름을 확인합니다.
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "JSON 내보내기" }).click();
    expect((await download).suggestedFilename()).toMatch(/^zero-balance-\d{4}-\d{2}-\d{2}\.json$/);
  });

  // 백오피스 문서에도 운영의 CSP를 붙인 채 편집 화면(그림)과 지표 화면(표)을 열어 막히는 것이 없는지 봅니다.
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

  // 낮·밤 전환: 스크롤이 Works 구역에 닿는 만큼 --night(0~1)가 오르고, 다 오르면 밤 색이 됩니다.
  test("Works 구역에 닿으면 라이트에서 다크로 바뀌고, 위로 올라가면 라이트로 돌아옵니다", async ({ page }) => {
    // 설정 기본값은 동작 줄이기라, 중간 색(보간)을 보려면 끕니다.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await enter(page);
    // 지금의 진행률(--night), 낮·밤 표시(data-tone), Works 구역으로 스크롤하기, 본문 바탕색을 읽는 도우미들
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

    // 구역이 화면 아래쪽에 닿는 만큼 진행률이 오릅니다(0과 1 사이의 중간값).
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

  // 동작 줄이기: 스크롤 위치를 조금씩 바꿔 가며 --night 값을 모아도 0과 1만 나옵니다(서서히 바뀌지 않음).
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

  // 휴대폰 크기에서도 입장과 메뉴가 됩니다.
  test("휴대폰에서도 입장하고 메뉴를 엽니다 @mobile", async ({ page }) => {
    await enter(page);
    await expect(page).toHaveTitle("대시보드 — ZERO 백오피스");
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    await expect(page.getByRole("dialog", { name: "백오피스 메뉴" })).toBeVisible();
    await expectAccessible(page);
  });
});
