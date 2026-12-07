// 보안 헤더 검사. 운영(Cloudflare Pages)은 public/_headers의 헤더를 응답에 붙이는데, 미리보기 서버는 붙이지 않습니다.
// 그래서 _headers를 직접 읽어 ① 있어야 할 헤더가 있는지 ② 그 CSP를 건 채로 게임을 돌려도 막히는 것이 없는지 봅니다.
// CSP(Content-Security-Policy): 이 문서가 어디서 온 스크립트·그림·글꼴을 쓸 수 있는지 브라우저에 알려 주는 헤더.
import { expect, test } from "@playwright/test";

import { productionHeaders, startRun } from "./helpers.js";

test.describe("보안 헤더", () => {
  // 브라우저를 쓰지 않는 검사(인수에 page가 없음): 헤더 파일의 내용만 봅니다.
  test("앱 문서에 CSP·nosniff·Referrer-Policy·틀 막기가 있고, Storybook에는 CSP를 걸지 않습니다", () => {
    const app = productionHeaders("/");
    // 스크립트는 같은 출처만, <object> 금지, 다른 사이트가 틀(iframe)에 넣지 못하게
    expect(app["content-security-policy"]).toContain("script-src 'self'");
    expect(app["content-security-policy"]).toContain("object-src 'none'");
    expect(app["content-security-policy"]).toContain("frame-ancestors 'self'");
    // nosniff: 브라우저가 파일 종류를 추측하지 않게 / Referrer-Policy: 다른 사이트로 갈 때 주소 전체를 넘기지 않게
    expect(app["x-content-type-options"]).toBe("nosniff");
    expect(app["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    // Storybook은 스스로 인라인 스크립트를 쓰므로 CSP를 걸지 않습니다.
    expect(productionHeaders("/storybook/index.html")["content-security-policy"]).toBeUndefined();
  });

  test("운영과 같은 CSP에서 한 판·도감·카드 상세·듀얼을 돌아도 위반이 없습니다", async ({ page }) => {
    // 앱 문서(/) 응답에만 운영 헤더를 붙입니다. (미리보기 서버는 _headers를 읽지 않음)
    // route.fetch()로 실제 응답을 받은 뒤, 헤더를 더해 돌려줍니다(fulfill).
    const headers = productionHeaders("/");

    await page.route(
      (url) => url.pathname === "/" || url.pathname === "/index.html",
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, headers: { ...response.headers(), ...headers } });
      },
    );
    // 페이지의 스크립트보다 먼저 실행: CSP 위반 이벤트(securitypolicyviolation)를 모아 둘 배열을 window에 만듭니다.
    await page.addInitScript(() => {
      /** @type {string[]} */
      const found = [];
      Object.defineProperty(window, "__cspViolations", { value: found });
      document.addEventListener("securitypolicyviolation", (event) => {
        found.push(`${event.violatedDirective} ${event.blockedURI}`);
      });
    });
    // 모은 위반을 꺼내는 도우미
    const violations = () => page.evaluate(() => /** @type {any} */ (window).__cspViolations);

    // 처음 화면(그림) → 새 판과 전투(카드 한 장) → 도감 찾기와 카드 상세(Ark 자료 그림) → 듀얼 시작까지 돌아봅니다.
    await page.goto("/");
    await expect(page.locator(".title__tile img").first()).toBeVisible();

    await startRun(page);
    await page.locator("[data-action='enter']").first().click();
    const card = page.locator("[data-hand] button.card:not([aria-disabled='true'])").first();
    await card.click();
    const target = page.locator("[data-action='target']").first();
    if (await target.count()) await target.click();

    await page.goto("/#/codex");
    await page.getByLabel("이름·영역으로 찾기").fill("제우스");
    await page.getByRole("button", { name: /^제우스 / }).click();
    await expect(page.getByRole("dialog", { name: "제우스" }).locator(".card-detail__source")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/#/duel");
    await page.getByLabel("클래스").first().selectOption("knight");
    await page.getByRole("button", { name: "듀얼 시작" }).click();

    // 그동안 CSP에 막힌 것이 하나도 없어야 합니다.
    expect(await violations()).toEqual([]);
  });
});
