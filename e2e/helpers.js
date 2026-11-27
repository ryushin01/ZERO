import { readFileSync } from "node:fs";

import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";

/** axe로 WCAG 2.2 AA 규칙을 검사합니다. (KWCAG 준수의 일부만 확인합니다) */
export async function expectAccessible(page, include) {
  let builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

/**
 * localhost(와 E2E_BASE_URL로 검사하는 배포 주소) 밖으로 나가는 요청을 모두 끊고, 끊긴 주소를 모읍니다.
 * 브라우저가 인터넷에 닿지 못하는 상황(오프라인·바깥 서비스 장애)을 흉내 냅니다.
 * @param {import("@playwright/test").BrowserContext} context
 */
export async function goOffline(context) {
  const allowed = new Set(["localhost", "127.0.0.1"]);
  if (process.env.E2E_BASE_URL) allowed.add(new URL(process.env.E2E_BASE_URL).hostname);
  /** @type {string[]} */
  const blocked = [];
  await context.route(
    (url) => !allowed.has(url.hostname),
    (route) => {
      blocked.push(route.request().url());
      return route.abort("internetdisconnected");
    },
  );
  return blocked;
}

/** 새 판을 시작하고 지도 화면까지 갑니다. */
export async function startRun(page) {
  await page.goto("/#/new");
  await page
    .getByRole("button", { name: /로 시작$/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1, name: /1장/ })).toBeVisible();
}

/** 지금 판의 단계 */
export const phaseOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("zero:run") ?? "null")?.phase);

/** 전투를 이길 때까지 카드를 내고 턴을 넘깁니다. 지면 그대로 돌아옵니다. */
export async function fightToEnd(page) {
  for (let step = 0; step < 150; step += 1) {
    if ((await phaseOf(page)) !== "battle") return;
    const card = page.locator("[data-hand] button.card:not([aria-disabled='true'])").first();
    if (await card.count()) {
      await card.click();
      const target = page.locator("[data-action='target']").first();
      if (await target.count()) await target.click();
    } else {
      await page.getByRole("button", { name: "턴 끝내기" }).click();
    }
  }
}

/** 운영(Vercel)에서 앱 문서에 붙는 헤더. vercel.json에서 읽어 미리보기 서버의 응답에 똑같이 붙입니다. */
export function productionHeaders(path) {
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  /** @type {Record<string, string>} */
  const headers = {};
  for (const rule of config.headers) {
    const pattern = new RegExp(`^${rule.source.replace(/\(\.\*\)/g, ".*")}$`);
    if (!pattern.test(path)) continue;
    for (const { key, value } of rule.headers) headers[key.toLowerCase()] = value;
  }
  return headers;
}
