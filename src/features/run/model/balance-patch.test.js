// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * 편집 → 게임 반영: 백오피스가 브라우저 저장소(zero:balance)에 둔 패치를 게임이 처음 읽을 때 덮는지 봅니다.
 * 모듈이 처음 읽힐 때 패치를 정하므로, 저장소를 채운 뒤 모듈을 새로 읽습니다.
 */
async function loadGameWith(patch) {
  localStorage.setItem("zero:balance", JSON.stringify({ kind: "zero-balance", version: 1, ...patch }));
  vi.resetModules();
  const [card, armament, enemy, battlefield, run] = await Promise.all([
    import("#entities/card/index.js"),
    import("#entities/armament/index.js"),
    import("#entities/enemy/index.js"),
    import("#entities/battlefield/index.js"),
    import("./daily.js"),
  ]);
  return { card, armament, enemy, battlefield, run };
}

afterEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe("백오피스 패치를 게임에 반영", () => {
  it("카드의 비용·효과를 바꾸고, 숨긴 카드는 보상 목록에서 빼되 저장된 판은 이어 합니다", async () => {
    const { card } = await loadGameWith({
      cards: {
        zeus: { cost: 1, effects: [{ op: "block", value: 9 }] },
        athena: { released: false },
      },
    });
    expect(card.getCard("zeus")).toMatchObject({ cost: 1, effects: [{ op: "block", value: 9 }], type: "power" });
    expect(card.FIGURE_CARDS.some((c) => c.id === "athena")).toBe(false);
    expect(card.hasCard("athena")).toBe(true);
    expect(card.BASE_FIGURE_CARDS.find((c) => c.id === "zeus")?.cost).toBe(2);
  });

  it("무구·괴물 체력·전장·보스 후보·오늘의 신화 시드를 바꿉니다", async () => {
    const { armament, enemy, battlefield, run } = await loadGameWith({
      armaments: { mjolnir: { cost: 0, cooldown: 5, released: false } },
      enemies: { hydra: { hp: [10, 12] } },
      battlefields: { avalon: { value: 9 } },
      bosses: { 1: ["humbaba"] },
      daily: { "2026-11-27": { seed: 1234 } },
    });
    expect(armament.getArmament("mjolnir")).toMatchObject({ cost: 0, cooldown: 5 });
    expect(armament.ARMAMENTS.some((a) => a.id === "mjolnir")).toBe(false);
    expect(enemy.getEnemy("hydra").hp).toEqual([10, 12]);
    expect(enemy.ENCOUNTERS[1].boss).toEqual([["humbaba"]]);
    expect(battlefield.getBattlefield("avalon").value).toBe(9);
    expect(run.dailySeed("2026-11-27")).toBe(1234);
    expect(run.dailySeed("2026-11-28")).toBe(run.baseDailySeed("2026-11-28"));
  });

  it("망가진 저장 값은 무시하고 원래 수치로 돌아갑니다", async () => {
    localStorage.setItem("zero:balance", "{not json");
    vi.resetModules();
    const card = await import("#entities/card/index.js");
    expect(card.getCard("zeus").cost).toBe(2);
  });
});
