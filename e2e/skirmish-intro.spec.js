// 피규어 게임의 블랙홀 인트로: 건너뛰기, 다시 보지 않기, 글쇠만으로 끝까지 가서 게임 열기, 이어 하기에서는 나오지 않음.
import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { expectAccessible, goOffline, productionHeaders } from "./helpers.js";

const PASS_HASH = /PASS_HASH = "([0-9a-f]{64})"/.exec(readFileSync("src/pages/skirmish/lib/gate.js", "utf8"))?.[1];

// 이 파일에서만 인트로를 봅니다(공통 설정의 "건너뛰기"를 비움). 그래픽 장치가 없는 곳에서는 프로세서로 그립니다.
test.use({
  storageState: { cookies: [], origins: [] },
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
});

// 그래픽 장치가 없으면 장면을 그리는 동안 화면 응답이 느려, 기다리는 시간을 넉넉히 둡니다.
const SLOW = { timeout: 30_000 };
test.beforeEach(() => test.setTimeout(120_000));

/** 문을 연 브라우저로 피규어 게임에 들어가 인트로를 만납니다. */
async function enter(page) {
  await page.addInitScript((hash) => localStorage.setItem("zero:skirmish-pass", JSON.stringify(hash)), PASS_HASH);
  await page.goto("/#/skirmish");
  const intro = page.getByRole("region", { name: "피규어 게임 인트로" });
  await expect(intro).toBeVisible();
  return intro;
}
const title = (page) => page.getByRole("heading", { level: 1, name: "피규어 게임" });

test("들어가면 인트로가 먼저 나오고, 건너뛰면 게임 제목으로 초점이 간다 @mobile", async ({ page }) => {
  const intro = await enter(page);
  await expect(intro.getByRole("button", { name: "들어가기" })).toBeVisible();
  // 뒤의 게임은 인트로가 닫힐 때까지 누를 수 없습니다.
  await expect(page.locator("main")).toHaveAttribute("inert", "");
  await expectAccessible(page);

  await intro.getByRole("button", { name: /^건너뛰기/ }).click();
  await expect(intro).toHaveCount(0, SLOW);
  await expect(title(page)).toBeFocused();
  await expect(page.getByRole("button", { name: "판 시작" })).toBeVisible();
});

test("「다음부터 바로 시작」을 고르고 Escape로 닫으면 다음에는 나오지 않는다", async ({ page }) => {
  const intro = await enter(page);
  await intro.getByRole("checkbox", { name: "다음부터 바로 시작" }).check();
  await page.keyboard.press("Escape");
  await expect(intro).toHaveCount(0, SLOW);

  await page.goto("/#/");
  await page.goto("/#/skirmish");
  await expect(title(page)).toBeVisible();
  await expect(intro).toHaveCount(0, SLOW);
});

test("동작 줄이기에서 글쇠만으로 여섯 세계를 지나 게임을 연다 (운영 응답 헤더, 바깥 요청 0건)", async ({
  page,
  context,
}) => {
  // 그래픽 장치가 없는 CI에서는 입자를 만들고 그리는 데 시간이 걸립니다.
  test.setTimeout(240_000);
  const blocked = await goOffline(context);
  await productionHeaders(page);
  const intro = await enter(page);
  await page.keyboard.press("Enter");
  const name = intro.getByRole("heading", { level: 2 });
  await expect(intro).toHaveClass(/\bon\b/, { timeout: 90_000 });
  for (const world of ["카오스", "세계수", "심해", "전쟁터 평원", "달의 궁전", "외우주", "영(零)"]) {
    await expect(async () => {
      if ((await name.textContent()) !== world) await page.keyboard.press("ArrowDown");
      await expect(name).toHaveText(world, { timeout: 2500 });
    }).toPass({ timeout: 40_000 });
  }
  // 끝의 원에서 한 번 더 가면 게임이 열리고, 마지막으로 머문 세계의 판이 골라져 있습니다.
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(intro).toHaveCount(0, { timeout: 4000 });
  }).toPass({ timeout: 60_000 });
  await expect(title(page)).toBeFocused();
  await expect(page.getByLabel("전장", { exact: true })).toHaveValue("outer");
  expect(blocked).toEqual([]);
});

test("두던 판이 있으면 인트로 없이 이어 한다", async ({ page }) => {
  const intro = await enter(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "판 시작" }).click();
  await expect(page.getByRole("group", { name: /판$/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("group", { name: /판$/ })).toBeVisible();
  await expect(intro).toHaveCount(0, SLOW);
});
