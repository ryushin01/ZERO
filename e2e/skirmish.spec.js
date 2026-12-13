// 피규어 게임(스커미시): 가림막(비밀번호) → 고르기 → 판(키보드로 한 차례) → 결과, 2인 대전의 넘기기, 3D 막대 층, 오프라인.
import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { expectAccessible, goOffline, productionHeaders } from "./helpers.js";

// 코드에 적힌 해시를 그대로 읽어 "이미 문을 연 브라우저"를 만듭니다. (비밀번호 자체는 저장소 어디에도 없음)
const PASS_HASH = /PASS_HASH = "([0-9a-f]{64})"/.exec(readFileSync("src/pages/skirmish/lib/gate.js", "utf8"))?.[1];

// WebGL을 소프트웨어로 그리게 합니다(3D 판 검사용). 실행 옵션은 파일 맨 위에서만 정할 수 있습니다.
test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } });

/** 가림막을 연 채로 피규어 게임 화면에 들어갑니다. */
async function enter(page) {
  await page.addInitScript((hash) => localStorage.setItem("zero:skirmish-pass", JSON.stringify(hash)), PASS_HASH);
  await page.goto("/#/skirmish");
  await expect(page.getByRole("heading", { level: 1, name: "피규어 게임" })).toBeVisible();
}

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("zero:skirmish") ?? "null"));

test("처음 화면에서 들어가면 비밀번호를 묻고, 틀리면 이유를 칸에 이어 알린다 @mobile", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "피규어 게임" }).click();
  const input = page.getByLabel("비밀번호");
  await expect(input).toBeVisible();
  await expectAccessible(page);
  // 고르기 화면은 아직 보이지 않습니다.
  await expect(page.getByRole("button", { name: "판 시작" })).toHaveCount(0);

  await input.fill("아무 글자");
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toBeFocused();
  // 오류 글이 칸의 설명(aria-describedby)으로 이어져 있습니다.
  await expect(input).toHaveAccessibleDescription(/맞지 않습니다/);
  await expectAccessible(page);
});

test("유신으로 혼자 싸우기를 고르면 신위를 모두 쓰고, 판에는 소환수 불사조의 군주와 함께 선다", async ({ page }) => {
  await enter(page);
  const seat = page.getByRole("group", { name: "내 군단" });
  await seat.getByRole("button", { name: "유신으로 혼자 싸우기" }).click();
  // 유신 한 명만 남고 신위 한도를 모두 씁니다.
  await expect(seat.getByRole("listitem")).toHaveCount(1);
  await expect(seat.getByText(/신위 24\/24/)).toBeVisible();
  await expect(page.getByRole("button", { name: "판 시작" })).toBeEnabled();

  await page.getByRole("button", { name: "판 시작" }).click();
  const board = page.getByRole("group", { name: /판$/ });
  await expect(board).toBeVisible();
  // 내 편 유닛은 유신과 불사조의 군주 둘입니다.
  await expect(board.getByRole("button", { name: /유신/ })).not.toHaveCount(0);
  await expect(board.getByRole("button", { name: /불사조의 군주/ })).not.toHaveCount(0);
  await expectAccessible(page);
});

test("무구 더하기: 유닛에게 무구를 더하고 떼면 신위가 늘고 줄며, 초점이 고르기에 남는다 @mobile", async ({ page }) => {
  await enter(page);
  const seat = page.getByRole("group", { name: "내 군단" });
  await page.getByLabel("신화").selectOption({ label: "그리스 신화" });
  const points = async () =>
    Number(/신위 (\d+)\//.exec((await seat.getByText(/· 신위 \d+\/\d+$/).textContent()) ?? "")?.[1]);
  const before = await points();

  // 첫 유닛(지휘관)의 무구 더하기 고르기에서 궁니르를 고르면, 떼기 버튼이 생기고 신위가 무구만큼 늡니다.
  const add = seat.getByLabel(/: 무구 더하기 \d\/5$/).first();
  await add.selectOption("gungnir");
  const drop = seat.getByRole("button", { name: /: 궁니르 떼기$/ });
  await expect(drop).toBeVisible();
  expect(await points()).toBeGreaterThan(before);
  await expect(seat.getByText(/^직접 짠 군단/)).toBeVisible();
  await expectAccessible(page);

  // 떼면 버튼이 사라지고 초점은 같은 유닛의 무구 더하기로 옮겨 갑니다.
  await drop.click();
  await expect(drop).toHaveCount(0);
  expect(await points()).toBe(before);
  await expect(seat.getByLabel(/: 무구 더하기 \d\/5$/).first()).toBeFocused();
});

test("원정: 군단을 고쳐 판을 시작하고, 키보드로 유닛을 움직인 뒤 차례를 끝낸다 @mobile", async ({ page }) => {
  await enter(page);
  await expectAccessible(page);

  // 군단 짜기: 유닛을 하나 빼면 "직접 짠 군단"이 되고, 추천으로 되돌릴 수 있습니다.
  const seat = page.getByRole("group", { name: "내 군단" });
  await page.getByLabel("신화").selectOption({ label: "그리스 신화" });
  const before = await seat.getByRole("listitem").count();
  await seat
    .getByRole("button", { name: /: 빼기$/ })
    .last()
    .click();
  await expect(seat.getByRole("listitem")).toHaveCount(before - 1);
  await expect(seat.getByText(/^직접 짠 군단/)).toBeVisible();
  await seat.getByRole("button", { name: "추천 군단으로 되돌리기" }).click();
  await expect(seat.getByRole("listitem")).toHaveCount(before);

  await page.getByRole("button", { name: "판 시작" }).click();
  const board = page.getByRole("group", { name: /판$/ });
  await expect(board).toBeVisible();
  await expectAccessible(page);

  // 판에는 Tab으로 한 번만 들어옵니다(지금 칸만 tabindex 0). 화살표로 칸을 옮깁니다.
  await expect(board.locator("button[tabindex='0']")).toHaveCount(1);
  const start = board.locator("button[tabindex='0']");
  await start.focus();
  await page.keyboard.press("ArrowRight");
  await expect(board.locator("button:focus")).toHaveAttribute("tabindex", "0");
  await page.keyboard.press("ArrowLeft");

  // Enter로 내 유닛을 고르면 갈 수 있는 칸이 표시되고, 그 칸에서 Enter를 누르면 움직입니다.
  await page.keyboard.press("Enter");
  const reach = board.getByRole("button", { name: /이동 가능$/ });
  await expect(reach.first()).toBeVisible();
  await expectAccessible(page);
  const commands = (await saved(page)).commands;
  await reach.first().focus();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await saved(page)).commands).toBe(commands - 1);
  await expect(page.locator(".sk-log li").first()).toHaveText(/로 이동$/);

  // Esc로 고르기를 풉니다.
  await page
    .getByRole("button", { name: /체력 \d+\/\d+ · [A-M]\d/, pressed: false })
    .first()
    .click();
  await expect(page.getByRole("button", { pressed: true })).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { pressed: true })).toHaveCount(0);

  // 신앙이 모자라면 독려·권능은 못 쓰는 버튼(aria-disabled)이고, 모이면 쓸 수 있습니다.
  await expect(page.getByRole("button", { name: /^독려/ })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: /^권능/ })).toHaveAttribute("aria-disabled", "true");
  // 지휘관의 계열을 지혜(智)로 바꾸고 신앙 3을 주면 권능 「묘책」으로 명령 둘을 더 받습니다.
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("zero:skirmish") ?? "null");
    const units = state.units.map((unit) => (unit.side === 0 && unit.leader ? { ...unit, aspect: "wisdom" } : unit));
    localStorage.setItem("zero:skirmish", JSON.stringify({ ...state, units, faith: [3, 0] }));
  });
  await page.reload();
  const left = (await saved(page)).commands;
  await page.getByRole("button", { name: /^권능 「묘책」/ }).click();
  await expect(page.locator(".sk-log li").first()).toHaveText(/권능 「묘책」: 명령 \+2/);
  await expect.poll(async () => await saved(page)).toMatchObject({ faith: [0, 0], commands: left + 2 });
  await expectAccessible(page);

  // 차례를 끝내면 괴물이 움직이고 다음 라운드가 됩니다.
  await page.getByRole("button", { name: "차례 끝내기" }).click();
  await expect.poll(async () => (await saved(page)).round).toBe(2);

  // 새로 고쳐도 판이 이어집니다.
  await page.reload();
  await expect(page.getByRole("group", { name: /판$/ })).toBeVisible();

  // 저장된 판을 "끝남"으로 고쳐 결과 화면을 봅니다.
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("zero:skirmish") ?? "null");
    localStorage.setItem("zero:skirmish", JSON.stringify({ ...state, phase: "over", winner: 0 }));
  });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "원정 성공" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "군단 다시 고르기" }).click();
  await expect(page.getByRole("button", { name: "판 시작" })).toBeVisible();
});

test("원정: 이동을 되돌리고, 적 옆에서 공격 미리보기를 본다 @mobile", async ({ page }) => {
  await enter(page);
  await page.getByRole("button", { name: "판 시작" }).click();
  const board = page.getByRole("group", { name: /판$/ });
  await board.locator("button[tabindex='0']").focus();
  await page.keyboard.press("Enter");
  const reach = board.getByRole("button", { name: /이동 가능$/ });
  const commands = (await saved(page)).commands;
  await reach.first().focus();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await saved(page)).commands).toBe(commands - 1);

  // 이동 되돌리기: 쓴 명령을 돌려받고 초점은 되돌린 유닛의 칸으로 갑니다. 다시 움직일 수 있습니다.
  await page.getByRole("button", { name: "이동 되돌리기" }).click();
  await expect.poll(async () => (await saved(page)).commands).toBe(commands);
  await expect(page.getByRole("button", { name: "이동 되돌리기" })).toHaveCount(0);
  await expect(board.locator("button:focus")).toHaveAccessibleName(/고름$/);
  await reach.first().focus();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await saved(page)).commands).toBe(commands - 1);

  // 공격 미리보기: 적 바로 옆에 서면 공격 버튼과 그 적의 칸이 굴릴 주사위·기대 피해·쓰러뜨릴 확률을 알려 줍니다.
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("zero:skirmish") ?? "null");
    const mine = state.units.find((unit) => unit.side === 0 && unit.hp > 0 && !unit.moved);
    const foe = state.units.find((unit) => unit.side === 1 && unit.hp > 0);
    // 비어 있는 칸 둘(괴물 옆)을 찾아 내 유닛을 붙여 세웁니다.
    mine.pos = { c: foe.pos.c - 1 >= 0 ? foe.pos.c - 1 : foe.pos.c + 1, r: foe.pos.r };
    for (const unit of state.units)
      if (unit !== mine && unit !== foe && unit.pos.c === mine.pos.c && unit.pos.r === mine.pos.r)
        unit.pos = { c: 0, r: 0 };
    localStorage.setItem("zero:skirmish", JSON.stringify({ ...state, undo: undefined }));
    localStorage.setItem("e2e:mine", mine.uid);
  });
  await page.reload();
  const mineUid = await page.evaluate(() => localStorage.getItem("e2e:mine"));
  await page.locator(`[data-action="sk-select"][data-uid="${mineUid}"]`).click();
  const strike = page.getByRole("button", { name: /^공격: .*기대 피해 \d\.\d · 쓰러뜨릴 확률 \d+%/ }).first();
  await expect(strike).toBeVisible();
  await expect(
    board.getByRole("button", { name: /공격 가능 · 공격 주사위 \d+ · 방어 주사위 \d+/ }).first(),
  ).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
});

test("2인 대전: 유닛 하나씩 번갈아 움직이고, 대상을 고르는 권능을 쓴다", async ({ page }) => {
  await enter(page);
  await page.getByLabel("놀이 방식").selectOption("versus");
  await expect(page.getByRole("group", { name: "플레이어 2의 군단" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "판 시작" }).click();

  // 시작할 때 한 번만 알림 화면을 거칩니다.
  await expect(page.getByRole("heading", { level: 1, name: "플레이어 1의 차례" })).toBeVisible();
  await expect(page.getByRole("group", { name: /판$/ })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole("button", { name: "판 펼치기" }).click();
  const board = page.getByRole("group", { name: /판$/ });
  await expect(board).toBeVisible();

  // 유닛 하나를 움직이면 다른 유닛은 고를 수 없고(이유를 읽어 줌), 넘기면 바로 상대 차례가 됩니다.
  const mine = page.getByRole("button", { name: /체력 \d+\/\d+ · [A-M]\d/ });
  await mine.first().click();
  await board
    .getByRole("button", { name: /이동 가능$/ })
    .first()
    .click();
  await mine.nth(1).click();
  await expect(page.getByRole("status").filter({ hasText: "한 번에 한 유닛만 움직입니다" })).toHaveCount(1);
  await page.getByRole("button", { name: "차례 넘기기" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "플레이어 2의 차례" })).toBeVisible();
  await expect(board).toBeVisible();
  expect(await saved(page)).toMatchObject({ phase: "play", active: 1, round: 1 });

  // 대상을 고르는 권능(천벌): 플레이어 2의 지휘관을 하늘(天)로 바꾸고, 3칸 안에 적을 세운 뒤 씁니다.
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("zero:skirmish") ?? "null");
    const leader = state.units.find((unit) => unit.side === 1 && unit.leader);
    const foe = state.units.find((unit) => unit.side === 0 && !unit.leader);
    const units = state.units.map((unit) =>
      unit === leader
        ? { ...unit, aspect: "sky" }
        : unit === foe
          ? { ...unit, hp: 9, maxHp: 9, pos: { c: leader.pos.c - 2, r: leader.pos.r } }
          : unit,
    );
    localStorage.setItem("zero:skirmish", JSON.stringify({ ...state, units, faith: [0, 3] }));
  });
  await page.reload();
  const power = page.getByRole("button", { name: /^권능 「천벌」/ });
  await power.click();
  await expect(power).toHaveAttribute("aria-pressed", "true");
  const targets = page.getByRole("group", { name: "권능의 대상" });
  await expect(targets.getByRole("button")).not.toHaveCount(0);
  await expectAccessible(page);
  // Esc로 거두고, 다시 눌러 대상을 고릅니다.
  await page.keyboard.press("Escape");
  await expect(targets).toHaveCount(0);
  await power.click();
  await targets.getByRole("button").first().click();
  await expect(page.locator(".sk-log li").first()).toHaveText(/권능 「천벌」: .*피해 2/);
  expect((await saved(page)).faith).toEqual([0, 0]);
});

test("봇 상대 대전: 넘기기 화면 없이 시작하고, 넘기면 봇이 두고 내 차례로 돌아온다", async ({ page }) => {
  await enter(page);
  await page.getByLabel("놀이 방식").selectOption("versus");
  await page.getByLabel("상대").selectOption("bot");
  await expect(page.getByRole("group", { name: "봇의 군단" })).toBeVisible();
  await page.getByRole("button", { name: "판 시작" }).click();
  // 넘기기 화면 없이 바로 판이 펼쳐집니다.
  await expect(page.getByRole("group", { name: /판$/ })).toBeVisible();
  await page.getByRole("button", { name: "차례 넘기기" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "플레이어 1의 차례" })).toBeVisible();
  const state = await saved(page);
  expect(state).toMatchObject({ bot: true, active: 0 });
  // 봇이 움직인 기록이 남습니다(봇의 유닛 이름이 기록에 나옴).
  await expect(page.getByRole("heading", { name: /^봇 · 신전/ })).toBeVisible();
  await expectAccessible(page);
});

test("군단 드래프트: 번갈아 뽑아 군단을 짜고 그 군단으로 판을 시작한다 @mobile", async ({ page }) => {
  await enter(page);
  await page.getByLabel("놀이 방식").selectOption("versus");
  await page.getByRole("button", { name: "드래프트로 군단 뽑기" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "플레이어 1이 뽑을 차례" })).toBeVisible();
  await expectAccessible(page);

  const pool = page.getByRole("list", { name: "남은 후보" });
  await expect(pool.getByRole("button")).toHaveCount(17);
  // 한 명도 뽑지 않고는 그만둘 수 없습니다.
  await expect(page.getByRole("button", { name: "그만 뽑기" })).toHaveAttribute("aria-disabled", "true");
  // 1 → 2 → 2 → 1 순서로 뽑습니다.
  await pool.locator("button:not([aria-disabled='true'])").first().click();
  await expect(page.getByRole("heading", { level: 1, name: "플레이어 2가 뽑을 차례" })).toBeVisible();
  await pool.locator("button:not([aria-disabled='true'])").first().click();
  await pool.locator("button:not([aria-disabled='true'])").first().click();
  await expect(page.getByRole("heading", { level: 1, name: "플레이어 1이 뽑을 차례" })).toBeVisible();
  await expect(pool.getByRole("button")).toHaveCount(14);
  // 먼저 뽑은 인물이 지휘관입니다.
  await expect(
    page.getByRole("region", { name: "플레이어 1이 뽑은 인물" }).getByRole("listitem").first(),
  ).toContainText("지휘관");

  // 두 사람 모두 그만 뽑으면 끝나고, 그 군단으로 판을 시작합니다.
  await pool.locator("button:not([aria-disabled='true'])").first().click();
  await page.getByRole("button", { name: "그만 뽑기" }).click();
  await page.getByRole("button", { name: "그만 뽑기" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "드래프트 끝" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "이 군단으로 판 시작" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "플레이어 1의 차례" })).toBeVisible();
  const state = await saved(page);
  expect(state.mode).toBe("versus");
  expect(state.units.filter((unit) => unit.side === 0)).toHaveLength(2);
  expect(state.units.filter((unit) => unit.side === 1)).toHaveLength(2);
});

test("원정 시나리오와 전장을 골라 시작하면 목표가 위에 보인다", async ({ page }) => {
  await enter(page);
  await page.getByLabel("시나리오").selectOption("recover");
  await page.getByLabel("전장").selectOption("glacier");
  await page.getByRole("button", { name: "판 시작" }).click();
  await expect(page.getByText(/괴물이 쥔 신전 가운데 넷을 되찾으면 승리/)).toBeVisible();
  await expect(page.getByRole("group", { name: "빙하 판" })).toBeVisible();
  // 새 지형도 칸 이름으로 읽힙니다.
  await expect(page.getByRole("button", { name: /· 얽힘/ }).first()).toBeVisible();
  expect((await saved(page)).scenario).toBe("recover");
  await expectAccessible(page);
});

test("인터넷 없이 원정 한 판을 끝까지 둔다", async ({ page, context }) => {
  const blocked = await goOffline(context);
  /** @type {string[]} */
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await enter(page);
  await page.getByRole("button", { name: "판 시작" }).click();
  // 차례만 끝내도 8라운드가 지나면 판이 끝납니다(그 전에 지휘관이 쓰러질 수도 있음).
  for (let i = 0; i < 10 && (await saved(page)).phase !== "over"; i += 1)
    await page.getByRole("button", { name: "차례 끝내기" }).click();
  expect((await saved(page)).phase).toBe("over");
  await expect(page.getByRole("heading", { level: 1, name: /^원정 (성공|실패)$/ })).toBeVisible();
  expect(blocked).toEqual([]);
  expect(errors).toEqual([]);
});

test("명령 카드 덱: 켜고 시작하면 손이 보이고, 버리면 신앙을 얻고, 무구를 든 유닛은 휘두르기 버튼이 있다", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("checkbox", { name: "명령 카드 덱 쓰기" }).check();
  await page.getByRole("button", { name: "판 시작" }).click();
  const hand = page.getByRole("region", { name: /^명령 카드 5장/ });
  await expect(hand.getByRole("listitem")).toHaveCount(5);
  await expectAccessible(page);

  const bar = page.locator(".sk-bar .label");
  const faith = Number(/신앙 (\d)/.exec((await bar.textContent()) ?? "")?.[1]);
  await hand
    .getByRole("button", { name: /카드 버리기 · 신앙 \+1$/ })
    .first()
    .click();
  await expect(page.getByRole("region", { name: /^명령 카드 4장/ })).toBeVisible();
  await expect(bar).toContainText(`신앙 ${faith + 1}`);
  expect((await saved(page)).cards[0].hand).toHaveLength(4);

  // 추천 군단은 주인 무구를 끼우므로, 무구를 든 유닛을 고르면 휘두르기 버튼이 보입니다.
  const roster = page.locator(".sk-roster").first();
  const units = roster.getByRole("button");
  let found = false;
  for (let i = 0; i < (await units.count()) && !found; i += 1) {
    await units.nth(i).click();
    found = (await page.getByRole("button", { name: /^무구 휘두르기:/ }).count()) > 0;
  }
  expect(found).toBe(true);
});

test.describe("3D 판(색 막대)", () => {
  // 기본 설정은 동작 줄이기라 3D를 쓰지 않으므로, 이 묶음에서만 끕니다.
  test.use({ reducedMotion: "no-preference" });

  test("판에 들어가면 3D 판이 뜨고, 칸을 누르면 같은 칸의 버튼을 누른 것이 된다", async ({ page }) => {
    await enter(page);
    // 고르기 화면에서는 3D 묶음을 받지 않습니다.
    await expect(page.locator("canvas.skirmish-board")).toHaveCount(0);
    await page.getByRole("button", { name: "판 시작" }).click();
    const canvas = page.locator("canvas.skirmish-board");
    await expect(canvas).toHaveAttribute("data-board-state", "running");
    // 장식 층이라 보조 기술에는 숨깁니다. 같은 일은 아래 DOM 판으로 됩니다.
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expectAccessible(page);

    // 3D 판의 한가운데를 누르면 DOM 판의 가운데 칸이 지금 칸이 됩니다(11×9 판의 가운데는 F5).
    const box = /** @type {{ x: number, y: number, width: number, height: number }} */ (await canvas.boundingBox());
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator(".sk-hex[tabindex='0']")).toHaveAccessibleName(/^F5 · /);

    // 판을 떠나면 3D 판을 숨깁니다.
    await page.goto("/#/");
    await expect(canvas).toHaveAttribute("data-board-state", "off");
  });

  // glb 안의 텍스처를 blob: 주소로 풀면 운영 CSP(img-src 'self' data:)에 막혀 3D 판이 검게 됐습니다(2026-12-13 운영에서 발견).
  test("운영과 같은 CSP에서 육각 칸 모델(텍스처 포함)을 받아도 위반이 없다", async ({ page }) => {
    const headers = productionHeaders("/");
    await page.route(
      (url) => url.pathname === "/" || url.pathname === "/index.html",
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
    await enter(page);
    const tile = page.waitForResponse((response) => response.url().includes("/tiles/"));
    await page.getByRole("button", { name: "판 시작" }).click();
    await expect(page.locator("canvas.skirmish-board")).toHaveAttribute("data-board-state", "running");
    expect((await tile).status()).toBe(200);
    // 칸 모델의 텍스처를 풀 시간을 줍니다.
    await page.waitForTimeout(2000);
    expect(await page.evaluate(() => /** @type {any} */ (window).__cspViolations)).toEqual([]);
  });

  test("동작 줄이기에서는 3D 판 없이 DOM 판만으로 둔다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await enter(page);
    await page.getByRole("button", { name: "판 시작" }).click();
    await expect(page.getByRole("group", { name: /판$/ })).toBeVisible();
    await expect(page.locator("canvas.skirmish-board")).toHaveCount(0);
  });
});
