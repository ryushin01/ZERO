// 실행 성능: 상호작용 지연(INP)과 전장 3D의 프레임.
// INP(Interaction to Next Paint): 누른 뒤 화면이 다시 그려질 때까지의 시간. web-vitals 기준 「좋음」은 200ms 이하입니다.
// 프레임은 소프트웨어 렌더러(SwiftShader)에서도 중앙값 20fps(50ms) 이상을 봅니다.
// Lighthouse는 첫 화면 불러오기만 재므로, 화면을 쓰는 동안의 성능은 여기서 봅니다.
import { expect, test } from "@playwright/test";

import { startRun } from "./helpers.js";

// 3D(WebGL)를 GPU 없는 CI에서도 그리도록 소프트웨어 렌더러를 켭니다.
test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } });
// 이 파일의 테스트는 차례로 돌립니다. 동시에 돌리면 서로 CPU를 나눠 써서 시간이 흔들립니다.
test.describe.configure({ mode: "default" });

// 상호작용(event timing)의 처리 시간을 모으기 시작합니다.
// PerformanceObserver: 브라우저가 잰 성능 기록을 받아 보는 창구. interactionId가 있는 것만(실제 누르기·입력) 셉니다.
async function watchInteractions(page) {
  await page.evaluate(() => {
    /** @type {any} */ (window).__interactions = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (/** @type {any} */ (entry).interactionId) /** @type {any} */ (window).__interactions.push(entry.duration);
      }
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
  });
}

// 지금까지 가장 긴 상호작용(ms). 16ms보다 짧은 상호작용은 기록되지 않아 0이 될 수 있습니다.
// annotations: 테스트 리포트에 잰 값들을 남겨, 실패했을 때 어느 것이 느렸는지 볼 수 있게 합니다.
async function worstInteraction(page) {
  const all = await page.evaluate(() => /** @type {number[]} */ (/** @type {any} */ (window).__interactions));
  test.info().annotations.push({ type: "interactions", description: all.map((d) => Math.round(d)).join(", ") });
  return Math.max(0, ...all);
}

// 카드 한 장을 내고(대상이 있으면 고름) 턴을 넘깁니다.
async function playTurn(page) {
  const card = page.locator("[data-hand] button.card:not([aria-disabled='true'])").first();
  if (await card.count()) {
    await card.click();
    const target = page.locator("[data-action='target']").first();
    if (await target.count()) await target.click();
  }
  await page.getByRole("button", { name: "턴 끝내기" }).click();
}

// 전투에서 세 턴 동안 카드를 내고 턴을 넘겨 봅니다.
test("전투(2D)에서 카드를 내고 턴을 넘기는 상호작용이 200ms 안에 그려집니다", async ({ page }) => {
  await startRun(page, { hidden: false });
  await page.locator("[data-action='enter']").first().click();
  await expect(page.getByRole("button", { name: "턴 끝내기" })).toBeVisible();
  await watchInteractions(page);
  for (let turn = 0; turn < 3; turn += 1) {
    if (!(await page.getByRole("button", { name: "턴 끝내기" }).count())) break;
    await playTurn(page);
  }
  expect(await worstInteraction(page)).toBeLessThanOrEqual(200);
});

// 도감: 한 글자씩 치며 찾기(pressSequentially: 실제 타자처럼 키를 하나씩 누름), 지우기, 거르기 켜고 끄기
test("도감에서 찾고 거르는 상호작용이 200ms 안에 그려집니다(카드 475장)", async ({ page }) => {
  await page.goto("/#/codex");
  await expect(page.getByRole("heading", { level: 1, name: "도감" })).toBeVisible();
  await watchInteractions(page);
  await page.getByLabel("이름·영역으로 찾기").pressSequentially("제우", { delay: 50 });
  await expect(page.getByRole("button", { name: /^제우스 / })).toBeVisible();
  await page.getByLabel("이름·영역으로 찾기").fill("");
  await page.getByRole("button", { name: "복원한 신만" }).click();
  await page.getByRole("button", { name: "복원한 신만" }).click();
  expect(await worstInteraction(page)).toBeLessThanOrEqual(200);
});

// 3D 검사는 움직임을 켜고(기본 설정은 동작 줄이기라 3D가 멈춤) 작은 창에서 합니다.
test.describe("전장 3D", () => {
  test.use({ reducedMotion: "no-preference", viewport: { width: 640, height: 480 } });

  test("3D 배경이 도는 동안 프레임 중앙값이 20fps 이상이고, 카드를 내도 200ms 안에 그려집니다", async ({ page }) => {
    await startRun(page, { hidden: false });
    await page.locator("[data-action='enter']").first().click();
    // 3D 장면이 돌기 시작할 때까지 기다립니다.
    const stage = page.locator("canvas.battle-stage");
    await expect(stage).toHaveAttribute("data-stage-state", "running");

    // 장면을 만든 직후(셰이더 컴파일)는 빼고 2초 동안 프레임 간격을 잽니다.
    await page.waitForTimeout(1000);
    // requestAnimationFrame: 브라우저가 다음 화면을 그리기 직전에 불러 주는 예약. 불릴 때마다 지난번과의 시간 차를 모읍니다.
    const frames = await page.evaluate(
      () =>
        new Promise((resolve) => {
          /** @type {number[]} */
          const gaps = [];
          let last = performance.now();
          const end = last + 2000;
          const tick = (now) => {
            gaps.push(now - last);
            last = now;
            if (now < end) requestAnimationFrame(tick);
            else resolve(gaps);
          };
          requestAnimationFrame(tick);
        }),
    );
    // 중앙값: 크기순으로 놓았을 때 한가운데 값. 평균과 달리 가끔 튀는 값에 흔들리지 않습니다.
    const sorted = [...frames].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    test
      .info()
      .annotations.push({ type: "frame", description: `중앙값 ${median.toFixed(1)}ms, ${frames.length}프레임` });
    expect(median).toBeLessThanOrEqual(50);

    // 3D가 도는 동안에도 카드 내기가 200ms 안에 그려지는지
    await watchInteractions(page);
    await playTurn(page);
    expect(await worstInteraction(page)).toBeLessThanOrEqual(200);
  });
});
