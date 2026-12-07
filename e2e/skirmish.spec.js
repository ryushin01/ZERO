// 피규어 게임(스커미시): 가림막(비밀번호) → 고르기 → 판(키보드로 한 차례) → 결과, 2인 대전의 넘기기, 3D 막대 층, 오프라인.
import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { expectAccessible, goOffline } from "./helpers.js";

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

test("원정: 군단을 고쳐 판을 시작하고, 키보드로 유닛을 움직인 뒤 차례를 끝낸다 @mobile", async ({ page }) => {
  await enter(page);
  await expectAccessible(page);

  // 군단 짜기: 유닛을 하나 빼면 "직접 짠 군단"이 되고, 추천으로 되돌릴 수 있습니다.
  const seat = page.getByRole("group", { name: "내 군단" });
  await page.getByLabel("계열").selectOption({ label: "그리스 신화" });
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

  // 신앙이 모자라면 독려·신의 일격은 못 쓰는 버튼(aria-disabled)이고, 모이면 쓸 수 있습니다.
  const smite = page.getByRole("button", { name: /^신의 일격/ });
  await expect(page.getByRole("button", { name: /^독려/ })).toHaveAttribute("aria-disabled", "true");
  await expect(smite).toHaveAttribute("aria-disabled", "true");
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("zero:skirmish") ?? "null");
    localStorage.setItem("zero:skirmish", JSON.stringify({ ...state, faith: [3, 0] }));
  });
  await page.reload();
  await expect(smite).not.toHaveAttribute("aria-disabled", "true");
  await smite.click();
  await expect(page.locator(".sk-log li").first()).toHaveText(/신의 일격을 준비함/);
  await expect.poll(async () => (await saved(page)).faith).toEqual([0, 0]);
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

test("2인 대전: 차례마다 넘기기 화면을 거친다", async ({ page }) => {
  await enter(page);
  await page.getByLabel("놀이 방식").selectOption("versus");
  await expect(page.getByRole("group", { name: "플레이어 2의 군단" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "판 시작" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "플레이어 1의 차례" })).toBeVisible();
  await expect(page.getByRole("group", { name: /판$/ })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole("button", { name: "판 펼치기" }).click();
  await expect(page.getByRole("group", { name: /판$/ })).toBeVisible();
  await page.getByRole("button", { name: "차례 끝내기" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "플레이어 2의 차례" })).toBeVisible();
  await expect(page.getByRole("group", { name: /판$/ })).toHaveCount(0);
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

  test("동작 줄이기에서는 3D 판 없이 DOM 판만으로 둔다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await enter(page);
    await page.getByRole("button", { name: "판 시작" }).click();
    await expect(page.getByRole("group", { name: /판$/ })).toBeVisible();
    await expect(page.locator("canvas.skirmish-board")).toHaveCount(0);
  });
});
