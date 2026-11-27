import { expect, test } from "@playwright/test";

import { expectAccessible, productionHeaders, startRun } from "./helpers.js";

/**
 * 전장 3D 배경(Babylon.js). 다른 E2E는 동작 줄이기 환경이라 3D가 꺼진 2D 화면을 검사하고,
 * 여기서는 동작 줄이기를 끄고 3D가 켜지는지, 켜지지 못할 때 2D로 그대로 플레이되는지 봅니다.
 * GPU가 없는 CI에서도 WebGL이 돌도록 소프트웨어 렌더러(SwiftShader)를 켭니다.
 */
test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } });
// 소프트웨어 렌더러는 CPU를 많이 쓰므로, 이 파일은 한 작업자에서 차례로 돌려 다른 E2E를 느리게 하지 않습니다.
// 그리는 화소 수도 줄입니다. (휴대폰 프로젝트도 터치·굵은 포인터는 그대로라 낮은 품질로 시작하는지 볼 수 있음)
test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 640, height: 480 } });

const stage = (page) => page.locator("canvas.battle-stage");
/** Babylon 장면 묶음을 받으러 간 요청 */
const sceneRequests = (page) => {
  /** @type {string[]} */
  const urls = [];
  page.on("request", (request) => {
    if (/\/assets\/scene-[^/]+\.js$/.test(request.url())) urls.push(request.url());
  });
  return urls;
};

async function enterBattle(page) {
  await startRun(page);
  await page.locator("[data-action='enter']").first().click();
  await expect(page.getByRole("heading", { level: 1, name: /전투/ })).toBeVisible();
}

async function playOneCard(page) {
  await page.locator("[data-hand] button.card:not([aria-disabled='true'])").first().click();
  const target = page.locator("[data-action='target']").first();
  if (await target.count()) await target.click();
  // 2D 피해 숫자가 떠올랐다 사라진 뒤에 검사합니다. (떠오르는 중에는 명도 대비를 잴 수 없음)
  await expect(page.locator(".fx-float")).toHaveCount(0);
}

test.describe("전장 3D", () => {
  test.use({ reducedMotion: "no-preference" });

  test("전장에 들어가면 장식 캔버스가 뜨고, 카드를 내면 연출이 따라가며, 접근성 검사를 통과합니다 @mobile", async ({
    page,
  }, testInfo) => {
    const requested = sceneRequests(page);
    await page.goto("/");
    await expect(stage(page)).toHaveCount(0);
    expect(requested).toEqual([]);

    await enterBattle(page);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");
    await expect(stage(page)).toHaveAttribute("aria-hidden", "true");
    await expect(stage(page)).toHaveAttribute("data-stage-realm", "sanctuary");
    expect(requested).toHaveLength(1);
    // 휴대폰은 한 단계 낮은 품질(하드웨어 배율 1.5)로 시작합니다.
    if (testInfo.project.name === "mobile") {
      expect(Number(await stage(page).getAttribute("data-stage-quality"))).toBeGreaterThanOrEqual(1);
    }

    await playOneCard(page);
    await expect.poll(async () => Number(await stage(page).getAttribute("data-stage-events"))).toBeGreaterThan(0);
    await expectAccessible(page);

    // 지도로 나가면 멈추고 숨깁니다.
    await page.goto("/#/codex");
    await expect(stage(page)).toHaveAttribute("data-stage-state", "off");
  });

  test("2인 듀얼에서 두 사람이 같은 전장을 보고, 각자 낸 카드의 연출이 같은 장면에 이어집니다", async ({ page }) => {
    await page.goto("/#/duel");
    await page.getByRole("button", { name: "듀얼 시작" }).click();
    // 넘기기 화면(밝은 화면)에서는 3D를 켜지 않습니다.
    await expect(stage(page)).toHaveCount(0);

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
    const first = await playTurn();
    const second = await playTurn();
    expect(["sanctuary", "divine", "outer"]).toContain(first);
    expect(second).toBe(first);
  });

  test("탭이 숨으면 그리기를 멈추고, WebGL 맥락을 잃었다가 되살아나면 다시 그립니다", async ({ page }) => {
    await enterBattle(page);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");

    const setVisibility = (state) =>
      page.evaluate((value) => {
        Object.defineProperty(document, "visibilityState", { value, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }, state);
    await setVisibility("hidden");
    await expect(stage(page)).toHaveAttribute("data-stage-state", "paused");
    await setVisibility("visible");
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");

    // 잃은 맥락에서는 확장을 다시 얻을 수 없으므로, 잃기 전에 얻은 확장으로 되살립니다.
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

  test("바깥 요청 없이 3D 배경이 뜹니다(텍스처·셰이더는 저장소 파일)", async ({ page, context }) => {
    /** @type {string[]} */
    const blocked = [];
    await context.route(
      (url) => !["localhost", "127.0.0.1"].includes(url.hostname),
      (route) => {
        blocked.push(route.request().url());
        return route.abort("internetdisconnected");
      },
    );
    await enterBattle(page);
    await expect(stage(page)).toHaveAttribute("data-stage-state", "running");
    await playOneCard(page);
    expect(blocked).toEqual([]);
  });

  test("WebGL을 쓸 수 없으면 Babylon을 받지 않고 2D 화면 그대로 플레이합니다", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      // WebGL만 막고 2D 캔버스는 그대로 둡니다.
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

test("동작 줄이기가 켜져 있으면 3D 없이 2D 화면 그대로 플레이합니다", async ({ page }) => {
  const requested = sceneRequests(page);
  await enterBattle(page);
  await playOneCard(page);
  await page.getByRole("button", { name: "턴 끝내기" }).click();
  await expect(page.getByText(/턴 2/)).toBeVisible();
  await expect(stage(page)).toHaveCount(0);
  expect(requested).toEqual([]);
});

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
