// 게임의 주요 흐름 E2E: 처음 화면, 한 판(전투·보상·덱 보기), 무구와 세력, 전장, 장착, 2인 듀얼, 망각 단계, 히든,
// 오늘의 신화와 서가 복원, 도감, 낭독기 알림, 기록 파일, 설치(매니페스트), 휴대폰 가로 스크롤, Storybook.
// 원칙: 사용자가 하는 대로 누르고(역할·이름으로 찾기), 사용자가 보게 되는 것(글·초점·알림)을 확인합니다.
// 특정 상황이 필요하면 저장된 판(localStorage의 zero:run)을 고쳐 새로 고칩니다(그 상황까지 플레이하지 않아도 되게).
import { expect, test } from "@playwright/test";

import { readFileSync } from "node:fs";

import { armamentIdOf } from "../src/entities/armament/model/ark.js";
import { TUNED_LORE } from "../src/entities/armament/model/tuned-lore.js";
import { expectAccessible, fightToEnd, phaseOf, startRun } from "./helpers.js";

/** 도감의 무구 수: ZERO가 만든 무구 + Ark 유물에서 온 무구(보물과 같은 유물은 뺌) + 히든 무구 하나. Ark 동기화로 늘어납니다. */
// 테스트 파일은 Node.js에서 도므로 저장소의 데이터 파일과 게임 모듈을 직접 읽어 기대값을 계산할 수 있습니다.
const relics = JSON.parse(readFileSync(new URL("../src/entities/armament/data/relics.json", import.meta.url), "utf8"));
const ARMAMENT_COUNT =
  new Set([...Object.keys(TUNED_LORE), ...relics.map((relic) => armamentIdOf(relic.slug)).filter(Boolean)]).size + 1;

// 처음 화면
test.describe("처음 화면", () => {
  // 문서 제목, 큰 제목, 시작 링크, axe
  test("제목과 시작 버튼이 있고 접근성 검사를 통과합니다 @mobile", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/ZERO/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Zero");
    await expect(page.getByRole("link", { name: "새 기록 시작" })).toBeVisible();
    await expectAccessible(page);
  });

  // 저장소가 막힌 브라우저: 조용히 넘기지 않고 처음 화면에 안내를 띄웁니다.
  test("브라우저에 저장하지 못하면 처음 화면에 안내가 보입니다", async ({ page }) => {
    // 페이지 스크립트보다 먼저 localStorage 쓰기를 막습니다(용량 초과와 같은 오류).
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException("quota", "QuotaExceededError");
      };
    });
    await page.goto("/");
    // 평소에는 안내가 없습니다(저장을 시도하기 전).
    await expect(page.getByText("이 브라우저에 저장하지 못하고 있습니다")).toHaveCount(0);
    // 설정을 바꾸면 저장을 시도하고, 실패하면 안내가 나타납니다.
    await page.getByRole("button", { name: /고리 움직임/ }).click();
    await expect(page.getByText("이 브라우저에 저장하지 못하고 있습니다")).toBeVisible();
    await expectAccessible(page);
  });

  // 움직임 켜기·끄기 버튼은 눌림 상태(aria-pressed)가 뒤바뀝니다.
  test("고리 움직임을 멈출 수 있습니다", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: /고리 움직임/ });
    const before = await toggle.getAttribute("aria-pressed");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", before === "true" ? "false" : "true");
  });

  // 그림이 깨지지 않고 받아졌는지
  test("고리의 신 그림이 모두 받아져 보입니다", async ({ page }) => {
    await page.goto("/");
    const images = page.locator(".title__tile img");
    await expect(images.first()).toBeVisible();
    // 깨진 그림은 complete여도 naturalWidth가 0입니다.
    await expect
      .poll(() => images.evaluateAll((list) => list.every((img) => img.complete && img.naturalWidth > 0)))
      .toBe(true);
    expect(await images.first().getAttribute("src")).toMatch(/^\/illust\/l\/figure-.+\.webp$/);
  });

  // 화면 전환 효과(View Transitions API)는 움직임을 허용한 방문자에게만 씁니다.
  test("움직임이 켜져 있을 때만 화면을 옮기며 겹쳐 바꾸기(View Transition)를 씁니다", async ({ page }) => {
    // 다른 검사는 동작 줄이기 환경에서 돌지만, 이 검사는 움직임을 허용한 방문자로 봅니다.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    // 브라우저의 startViewTransition을 감싸 몇 번 불렸는지 셉니다.
    await page.evaluate(() => {
      const original = document.startViewTransition.bind(document);
      window.__transitions = 0;
      document.startViewTransition = (update) => {
        window.__transitions += 1;
        return original(update);
      };
    });
    const count = () => page.evaluate(() => window.__transitions);

    await page.getByRole("link", { name: "도움말", exact: true }).click();
    await expect(page).toHaveURL(/#\/guide$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    expect(await count()).toBe(1);

    await page.goBack();
    const toggle = page.getByRole("button", { name: /고리 움직임/ });
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(await count()).toBe(2);

    // 움직임을 끄면 효과 없이 바로 바뀝니다.
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("link", { name: "도움말", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    expect(await count()).toBe(2);
  });

  // 첫 Tab에 본문 바로가기 링크로 초점이 갑니다(키보드 사용자가 머리말을 건너뛸 수 있게).
  test("본문 바로가기로 본문에 갈 수 있습니다", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "본문 바로가기" });
    await expect(skip).toBeFocused();
  });
});

// 한 판의 기본 흐름
test.describe("한 판", () => {
  // 기본 11장 + 히든 카드 유신 = 12장
  test("길잡이를 고르면 유신을 더해 12장으로 시작하고 지도가 접근성 검사를 통과합니다 @mobile", async ({ page }) => {
    await startRun(page);
    await expect(page.getByRole("button", { name: "덱 12장" })).toBeVisible();
    await expectAccessible(page);
  });

  // 마우스 없이 한 턴: 칸에 초점 → Enter → 카드에 초점 → Enter → (대상에 초점 → Enter) → 턴 넘기기
  test("키보드만으로 카드를 내고 턴을 넘깁니다", async ({ page }) => {
    // 유신이 첫 카드로 나와 괴물을 한 장에 쓰러뜨리면 턴을 넘길 수 없으므로 유신 없이 시작합니다.
    await startRun(page, { hidden: false });
    await page.locator("[data-action='enter']").first().focus();
    await page.keyboard.press("Enter"); // Enter로 누름(네이티브 버튼이라 click이 불림)
    await expect(page.getByRole("heading", { level: 1, name: /전투/ })).toBeFocused();
    await expectAccessible(page);

    const energy = page.locator(".player__energy-value");
    await expect(energy).toContainText("3");
    // 비용 0인 카드(유신 등)는 에너지가 그대로이고, 뽑기 카드는 손이 늘어나므로 알림에 나온 카드 이름으로 확인합니다.
    const firstCard = page.locator("[data-hand] button.card").first();
    const name = ((await firstCard.locator(".card__name").textContent()) ?? "").replace("+", "").trim();
    await firstCard.focus();
    await page.keyboard.press("Enter");
    const target = page.locator("[data-action='target']").first();
    if (await target.count()) {
      await expect(target).toBeFocused();
      await page.keyboard.press("Enter");
    }
    // 일어난 일은 화면 낭독기에 알립니다.
    await expect(page.locator("[data-announcer]")).toContainText(name);
    expect(await phaseOf(page)).toBe("battle");

    await page.getByRole("button", { name: "턴 끝내기" }).click();
    await expect(page.getByText(/턴 2/)).toBeVisible();
  });

  // 판은 바뀔 때마다 저장되므로 새로 고쳐도 같은 턴이고, 처음 화면에는 "이어 하기"가 생깁니다.
  test("새로 고쳐도 전투가 이어집니다", async ({ page }) => {
    await startRun(page);
    await page.locator("[data-action='enter']").first().click();
    await page.getByRole("button", { name: "턴 끝내기" }).click();
    await page.reload();
    await expect(page.getByText(/턴 2/)).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("link", { name: /이어 하기/ })).toBeVisible();
  });

  // 이길 때까지 자동으로 두고(fightToEnd), 보상에서 카드를 받으면 덱이 한 장 늘어납니다.
  test("전투에서 이기면 카드를 골라 덱에 넣습니다", async ({ page }) => {
    await startRun(page);
    await page.locator("[data-action='enter']").first().click();
    await fightToEnd(page);
    expect(await phaseOf(page)).toBe("reward");
    await expectAccessible(page);
    await page.locator("[data-action='take-card']").first().click();
    await expect(page.getByRole("heading", { name: "카드를 덱에 넣었습니다" })).toBeVisible();
    await page.getByRole("button", { name: "지도로 돌아가기" }).click();
    await expect(page.getByRole("button", { name: "덱 13장" })).toBeVisible();
  });

  // 대화상자의 접근성: Escape로 닫히고, 닫히면 열었던 버튼으로 초점이 돌아옵니다.
  test("덱 보기 대화상자는 닫으면 초점을 돌려줍니다", async ({ page }) => {
    await startRun(page);
    const deck = page.getByRole("button", { name: "덱 12장" });
    await deck.click();
    const dialog = page.getByRole("dialog", { name: /내 덱 12장/ });
    await expect(dialog).toBeVisible();
    await expectAccessible(page, "dialog");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(deck).toBeFocused();
  });
});

// 무구와 세력
test.describe("무구와 세력", () => {
  // 히든 무구(영혼의 검)까지 무구 2점. 키보드로 휘두르면 낭독기에 알리고, 대기시간이 걸려 누를 수 없게 됩니다.
  test("길잡이 신화의 무구를 들고 시작하고, 키보드로 휘두릅니다", async ({ page }) => {
    await startRun(page);
    await expect(page.getByRole("heading", { name: "무구 2" })).toBeVisible();
    await page.locator("[data-action='enter']").first().click();
    // 첫 무구에 적이 쓰러지지 않도록 적의 체력을 넉넉히 둔 상태에서 시작합니다.
    await page.evaluate(() => {
      const run = JSON.parse(localStorage.getItem("zero:run"));
      run.combat.enemies = run.combat.enemies.map((e) => ({ ...e, hp: 999, maxHp: 999 }));
      localStorage.setItem("zero:run", JSON.stringify(run));
    });
    await page.reload();
    const arm = page.locator("[data-action='arm']").first();
    await expect(arm).toBeVisible();
    await arm.focus();
    await page.keyboard.press("Enter");
    const target = page.locator("[data-action='target']").first();
    if (await target.count()) {
      await expect(target).toBeFocused();
      await page.keyboard.press("Enter");
    }
    await expect(page.locator("[data-announcer]")).not.toBeEmpty();
    await expect(arm).toHaveAttribute("aria-disabled", "true");
    // 전투마다 한 번 쓰는 무구(아라시의 화살 등)는 “다 씀”으로 바뀝니다.
    await expect(arm).toContainText(/턴 뒤|다 씀/);
    await expectAccessible(page);
  });

  // 도감의 무구 수가 데이터에서 계산한 수와 같은지, 세력 표가 있는지
  test("도감에서 무구와 모든 계열의 세력을 봅니다 @mobile", async ({ page }) => {
    await page.goto("/#/codex");
    await page.getByRole("tab", { name: "무구", exact: true }).click();
    await expect(page.getByRole("heading", { name: "묠니르" })).toBeVisible();
    await expect(page.locator(".codex__arms > li")).toHaveCount(ARMAMENT_COUNT);
    // Ark 유물의 이야기와 대가는 따로 받아 채웁니다.
    await expect(page.locator(".codex__arms .armament__price").first()).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("tab", { name: "세력", exact: true }).click();
    await expect(page.getByRole("table", { name: /세력/ })).toBeVisible();
    await expect(page.getByRole("rowheader", { name: "한국 신화" })).toBeVisible();
    await expectAccessible(page);
  });
});

// 전장
test.describe("전장", () => {
  // 지도와 전투 화면에 전장이 보이는지
  test("지도에 이 장의 전장과 효과가 보이고, 전투 머리에도 전장이 나옵니다 @mobile", async ({ page }) => {
    await startRun(page);
    const field = page.getByRole("region", { name: "이 장의 전장" });
    await expect(field).toContainText("전장 · 성역");
    await expect(field.getByRole("heading", { level: 2 })).toBeVisible();
    await expectAccessible(page);
    await page.locator("[data-action='enter']").first().click();
    await expect(page.locator(".battle__field")).toContainText("전장 · ");
  });

  // 영역마다 제목(h2)이 있고 그 아래 전장 이름(h3)이 있는지(제목의 단계가 건너뛰지 않음)
  test("도감의 전장 탭에서 성역·신역·아우터 유니버스와 이차원을 봅니다", async ({ page }) => {
    await page.goto("/#/codex");
    await page.getByRole("tab", { name: "전장", exact: true }).click();
    for (const name of [/1장 · 성역/, /2장 · 신역/, /3장 · 아우터 유니버스/, /이차원/]) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    await expect(page.getByRole("heading", { level: 3, name: "발할라" })).toBeVisible();
    await expectAccessible(page);
  });
});

// 장착
test.describe("장착", () => {
  // 덱에 오딘과 슬레이프니르를 넣어 두고, 끼우면 결속 이름이 보이고 무구 버튼이 눌림 상태가 됩니다.
  test("지도에서 장착 화면을 열어 카드에 무구와 탈것을 끼웁니다 @mobile", async ({ page }) => {
    await startRun(page);
    // 오딘과 슬레이프니르를 덱에 넣고 시작합니다.
    await page.evaluate(() => {
      const run = JSON.parse(localStorage.getItem("zero:run"));
      run.deck.push({ uid: "e2e-odin", id: "odin", up: false }, { uid: "e2e-sleipnir", id: "sleipnir", up: false });
      localStorage.setItem("zero:run", JSON.stringify(run));
    });
    await page.reload();
    await page.getByRole("button", { name: /장착하기/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "장착" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: /^오딘 / }).click();
    await page.locator("[data-action='equip-partner']").filter({ hasText: "슬레이프니르" }).click();
    await expect(page.getByText(/아홉 세계를 달리는 여덟 다리/).first()).toBeVisible();
    const arm = page.locator("[data-action='equip-arm']").first();
    await arm.click();
    await expect(arm).toHaveAttribute("aria-pressed", "true");
    await expectAccessible(page);
    await page.getByRole("button", { name: "지도로 돌아가기" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /1장/ })).toBeVisible();
  });
});

// 2인 듀얼
test.describe("2인 듀얼", () => {
  // 클래스 고르기 → 넘기기 화면 → 패 펼치기 → 카드 내기 → 차례 넘기기 → 새로 고침 → 무구 → 다시 하기
  test("클래스를 고르고, 차례마다 넘기기 화면으로 상대의 패를 가리며 번갈아 둡니다 @mobile", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "2인 듀얼" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "2인 듀얼" })).toBeVisible();
    await page.getByLabel("클래스").first().selectOption("knight");
    await page.getByLabel("클래스").nth(1).selectOption("necromancer");
    // 셀렉트의 화살표는 직접 그려, 화살표와 오른쪽 끝 사이를 글자와 왼쪽 끝 사이와 같게 둡니다.
    const gaps = await page
      .locator(".duel__select")
      .first()
      .evaluate((wrap) => {
        const select = /** @type {HTMLSelectElement} */ (wrap.querySelector("select"));
        const icon = /** @type {SVGElement} */ (wrap.querySelector(".duel__select-icon"));
        const style = getComputedStyle(select);
        return {
          appearance: style.appearance,
          left: parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
          right: select.getBoundingClientRect().right - icon.getBoundingClientRect().right,
          pointer: getComputedStyle(icon).pointerEvents,
        };
      });
    expect(gaps.appearance).toBe("none");
    expect(gaps.pointer).toBe("none");
    expect(Math.abs(gaps.right - gaps.left)).toBeLessThan(0.5);
    await expect(page.getByText("전투가 시작되면 방어 12")).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("button", { name: "듀얼 시작" }).click();
    // 단계가 바뀌면 새 화면의 제목으로 초점이 옮겨 갑니다. (화면 낭독기가 차례를 알 수 있게)
    await expect(page.getByRole("heading", { level: 1, name: "플레이어 1의 차례" })).toBeFocused();
    // 넘기기 화면에서는 손이 보이지 않습니다.
    await expect(page.locator("[data-action='duel-card']")).toHaveCount(0);
    await expectAccessible(page);
    await page.getByRole("button", { name: /패 보기/ }).click();
    // 패는 5장이고, 무구 다섯 점 가운데 카드를 더 뽑게 하는 무구가 있으면 더 많습니다.
    await expect(page.locator("[data-action='duel-card']").nth(4)).toBeVisible();
    await expectAccessible(page);

    await page.locator("[data-action='duel-card']:not([aria-disabled='true'])").first().click();
    await page.getByRole("button", { name: "차례 끝내기" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "플레이어 2의 차례" })).toBeFocused();
    await expect(page.locator("[data-action='duel-card']")).toHaveCount(0);

    // 새로 고침해도 듀얼이 이어지고, 손을 펼친 뒤였더라도 넘기기 화면부터 다시 나옵니다.
    await page.getByRole("button", { name: /패 보기/ }).click();
    await expect(page.locator("[data-action='duel-card']").first()).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "플레이어 2의 차례" })).toBeVisible();
    await expect(page.locator("[data-action='duel-card']")).toHaveCount(0);

    // 무구: 다섯 점을 들고, 휘두르면 대기시간이 걸려 바로 다시 쓸 수 없습니다.
    await page.getByRole("button", { name: /패 보기/ }).click();
    const arms = page.getByRole("list", { name: "내 무구" }).getByRole("button");
    await expect(arms).toHaveCount(5);
    await arms.first().click();
    await expect(arms.first()).toHaveAttribute("aria-disabled", "true");
    await expectAccessible(page);

    // 새로 고침으로 이어 둔 판을 끝내고 다시 하면, 이번 판의 클래스(기사·강령술사)로 다시 시작합니다.
    await page.evaluate(() => {
      const duel = JSON.parse(localStorage.getItem("zero:duel"));
      localStorage.setItem("zero:duel", JSON.stringify({ ...duel, phase: "over", winner: 0 }));
    });
    await page.reload();
    await page.getByRole("button", { name: "같은 클래스로 다시" }).click();
    const restarted = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("zero:duel")).players.map((p) => p.classId),
    );
    expect(restarted).toEqual(["knight", "necromancer"]);
  });
});

// 망각 단계(난이도)
test.describe("망각 단계", () => {
  // 열린 단계가 없으면 여는 방법만 알리고, 기록을 고쳐 2단계까지 열면 단계를 고를 수 있습니다.
  test("이기기 전에는 열리는 방법만 알리고, 열린 단계를 골라 시작하면 괴물이 힘을 지닙니다", async ({ page }) => {
    await page.goto("/#/new");
    await expect(page.getByText("자유 도전에서 이기면 규칙이 하나씩 쌓이는 망각 단계가 열립니다.")).toBeVisible();
    await expect(page.getByRole("group", { name: "망각 단계" })).toHaveCount(0);

    // 2단계까지 열린 기록으로 다시 엽니다.
    await page.evaluate(() =>
      localStorage.setItem("zero:records", JSON.stringify({ runs: 3, wins: 2, seen: [], daily: {}, oblivion: 2 })),
    );
    await page.reload();
    const levels = page.getByRole("group", { name: "망각 단계" });
    await expect(levels.getByRole("button")).toHaveCount(3);
    // 고르지 않았으면 열린 단계 가운데 가장 높은 단계입니다.
    await expect(levels.getByRole("button", { name: "망각 2" })).toHaveAttribute("aria-pressed", "true");
    await levels.getByRole("button", { name: "망각 1" }).click();
    await expect(levels.getByRole("button", { name: "망각 1" })).toHaveAttribute("aria-pressed", "true");
    await levels.getByRole("button", { name: "망각 2" }).click();
    await expect(page.getByText("모든 괴물이 힘 1을 지니고 싸움을 시작합니다.")).toBeVisible();
    await expectAccessible(page);

    await page
      .getByRole("button", { name: /로 시작$/ })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: /1장/ })).toBeVisible();
    await expect(page.locator(".map__stats")).toContainText("2단계");
    await page.locator("[data-action='enter']").first().click();
    await expect(page.locator(".enemy .status--strength").first()).toContainText("힘 1");

    // 오늘의 신화에서는 고르지 않습니다.
    await page.goto("/#/new/daily");
    await expect(page.getByRole("group", { name: "망각 단계" })).toHaveCount(0);
  });
});

// 히든 카드와 히든 사건
test.describe("히든", () => {
  // 판을 히든 사건 단계로 고쳐 들어가, 선택하면 유신과 영혼의 검을 얻고 도감에 남는지
  test("붉은 방에서 유신과 영혼의 검을 얻고, 도감에 히든으로 남습니다", async ({ page }) => {
    await startRun(page);
    await page.evaluate(() => {
      const run = JSON.parse(localStorage.getItem("zero:run"));
      localStorage.setItem("zero:run", JSON.stringify({ ...run, phase: "event", event: "crimson" }));
    });
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "붉은 방" })).toBeVisible();
    await expect(page.getByRole("img", { name: /허리에 손을 얹은 유신/ })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: /사내와 함께 간다/ }).click();
    await expect(page.getByRole("heading", { name: "무구 2" })).toBeVisible();
    await expect(page.getByText("유신이 영혼의 검을 들고 덱에 들어왔습니다.").first()).toBeVisible();

    await page.goto("/#/codex");
    await expect(page.getByRole("heading", { name: "히든" })).toBeVisible();
    await page.getByRole("button", { name: /^유신 / }).click();
    const dialog = page.getByRole("dialog", { name: "유신" });
    await expect(dialog.getByRole("heading", { name: "영혼의 검" })).toBeVisible();
    await expectAccessible(page, "dialog");
  });

  // 찾기로 히든 카드가 나오는지
  test("도감에서 유신을 찾으면 히든 카드로 보여 줍니다", async ({ page }) => {
    await page.goto("/#/codex");
    await page.getByLabel("이름·영역으로 찾기").fill("유신");
    await expect(page.getByRole("status").filter({ hasText: "히든 1장" })).toBeVisible();
    await expect(page.getByText("맞는 카드가 없습니다")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^유신 / })).toBeVisible();
  });

  // 키보드 단축키: 도감 어디서든 / 키로 찾기 칸에 갑니다.
  test("도감에서 / 키를 누르면 찾기 칸으로 초점이 가고, 다른 탭에서는 카드 탭을 열어 줍니다", async ({ page }) => {
    await page.goto("/#/codex");
    const search = page.getByLabel("이름·영역으로 찾기");
    await expect(search).toBeVisible();
    await page.keyboard.press("/");
    await expect(search).toBeFocused();
    // 찾기 칸 안에서는 / 도 글자로 들어가야 합니다(단축키가 입력을 가로채지 않음).
    await page.keyboard.type("a/b");
    await expect(search).toHaveValue("a/b");

    // 찾기 칸이 없는 탭(괴물)에서 누르면 카드 탭으로 돌아와 찾기 칸에 섭니다.
    await page.getByRole("tab", { name: /괴물/ }).click();
    await expect(search).toHaveCount(0);
    await page.keyboard.press("/");
    await expect(page.getByLabel("이름·영역으로 찾기")).toBeFocused();
  });

  // 히든으로 시작하기를 끌 수 있고, 오늘의 신화에는 그 선택이 없습니다.
  test("유신 없이 시작할 수도 있고, 오늘의 신화에서는 고를 수 없습니다", async ({ page }) => {
    await page.goto("/#/new");
    const toggle = page.getByRole("button", { name: "히든 캐릭터 유신과 함께 시작" });
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await page
      .getByRole("button", { name: /로 시작$/ })
      .first()
      .click();
    await expect(page.getByRole("button", { name: "덱 11장" })).toBeVisible();
    await page.goto("/#/new/daily");
    await expect(page.getByRole("button", { name: "히든 캐릭터 유신과 함께 시작" })).toHaveCount(0);
  });
});

// 오늘의 신화와 서가 복원
test.describe("오늘의 신화와 서가 복원", () => {
  // 시작만 해도 길잡이 신 둘이 서가에 기록됩니다.
  test("오늘의 신화로 시작하면 길잡이 신화의 신 둘이 서가에 복원됩니다", async ({ page }) => {
    await page.goto("/#/new/daily");
    await expect(page.getByRole("heading", { level: 1, name: /오늘의 신화 · \d+월 \d+일/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "다른 신화 셋 보기" })).toHaveCount(0);
    await expectAccessible(page);
    await page
      .getByRole("button", { name: /로 시작$/ })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: /1장/ })).toBeVisible();

    await page.goto("/#/codex");
    await expect(page.getByText(/서가 복원 2 \/ \d+/)).toBeVisible();
    await page.getByRole("button", { name: "복원한 신만" }).click();
    await expect(page.getByText(/\d+장 가운데 2장/)).toBeVisible();
    await expect(page.locator(".card__badge")).toHaveCount(2);
  });

  // 결과 화면: 새로 복원한 신과 결과 복사하기. 클립보드를 쓰려면 권한을 허용해야 합니다(context.grantPermissions).
  test("판이 끝나면 새로 복원한 신을 보여 주고 결과를 복사합니다", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/#/new/daily");
    await page
      .getByRole("button", { name: /로 시작$/ })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: /1장/ })).toBeVisible();
    await page.evaluate(() => {
      const run = JSON.parse(localStorage.getItem("zero:run"));
      localStorage.setItem(
        "zero:run",
        JSON.stringify({ ...run, phase: "defeat", stats: { ...run.stats, defeatedBy: "kappa" } }),
      );
    });
    await page.goto("/#/run");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "기록이 지워졌습니다" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "이번 판에 새로 복원한 신 2명" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "결과 복사하기" }).click();
    await expect(page.getByRole("status").filter({ hasText: "결과를 복사했습니다." })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("ZERO 오늘의 신화");
  });
});

// 도감
test.describe("도감", () => {
  // 관장 영역으로 찾고, 카드 상세에서 Ark로 가는 링크와 계보를 봅니다.
  test("영역으로 찾고 카드 상세에서 Ark로 이어집니다 @mobile", async ({ page }) => {
    await page.goto("/#/codex");
    await expect(page.getByRole("status").filter({ hasText: /(\d+)장 가운데 \1장/ })).toBeVisible();
    await page.getByLabel("이름·영역으로 찾기").fill("번개");
    await expect(page.getByText(/\d+장 가운데 \d+장/)).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("button", { name: /^제우스 / }).click();
    const dialog = page.getByRole("dialog", { name: "제우스" });
    await expect(dialog.getByRole("link", { name: /Ark에서 제우스 읽기/ })).toHaveAttribute(
      "href",
      "https://ark-ryushin01.ryushin01.workers.dev/figures/zeus",
    );
    // Ark의 계보(따로 받음)에서 부모·자녀를 채웁니다.
    await expect(dialog.getByRole("definition").filter({ hasText: "크로노스" })).toBeVisible();
    await expect(dialog.getByText("계보 출전")).toBeVisible();
    await expectAccessible(page, "dialog");
  });

  // 계보는 <details>로 접혀 있다가 펼쳐지고, 이름을 누르면 그 인물의 카드 상세가 열립니다.
  test("계보 탭에서 계열을 펼쳐 보고, 이름을 눌러 그 인물의 카드를 봅니다 @mobile", async ({ page }) => {
    await page.goto("/#/codex");
    await page.getByRole("tab", { name: "계보", exact: true }).click();
    const greek = page.locator("details.kin").filter({ has: page.locator("summary", { hasText: /^그리스 신화$/ }) });
    await greek.locator("summary").click();
    await expect(greek.getByText(/^출전: /)).toBeVisible();
    await expectAccessible(page);
    await greek.getByRole("button", { name: "아테나", exact: true }).first().click();
    const dialog = page.getByRole("dialog", { name: "아테나" });
    await expect(dialog.getByRole("definition").filter({ hasText: "제우스" }).first()).toBeVisible();
    await expectAccessible(page, "dialog");
  });

  // 탭의 키보드 규칙(WAI-ARIA): 화살표·Home·End로 탭을 옮기고, Tab 키는 고른 탭 하나에만 들릅니다.
  test("도감 구분은 탭이라 화살표·Home·End로 옮기고, 고른 탭만 Tab 키로 들어갑니다", async ({ page }) => {
    await page.goto("/#/codex");
    const tablist = page.getByRole("tablist", { name: "도감 구분" });
    const cards = tablist.getByRole("tab", { name: "신과 영웅" });
    await expect(cards).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel", { name: "신과 영웅" })).toBeVisible();
    await cards.focus();
    await page.keyboard.press("ArrowRight");
    const enemies = tablist.getByRole("tab", { name: "괴물" });
    await expect(enemies).toBeFocused();
    await expect(enemies).toHaveAttribute("aria-selected", "true");
    await expect(cards).toHaveAttribute("aria-selected", "false");
    await expect(page.getByRole("tabpanel", { name: "괴물" })).toBeVisible();
    await expect(page.getByRole("tabpanel", { name: "신과 영웅" })).toBeHidden();
    await expect(tablist.locator("[role='tab'][tabindex='0']")).toHaveCount(1);
    await page.keyboard.press("End");
    await expect(tablist.getByRole("tab", { name: "계보" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(cards).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Home");
    await expect(cards).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".codex__cards > li:not([hidden])").first()).toBeVisible();
    await expectAccessible(page);
  });

  // 카드가 많아 앞의 몇십 장만 그리고, 끝에 다가가거나 「카드 더 보기」를 누르면 더 붙입니다.
  test("신과 영웅은 앞부분만 그리고, 끝까지 내리거나 더 보기를 누르면 이어 붙입니다", async ({ page }) => {
    test.slow(); // 열 묶음 가까이 이어 붙이므로 느린 기계에서 시간이 걸립니다.
    await page.goto("/#/codex");
    const list = page.locator(".codex__cards").first(); // 신과 영웅 카드 목록(히든 목록이 뒤에 또 있어 첫 번째)
    const more = page.getByRole("button", { name: /^카드 더 보기 \(남은 \d+장\)$/ });
    await expect(more).toBeVisible();
    const first = await list.locator("> li").count(); // 처음에 그린 카드 수
    expect(first).toBeLessThan(100); // 475장 전부가 아니라 앞부분만
    // 키보드로 누르면 한 묶음이 더 붙습니다.
    await more.focus(); // 마우스 없이 초점만 옮겨
    await page.keyboard.press("Enter");
    await expect.poll(() => list.locator("> li").count()).toBeGreaterThan(first);
    // 끝까지 내리면 저절로 계속 붙어, 결국 모든 카드가 나오고 더 보기는 사라집니다.
    await expect
      .poll(
        async () => {
          // 휠 대신 직접 맨 아래로 내려, 느린 기계에서도 관찰자가 단추를 보게 함
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          return more.isVisible(); // 다 붙으면 단추가 사라져 false
        },
        { timeout: 60000 }, // 열 번 가까이 이어 붙이는 시간
      )
      .toBe(false);
    // 「N장 가운데 …」 문구에서 맞는 카드 수를 읽어 DOM 항목 수와 맞춰 봄
    const total = Number((await page.locator(".codex__count").textContent())?.match(/(\d+)장 가운데/)?.[1]);
    await expect(list.locator("> li")).toHaveCount(total);
    // 찾으면 맞는 카드만 남고, 지우면 다시 앞부분부터 그립니다.
    await page.getByLabel("이름·영역으로 찾기").fill("제우스");
    await expect(page.getByRole("button", { name: /^제우스 / })).toBeVisible();
    await expect(more).toBeHidden();
    await page.getByLabel("이름·영역으로 찾기").fill("");
    await expect(more).toBeVisible();
    await expectAccessible(page);
  });

  // 나머지 탭
  test("괴물과 유물 목록을 봅니다", async ({ page }) => {
    await page.goto("/#/codex");
    await page.getByRole("tab", { name: "괴물" }).click();
    await expect(page.getByRole("heading", { name: /히드라/ })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("tab", { name: "유물" }).click();
    await expect(page.getByRole("heading", { name: "아리아드네의 실" })).toBeVisible();
  });
});

// 알림 영역은 내용이 바뀌기 전에 이미 문서에 있어야 낭독기가 읽습니다. role="status"에는 aria-live가 이미 들어 있어 겹쳐 쓰지 않습니다.
test("화면 낭독기 알림 영역은 처음부터 있고, role=status와 겹치는 aria-live를 쓰지 않습니다", async ({ page }) => {
  await page.goto("/");
  const region = page.locator("[data-announcer]");
  await expect(region).toHaveCount(1);
  await expect(region).toHaveAttribute("role", "status");
  expect(await region.getAttribute("aria-live")).toBeNull();
});

// 기록 내보내기 → 새 브라우저(빈 저장소)에서 가져오기
test("기록을 파일로 저장하고, 새 브라우저에서 불러옵니다", async ({ page, browser }) => {
  await page.goto("/#/guide");
  await page.evaluate(() =>
    localStorage.setItem(
      "zero:records",
      JSON.stringify({ runs: 5, wins: 2, bestFloor: 20, seen: ["zeus", "odin", "thor"], daily: {}, oblivion: 2 }),
    ),
  );
  await page.reload();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "기록 파일로 저장" }).click();
  const file = await (await download).path();
  await expect(page.locator("[data-announcer]")).toContainText("기록을 파일로 저장했습니다.");

  // 기록이 없는 새 브라우저에서 불러옵니다.
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto("/#/guide");
  await expect(other.getByText(/지금까지 0판/)).toBeVisible();
  other.once("dialog", (dialog) => dialog.accept());
  const chooser = other.waitForEvent("filechooser");
  await other.getByRole("button", { name: "기록 불러오기" }).click();
  await (await chooser).setFiles(file);
  await expect(other.locator("[data-announcer]")).toContainText("기록을 불러왔습니다.");
  await expect(other.getByText(/지금까지 5판, 승리 2, 서가 복원 3명/)).toBeVisible();
  expect(await other.evaluate(() => JSON.parse(localStorage.getItem("zero:records") ?? "{}").oblivion)).toBe(2);
  await fresh.close();
});

// 웹 앱 매니페스트와 아이콘이 200으로 받아지는지(request: 페이지 없이 주소만 요청하는 도구)
test("홈 화면에 설치할 수 있는 매니페스트와 아이콘이 있습니다", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator("link[rel='manifest']").getAttribute("href");
  const manifest = await (await request.get(href ?? "")).json();
  expect(manifest).toMatchObject({ short_name: "ZERO", display: "standalone", start_url: "/", lang: "ko" });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
});

// 도움말 화면의 axe
test("도움말이 접근성 검사를 통과합니다 @mobile", async ({ page }) => {
  await page.goto("/#/guide");
  await expect(page.getByRole("heading", { level: 1, name: "도움말" })).toBeVisible();
  await expect(page.getByRole("table", { name: /계열별 효과/ })).toBeVisible();
  await expectAccessible(page);
});

// 휴대폰에서 가로 스크롤이 생기지 않는지: 문서의 폭(scrollWidth)이 화면 폭보다 넓으면 무언가 넘친 것입니다.
test.describe("모바일 @mobile", () => {
  for (const path of ["/", "/#/new", "/#/codex", "/#/guide"]) {
    test(`${path}에서 가로 스크롤이 없습니다 @mobile`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("전투 화면에서 가로 스크롤이 없습니다 @mobile", async ({ page }) => {
    await startRun(page);
    await page.locator("[data-action='enter']").first().click();
    await expect(page.getByRole("button", { name: "턴 끝내기" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expectAccessible(page);
  });
});

// 같은 배포의 /storybook/이 열리는지
test("빌드에 함께 들어간 Storybook이 열립니다", async ({ page }) => {
  const response = await page.goto("/storybook/index.html");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Storybook/);
});
