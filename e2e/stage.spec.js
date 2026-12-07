// 전장 3D 배경(Babylon.js). 다른 E2E는 동작 줄이기 환경이라 3D가 꺼진 2D 화면을 검사하고,
// 여기서는 동작 줄이기를 끄고 3D가 켜지는지, 켜지지 못할 때 2D로 그대로 플레이되는지 봅니다.
// 3D 캔버스는 자기 상태를 data-stage-* 속성으로 알려 줍니다(running·paused·lost·off, 연출 횟수 등). 테스트는 그 속성을 봅니다.
import { expect, test } from "@playwright/test";

import { expectAccessible, goOffline, productionHeaders, startRun } from "./helpers.js";

// GPU가 없는 CI에서도 WebGL이 돌도록 소프트웨어 렌더러(SwiftShader)를 켭니다.
test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } });

// 소프트웨어 렌더러는 CPU를 많이 쓰므로, 이 파일은 한 작업자에서 차례로 돌려 다른 E2E를 느리게 하지 않습니다.
// 그리는 화소 수도 줄입니다. (휴대폰 프로젝트도 터치·굵은 포인터는 그대로라 낮은 품질로 시작하는지 볼 수 있음)
test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 640, height: 480 } });

// 3D 캔버스
const stage = (page) => page.locator("canvas.battle-stage");

// Babylon 장면 묶음(scene-해시.js)을 받으러 간 요청을 모읍니다. "필요할 때만 받는지"를 확인하는 데 씁니다.
const sceneRequests = (page) => {
  /** @type {string[]} */
  const urls = [];
  page.on("request", (request) => {
    if (/\/assets\/scene-[^/]+\.js$/.test(request.url())) urls.push(request.url());
  });
  return urls;
};

// 첫 전투에 들어갑니다. 유신이 첫 괴물을 한 장에 쓰러뜨리면 전투가 끝나 3D 연출이 멈추므로, 유신 없이 시작합니다.
async function enterBattle(page) {
  await startRun(page, { hidden: false });
  await page.locator("[data-action='enter']").first().click();
  await expect(page.getByRole("heading", { level: 1, name: /전투/ })).toBeVisible();
}

// 카드 한 장을 냅니다(대상이 있으면 고름).
async function playOneCard(page) {
  await page.locator("[data-hand] button.card:not([aria-disabled='true'])").first().click();
  const target = page.locator("[data-action='target']").first();
  if (await target.count()) await target.click();

  // 카드 한 장으로 전투가 끝나지 않았는지(연출을 이어 볼 수 있는지) 확인합니다.
  await expect(page.getByRole("button", { name: "턴 끝내기" })).toBeVisible();

  // 2D 피해 숫자가 떠올랐다 사라진 뒤에 검사합니다. (떠오르는 중에는 명도 대비를 잴 수 없음)
  await expect(page.locator(".fx-float")).toHaveCount(0);
}

// 움직임을 켠 환경
test.describe("전장 3D", () => {
  test.use({ reducedMotion: "no-preference" });

  test("전장에 들어가면 장식 캔버스가 뜨고, 카드를 내면 연출이 따라가며, 접근성 검사를 통과합니다 @mobile", async ({
    page,
  }, testInfo) => {
    // 처음 화면에서는 3D 캔버스도, Babylon 요청도 없어야 합니다(첫 화면을 가볍게).
    const requested = sceneRequests(page);
    await page.goto("/");
    await expect(stage(page)).toHaveCount(0);
    expect(requested).toEqual([]);

    // 전투에 들어가면 장면이 돌고, 장식이라 낭독기에서 숨겨지며(aria-hidden), 1장의 영역(성역)이고, 묶음은 한 번만 받습니다.
    await enterBattle(page);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");
    await expect(stage(page)).toHaveAttribute("aria-hidden", "true");
    await expect(stage(page)).toHaveAttribute("data-stage-realm", "sanctuary");
    expect(requested).toHaveLength(1);

    // 휴대폰은 한 단계 낮은 품질(하드웨어 배율 1.5)로 시작합니다.
    if (testInfo.project.name === "mobile") {
      expect(Number(await stage(page).getAttribute("data-stage-quality"))).toBeGreaterThanOrEqual(1);
    }

    // 카드를 내면 연출 횟수가 늘어납니다(게임 상태의 변화가 3D로 전해짐).
    await playOneCard(page);
    await expect.poll(async () => Number(await stage(page).getAttribute("data-stage-events"))).toBeGreaterThan(0);
    await expectAccessible(page);

    // 전투 밖으로 나가면 멈추고 숨깁니다.
    await page.goto("/#/codex");
    await expect(stage(page)).toHaveAttribute("data-stage-state", "off");
  });

  // 듀얼: 두 사람이 같은 전장(시드로 정해짐)을 보고, 차례가 바뀌어도 같은 장면이 이어집니다.
  test("2인 듀얼에서 두 사람이 같은 전장을 보고, 각자 낸 카드의 연출이 같은 장면에 이어집니다", async ({ page }) => {
    await page.goto("/#/duel");
    await page.getByRole("button", { name: "듀얼 시작" }).click();

    // 넘기기 화면(밝은 화면)에서는 3D를 켜지 않습니다.
    await expect(stage(page)).toHaveCount(0);

    // 한 차례: 패를 펼치고 → 카드를 내 연출이 늘었는지 보고 → 전장을 기억하고 → 차례를 넘깁니다.
    const playTurn = async () => {
      await page.getByRole("button", { name: /패 보기/ }).click();
      await expect(stage(page)).toHaveAttribute("data-stage-state", "running");
      const before = Number(await stage(page).getAttribute("data-stage-events"));
      await page.locator("[data-action='duel-card']:not([aria-disabled='true'])").first().click();
      await expect
        .poll(async () => Number(await stage(page).getAttribute("data-stage-events")))
        .toBeGreaterThan(before);
      const realm = await stage(page).getAttribute("data-stage-realm");
      await page.getByRole("button", { name: "차례 끝내기" }).click();
      await expect(stage(page)).toHaveAttribute("data-stage-state", "off");
      return realm;
    };
    // 두 사람의 전장이 같아야 합니다.
    const first = await playTurn();
    const second = await playTurn();
    expect(["sanctuary", "divine", "outer"]).toContain(first);
    expect(second).toBe(first);
  });

  // 보이지 않는 탭에서 계속 그리면 배터리만 씁니다. 숨으면 멈추고, 돌아오면 다시 그리는지 봅니다.
  test("탭이 숨으면 그리기를 멈추고, WebGL 맥락을 잃었다가 되살아나면 다시 그립니다", async ({ page }) => {
    await enterBattle(page);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");

    // 탭의 보임 상태를 흉내 냅니다: visibilityState를 바꾸고 visibilitychange 이벤트를 직접 일으킵니다.
    const setVisibility = (state) =>
      page.evaluate((value) => {
        Object.defineProperty(document, "visibilityState", { value, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }, state);
    await setVisibility("hidden");
    await expect(stage(page)).toHaveAttribute("data-stage-state", "paused");
    await setVisibility("visible");
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");

    // WebGL 맥락 잃기(그래픽 드라이버 문제, 탭이 너무 많을 때 일어남)를 WEBGL_lose_context 확장으로 흉내 냅니다.
    // 잃은 맥락에서는 확장을 다시 얻을 수 없으므로, 잃기 전에 얻은 확장을 window에 두었다가 그것으로 되살립니다.
    const loseContext = (restore) =>
      page.evaluate((again) => {
        const store = /** @type {any} */ (window);
        if (!again) {
          const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector("canvas.battle-stage"));
          const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
          store.__loseContext = gl?.getExtension("WEBGL_lose_context");
          store.__loseContext?.loseContext();
        } else store.__loseContext?.restoreContext();
      }, restore);
    await loseContext(false);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "lost");
    await loseContext(true);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");

    // 되살아난 뒤에도 그대로 플레이합니다.
    await playOneCard(page);
    await expect.poll(async () => Number(await stage(page).getAttribute("data-stage-events"))).toBeGreaterThan(0);
  });

  // 운영의 CSP를 건 채로 3D를 띄워도 막히는 것이 없는지(Babylon이 셰이더를 만들 때 eval이나 바깥 주소를 쓰지 않는지)
  test("운영과 같은 CSP에서 3D 배경이 떠도 위반이 없습니다", async ({ page }) => {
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
      document.addEventListener("securitypolicyviolation", (event) => {
        found.push(`${event.violatedDirective} ${event.blockedURI}`);
      });
    });
    await enterBattle(page);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");
    await playOneCard(page);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => /** @type {any} */ (window).__cspViolations)).toEqual([]);
  });

  // 오프라인에서도 3D가 뜹니다.
  test("바깥 요청 없이 3D 배경이 뜹니다(텍스처·셰이더는 저장소 파일)", async ({ page, context }) => {
    const blocked = await goOffline(context);
    await enterBattle(page);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");
    await playOneCard(page);
    expect(blocked).toEqual([]);
  });

  // WebGL이 없는 브라우저: Babylon을 받지도 않고 2D 화면 그대로 플레이됩니다.
  test("WebGL을 쓸 수 없으면 Babylon을 받지 않고 2D 화면 그대로 플레이합니다", async ({ page }) => {
    await page.addInitScript(() => {
      // 캔버스의 getContext를 바꿔치기해 WebGL만 막고 2D 캔버스는 그대로 둡니다.
      const original = HTMLCanvasElement.prototype.getContext;

      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (String(type).startsWith("webgl")) return null;
        return original.call(this, type, ...rest);
      };
    });
    const requested = sceneRequests(page);
    await enterBattle(page);
    await playOneCard(page);
    await expect(page.locator(".battle__log li").last()).not.toBeEmpty();
    await expect(stage(page)).toHaveCount(0);
    expect(requested).toEqual([]);
    await expectAccessible(page);
  });
});

// 기본 설정(동작 줄이기): 3D 없이 2D로 플레이하고 Babylon을 받지 않습니다.
test("동작 줄이기가 켜져 있으면 3D 없이 2D 화면 그대로 플레이합니다", async ({ page }) => {
  const requested = sceneRequests(page);
  await enterBattle(page);
  await playOneCard(page);
  await page.getByRole("button", { name: "턴 끝내기" }).click();
  await expect(page.getByText(/턴 2/)).toBeVisible();
  await expect(stage(page)).toHaveCount(0);
  expect(requested).toEqual([]);
});

// 운영체제 설정과 별개로, 게임 안의 "움직임 끄기"도 3D를 켜지 않게 합니다.
test.describe("움직임을 끈 설정", () => {
  test.use({ reducedMotion: "no-preference" });

  test("처음 화면에서 움직임을 끄면 전장에서도 3D를 켜지 않습니다", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-action='toggle-motion']").click();
    await expect(page.locator("[data-action='toggle-motion']")).toHaveAttribute("aria-pressed", "false");
    const requested = sceneRequests(page);
    await enterBattle(page);
    await expect(stage(page)).toHaveCount(0);
    expect(requested).toEqual([]);
  });
});
