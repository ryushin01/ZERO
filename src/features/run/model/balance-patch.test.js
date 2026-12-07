// @vitest-environment jsdom
// 편집 → 게임 반영: 백오피스가 브라우저 저장소(zero:balance)에 둔 패치를 게임이 처음 읽을 때 덮는지 봅니다.
// 게임의 엔티티 모듈은 "처음 읽힐 때 한 번" 패치를 읽어 카드·무구 목록을 만듭니다.
// 그래서 테스트는 저장소를 채운 뒤 모듈을 "새로" 읽어야 합니다(vi.resetModules: 이미 읽은 모듈을 잊게 함).
import { afterEach, describe, expect, it, vi } from "vitest";

// 패치를 저장소에 넣고 게임 모듈들을 새로 불러옵니다. 위쪽의 정적 import 대신 여기서 동적 import를 쓰는 까닭입니다.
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

// 테스트마다 저장소와 모듈 기억을 비워, 다음 테스트(와 다른 파일)가 패치의 영향을 받지 않게 합니다.
afterEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe("백오피스 패치를 게임에 반영", () => {
  // 제우스의 비용·효과를 바꾸고 아테나를 숨깁니다. 숨긴 카드는 목록(FIGURE_CARDS)에서 빠지지만
  // hasCard는 참이라 그 카드가 든 저장된 판은 이어 둘 수 있습니다. BASE_*는 패치 전의 원래 값입니다(백오피스가 "원래 값"을 보여 줌).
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

  // 나머지 종류도 반영되는지. 날짜를 정해 준 오늘의 신화만 시드가 바뀌고, 다른 날은 원래 시드입니다.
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

  // 저장소의 값이 JSON이 아니어도 게임은 원래 수치로 뜹니다.
  it("망가진 저장 값은 무시하고 원래 수치로 돌아갑니다", async () => {
    localStorage.setItem("zero:balance", "{not json");
    vi.resetModules();
    const card = await import("#entities/card/index.js");
    expect(card.getCard("zeus").cost).toBe(2);
  });
});
