// README 화면(docs/images/*.jpg: 게임과 운영 백오피스)과 공유 그림(public/og.jpg)을 다시 찍습니다. 판의 상태는 localStorage(zero:run)로 만들어 같은 장면을 찍습니다.
// 먼저 프로덕션 빌드를 띄워 두세요: pnpm build && pnpm preview
// 사용: BASE_URL=http://localhost:4173 pnpm screenshots
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:4173";
const OUT = "docs/images";
// 전장 3D(WebGL)를 찍으므로 GPU를 씁니다. macOS는 Metal, 그 밖에는 소프트웨어 렌더러(SwiftShader)로 그립니다.
const browser = await chromium.launch({
  args:
    process.platform === "darwin"
      ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
      : ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

async function open(path = "/", { viewport = { width: 1440, height: 900 }, scale = 1, intro = false } = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    isMobile: scale > 1,
    locale: "ko-KR",
  });
  // 입장 인트로는 따로 찍고, 나머지는 「다음부터 바로 시작」을 고른 방문자처럼 찍습니다.
  if (!intro) await context.addInitScript(() => localStorage.setItem("zero:intro", '"skip"'));
  const page = await context.newPage();
  await go(page, path);
  return { page, context };
}

async function go(page, path) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
}

async function shot(page, name, wait = 1500) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 82 });
  console.log("저장", name);
}

/** 판 상태를 고치고 다시 그립니다. */
async function patchRun(page, patch) {
  await page.evaluate((source) => {
    const run = JSON.parse(localStorage.getItem("zero:run"));
    const next = new Function("run", source)(run) ?? run;
    localStorage.setItem("zero:run", JSON.stringify(next));
  }, patch);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
}

/** 그리스 신화가 있는 셋이 나올 때까지 다시 고른 뒤, 그 신화로 시작합니다(무구 아이기스). */
async function startGreek(page) {
  await go(page, "/#/new");
  for (let i = 0; i < 30; i += 1) {
    if (await page.getByRole("button", { name: "그리스 신화로 시작" }).count()) break;
    await page.getByRole("button", { name: "다른 신화 셋 보기" }).click();
    await page.waitForTimeout(150);
  }
  await page.getByRole("button", { name: "그리스 신화로 시작" }).click();
  await page.getByRole("heading", { level: 1, name: /1장/ }).waitFor();
}

// 공유 그림(public/og.jpg, 1200×630): 지금 첫 화면을 그대로 찍습니다.
{
  const { page, context } = await open("/", { viewport: { width: 1200, height: 630 } });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: "public/og.jpg", type: "jpeg", quality: 85 });
  console.log("저장 og (public/og.jpg)");
  await context.close();
}

// 입장 인트로
{
  const { page, context } = await open("/", { intro: true });
  await shot(page, "intro", 2500);
  await context.close();
}

// 첫 화면과 새 판 화면
{
  const { page, context } = await open("/");
  await shot(page, "title", 2500);
  await go(page, "/#/new");
  await shot(page, "new");
  await context.close();
}

// 지도, 전투(드라우그), 정예 보상, 사건, 장착
{
  const { page, context } = await open("/");
  await startGreek(page);
  await shot(page, "map");

  // 첫 전투의 적을 드라우그로 둡니다.
  await page.locator("[data-action='enter']").first().click();
  await page.waitForTimeout(800);
  await patchRun(
    page,
    `run.combat.enemies = run.combat.enemies.slice(0, 1).map((e) => ({ ...e, id: "draugr" })); return run;`,
  );
  await shot(page, "battle");

  // 전장 3D: 2장 신역에서 무구를 휘둘러 빛줄기가 내리는 순간, 3장 아우터 유니버스에서 카드를 내 입자가 터지는 순간
  for (const [act, name, selector, field] of [
    [
      2,
      "stage-divine",
      "[data-action='arm']:not([aria-disabled='true'])",
      { id: "olympus", name: "올림포스", kind: "startDamageAll", value: 8, pantheons: ["greek"] },
    ],
    [
      3,
      "stage-outer",
      "[data-hand] button.card:not([aria-disabled='true'])",
      { id: "ginnungagap", name: "긴눙가가프", kind: "tide", value: 3, pantheons: ["norse"] },
    ],
  ]) {
    await patchRun(
      page,
      `run.act = ${act}; run.fields[${act}] = "${field.id}"; run.combat.field = ${JSON.stringify(field)}; run.combat.energy = 3; return run;`,
    );
    await page.locator("canvas.battle-stage[data-stage-state='running']").waitFor();
    await page.waitForTimeout(2500);
    await page.locator(selector).first().click();
    const target = page.locator("[data-action='target']").first();
    if (await target.count()) await target.click();
    await page.waitForTimeout(220);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 82 });
    console.log("저장", name);
  }

  // 정예 보상: 카드 셋, 무구 와스 홀과 케리케이온, 유물 암리타
  await patchRun(
    page,
    `run.phase = "reward"; run.combat = null;
     run.reward = { title: "정예를 물리쳤습니다", cards: run.deck.slice(0, 3).map((c) => c.id), relics: ["amrita"], relicPick: false,
       cardTaken: false, relicTaken: false, armaments: ["was", "kerykeion"], armamentTaken: false };
     return run;`,
  );
  await page.setViewportSize({ width: 1440, height: 1400 });
  await shot(page, "reward");
  await page.setViewportSize({ width: 1440, height: 900 });

  // 미미르의 샘
  await patchRun(page, `run.phase = "event"; run.event = "mimir"; run.reward = null; return run;`);
  await shot(page, "event");

  // 붉은 방(히든 사건)
  await patchRun(page, `run.phase = "event"; run.event = "crimson"; return run;`);
  await shot(page, "hidden-event");

  // 장착: 오딘에 슬레이프니르를 끼웁니다.
  await patchRun(
    page,
    `run.phase = "map"; run.event = null;
     run.deck.push({ uid: "shot-odin", id: "odin", up: false }, { uid: "shot-sleipnir", id: "sleipnir", up: false });
     return run;`,
  );
  await page.getByRole("button", { name: /장착하기/ }).click();
  await page.getByRole("button", { name: /^오딘 / }).click();
  await page.locator("[data-action='equip-partner']").filter({ hasText: "슬레이프니르" }).click();
  await page.locator("[data-action='equip-arm']").first().click();
  await shot(page, "gear");
  await context.close();
}

// 도감: 기사 찾기, 아더 왕 상세, 무구, 세력, 괴물, 유신
{
  const { page, context } = await open("/#/codex");
  await page.getByLabel("이름·영역으로 찾기").fill("기사");
  await page.evaluate(() => document.activeElement?.blur());
  await shot(page, "codex");
  await page.getByLabel("이름·영역으로 찾기").fill("아더");
  await page.getByRole("button", { name: /^아더/ }).first().click();
  await shot(page, "detail");
  await page.keyboard.press("Escape");
  await page.getByLabel("이름·영역으로 찾기").fill("유신");
  await page.getByRole("button", { name: /^유신 / }).click();
  await shot(page, "hidden-detail");
  await page.keyboard.press("Escape");
  await page.getByLabel("이름·영역으로 찾기").fill("");
  await page.getByRole("tab", { name: "무구", exact: true }).click();
  await shot(page, "arms");
  await page.getByRole("tab", { name: "세력", exact: true }).click();
  await shot(page, "factions");
  await page.getByRole("tab", { name: "괴물", exact: true }).click();
  await shot(page, "enemies");
  await context.close();
}

// 오늘의 신화와 판이 끝난 화면
{
  const { page, context } = await open("/#/new/daily");
  await shot(page, "daily");
  await page
    .getByRole("button", { name: /로 시작$/ })
    .first()
    .click();
  await page.getByRole("heading", { level: 1, name: /1장/ }).waitFor();
  await patchRun(page, `run.phase = "defeat"; run.stats = { ...run.stats, defeatedBy: "kappa" }; return run;`);
  await go(page, "/#/run");
  await page.reload({ waitUntil: "networkidle" });
  await shot(page, "end");
  await context.close();
}

// 2인 듀얼: 성기사 대 강령술사, 플레이어 1이 패를 본 화면
{
  const { page, context } = await open("/");
  await page.getByRole("link", { name: "2인 듀얼" }).click();
  await page.getByLabel("클래스").first().selectOption("paladin");
  await page.getByLabel("클래스").nth(1).selectOption("necromancer");
  await page.getByRole("button", { name: "듀얼 시작" }).click();
  await page.getByRole("button", { name: /패 보기/ }).click();
  await shot(page, "duel");
  await context.close();
}

// 모바일
{
  const { page, context } = await open("/", { viewport: { width: 390, height: 844 }, scale: 2 });
  await shot(page, "mobile-title", 2500);
  await startGreek(page);
  await page.locator("[data-action='enter']").first().click();
  await page.waitForTimeout(800);
  await patchRun(
    page,
    `run.combat.enemies = run.combat.enemies.slice(0, 1).map((e) => ({ ...e, id: "draugr" })); return run;`,
  );
  await shot(page, "mobile-battle");
  await context.close();
}

// 운영 백오피스: 대시보드의 Works 구역, 카드 목록, 카드 편집(오류가 난 상태), 메뉴, 휴대폰
{
  const enter = async (page, hash = "") => {
    await go(page, `/backoffice/${hash}`);
    const demo = page.getByRole("button", { name: "관리자로 둘러보기" });
    if (await demo.count()) await demo.click();
    await page.getByRole("heading", { level: 1 }).first().waitFor();
  };
  /** Works 구역이 화면 위쪽에 오도록 내립니다(이 구역에 닿으면 낮에서 밤으로 바뀜). */
  const toWorks = async (page) => {
    await page.getByRole("heading", { name: "Works" }).evaluate((el) => {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120 });
    });
  };

  const { page, context } = await open("/backoffice/");
  await enter(page);
  await toWorks(page);
  await shot(page, "backoffice-works", 2000);

  await enter(page, "#/cards");
  await shot(page, "backoffice-cards");

  // 카드 편집: 오딘의 1번 효과 수치를 틀리게 적어 오류 문구가 이어진 모습
  await page.getByLabel("이름·아이디·영역으로 찾기").fill("오딘");
  await page.getByRole("link", { name: "오딘", exact: true }).click();
  await page.getByLabel("1번 효과 수치").fill("많이");
  await page.getByRole("button", { name: "저장" }).click();
  // 오류 칸으로 초점이 가며 내려간 화면을, 오류 문구가 보이는 만큼만 다시 올립니다.
  await page.getByLabel("1번 효과 수치").evaluate((el) => {
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 560) });
  });
  await shot(page, "backoffice-editor");

  await enter(page, "#/dashboard");
  await page.getByRole("button", { name: "메뉴 열기" }).click();
  await page.getByRole("dialog", { name: "백오피스 메뉴" }).waitFor();
  await shot(page, "backoffice-nav", 2000);
  await context.close();

  const mobile = await open("/backoffice/", { viewport: { width: 390, height: 844 }, scale: 2 });
  await enter(mobile.page);
  await toWorks(mobile.page);
  await shot(mobile.page, "backoffice-mobile", 2000);
  await mobile.context.close();
}

await browser.close();
