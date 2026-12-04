import { readFileSync } from "node:fs";

import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";

/** axe로 WCAG 2.2 AA 규칙을 검사합니다. (KWCAG 준수의 일부만 확인합니다) */
export async function expectAccessible(page, include) {
  // 화면이 바뀐 직후에는 본문 색 전환(동작 줄이기에서도 0.01ms)이 아직 시작 값이라 명도 대비를 잘못 잽니다.
  // 끝이 있는 애니메이션·전환이 모두 끝난 뒤에 잽니다. (계속 도는 장식 애니메이션은 기다리지 않음)
  await page
    .waitForFunction(
      () =>
        document
          .getAnimations()
          .every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity),
      null,
      { timeout: 3000 },
    )
    .catch(() => undefined);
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

/**
 * 새 판을 시작하고 지도 화면까지 갑니다.
 * hidden: 히든 캐릭터 유신과 함께 시작할지(기본 켜짐). 유신(비용 0, 피해 30)은 첫 괴물을 한 장으로 쓰러뜨릴 수 있어,
 * 전투가 이어져야 하는 검사(키보드로 턴 넘기기, 3D 연출 이어 가기)에서는 끄고 시작합니다.
 * @param {import("@playwright/test").Page} page @param {{ hidden?: boolean }} [options]
 */
export async function startRun(page, { hidden = true } = {}) {
  await page.goto("/#/new");
  if (!hidden) {
    const toggle = page.getByRole("button", { name: "히든 캐릭터 유신과 함께 시작" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
  }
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

/**
 * 운영(Cloudflare Pages)에서 붙는 헤더. public/_headers에서 읽어 미리보기 서버의 응답에 똑같이 붙입니다.
 * 형식: 들여쓰지 않은 줄이 경로(끝의 *는 그 아래 전부), 들여쓴 줄이 "이름: 값". 여러 규칙에 맞으면 모두 합칩니다.
 */
export function productionHeaders(path) {
  const text = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  /** @type {Record<string, string>} */
  const headers = {};
  let matches = false;
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const rule = line.trim();
      const pattern = new RegExp(`^${rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
      matches = pattern.test(path);
      continue;
    }
    if (!matches) continue;
    const at = line.indexOf(":");
    headers[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
  }
  return headers;
}
