// E2E 테스트들이 함께 쓰는 도우미. Playwright가 실제 브라우저(Chromium)를 띄워 빌드한 게임을 사람처럼 눌러 봅니다.
// 용어: page = 브라우저 탭 하나, context = 쿠키·저장소가 따로인 브라우저 프로필 하나,
//       locator = "이런 요소"를 가리키는 말(실제로 찾는 것은 누르거나 확인하는 순간)
import { readFileSync } from "node:fs";

import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";

// axe로 WCAG 2.2 AA 규칙을 검사합니다. (KWCAG 준수의 일부만 자동으로 확인됩니다. 나머지는 docs/accessibility.md의 손 점검)
// include를 주면 그 요소 안쪽만 검사합니다(대화상자만 볼 때).
export async function expectAccessible(page, include) {
  // 화면이 바뀐 직후에는 본문 색 전환(동작 줄이기에서도 0.01ms)이 아직 시작 값이라 명도 대비를 잘못 잽니다.
  // 끝이 있는 애니메이션·전환이 모두 끝난 뒤에 잽니다. (계속 도는 장식 애니메이션은 기다리지 않음)
  // waitForFunction: 브라우저 안에서 이 함수가 참을 돌려줄 때까지 기다립니다. 3초 안에 안 되면 그냥 넘어갑니다(catch).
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
  // 검사할 규칙 묶음: WCAG 2.0·2.1·2.2의 A와 AA
  let builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
  if (include) builder = builder.include(include);
  // 위반 목록을 "규칙 이름: 걸린 요소" 글로 바꿔 빈 목록과 견줍니다. 실패하면 무엇이 어디서 걸렸는지 바로 보입니다.
  const { violations } = await builder.analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

/**
 * @param {import("@playwright/test").BrowserContext} context
 */
// localhost(와 E2E_BASE_URL로 검사하는 배포 주소) 밖으로 나가는 요청을 모두 끊고, 끊긴 주소를 모읍니다.
// 브라우저가 인터넷에 닿지 못하는 상황(오프라인·바깥 서비스 장애)을 흉내 냅니다.
export async function goOffline(context) {
  // 끊지 않는 곳: 이 컴퓨터의 미리보기 서버(와 검사 대상 배포 주소)
  const allowed = new Set(["localhost", "127.0.0.1"]);
  if (process.env.E2E_BASE_URL) allowed.add(new URL(process.env.E2E_BASE_URL).hostname);
  /** @type {string[]} */
  const blocked = [];
  // context.route(조건, 처리): 조건에 맞는 요청을 가로챕니다. 여기서는 "인터넷 끊김" 오류로 실패시킵니다.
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
 * @param {import("@playwright/test").Page} page @param {{ hidden?: boolean }} [options]
 */
// 새 판을 시작하고 지도 화면까지 갑니다.
// hidden: 히든 캐릭터 유신과 함께 시작할지(기본 켜짐). 유신(비용 0, 피해 30)은 첫 괴물을 한 장으로 쓰러뜨릴 수 있어,
// 전투가 이어져야 하는 검사(키보드로 턴 넘기기, 3D 연출 이어 가기)에서는 끄고 시작합니다.
export async function startRun(page, { hidden = true } = {}) {
  await page.goto("/#/new");
  if (!hidden) {
    // getByRole("button", { name }): "이 이름의 버튼"을 찾습니다. 클래스가 아니라 사용자가 보는 역할·이름으로 찾아야
    // 마크업을 고쳐도 테스트가 깨지지 않고, 접근 가능한 이름이 빠지면 테스트가 알려 줍니다.
    const toggle = page.getByRole("button", { name: "히든 캐릭터 유신과 함께 시작" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
  }
  // 길잡이 신화 셋 가운데 첫 번째로 시작합니다(이름이 "…로 시작"으로 끝나는 버튼).
  await page
    .getByRole("button", { name: /로 시작$/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1, name: /1장/ })).toBeVisible();
}

// 지금 판의 단계. 화면이 아니라 저장된 판(localStorage)을 읽습니다. ?? "null": 저장된 판이 없으면 null
export const phaseOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("zero:run") ?? "null")?.phase);

// 전투를 이길 때까지 카드를 내고 턴을 넘깁니다. 지면 그대로 돌아옵니다. 끝없이 돌지 않게 150걸음까지만 합니다.
export async function fightToEnd(page) {
  for (let step = 0; step < 150; step += 1) {
    if ((await phaseOf(page)) !== "battle") return;
    // 손에서 낼 수 있는 첫 카드(aria-disabled가 아닌 것)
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

// 운영(Cloudflare Pages)에서 붙는 헤더. public/_headers에서 읽어 미리보기 서버의 응답에 똑같이 붙입니다.
// 형식: 들여쓰지 않은 줄이 경로(끝의 *는 그 아래 전부), 들여쓴 줄이 "이름: 값". 여러 규칙에 맞으면 모두 합칩니다.
export function productionHeaders(path) {
  const text = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  /** @type {Record<string, string>} */
  const headers = {};
  let matches = false;
  for (const line of text.split("\n")) {
    // 빈 줄과 # 주석 줄은 건너뜁니다.
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    // 들여쓰지 않은 줄 = 경로 규칙. 정규식으로 바꿔(*는 "아무 글자나") 이 경로에 맞는지 기억해 둡니다.
    if (!/^\s/.test(line)) {
      const rule = line.trim();
      const pattern = new RegExp(`^${rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
      matches = pattern.test(path);
      continue;
    }
    if (!matches) continue;
    // 들여쓴 줄 = 헤더. 첫 콜론에서 이름과 값을 나눕니다(값에도 콜론이 있을 수 있어 split을 쓰지 않음).
    const at = line.indexOf(":");
    headers[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
  }
  return headers;
}
