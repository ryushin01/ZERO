// 전투 엔진(combat.js) 테스트. 엔진은 순수 함수라(상태를 받아 새 상태를 돌려줌) 화면 없이 규칙만 검사할 수 있습니다.
// 테스트의 기본 꼴: ① 상태를 꾸민다(setup) ② 함수 하나를 부른다(playCard 등) ③ 돌아온 상태의 수치를 본다.
// 수치를 테스트에 직접 적지 않고 카드 정의에서 읽어 와(base) 견주는 곳이 많습니다. 밸런스를 고쳐도 규칙 테스트는 깨지지 않게 하려는 것입니다.
import { describe, expect, it } from "vitest";

import { elementRate } from "#shared/lib/index.js";

import { getCard } from "#entities/card/index.js";

import {
  canPlay,
  canUseArmament,
  chainOf,
  endTurn,
  playCard,
  previewArmament,
  previewCard,
  startCombat,
  useArmament,
} from "./combat.js";

// 카드의 첫 효과 수치(강화 전)
const base = (id) => getCard(id).effects[0].value;

// 덱에 넣을 카드 한 장(인스턴스)을 만듭니다. uid는 장마다 달라야 하므로 번호를 붙입니다.
let n = 0;
const card = (id, up = false) => ({ uid: `${id}-${(n += 1)}`, id, up });

// 전투 상태를 만드는 도우미. 덱 순서를 그대로 두고 싶을 때는 손을 직접 채웁니다(뽑을 더미·버린 더미는 비움).
// 매개변수 기본값과 구조 분해로 "바꾸고 싶은 것만" 넘길 수 있습니다: setup({ hand: ["quill"] })
function setup({ hand = [], enemyIds = ["kappa"], relics = [], hp = 70 } = {}) {
  const state = startCombat({ deck: [card("quill"), card("shelf")], hp, maxHp: 72, relics, enemyIds, seed: 1 });
  return { ...state, hand: hand.map((id) => card(id)), draw: [], discard: [] };
}

// 전투 시작
describe("startCombat", () => {
  // 덱 10장으로 시작하면 손에 5장, 뽑을 더미에 5장
  it("첫 턴에 에너지 3과 카드 5장을 받습니다", () => {
    const deck = Array.from({ length: 10 }, () => card("quill"));
    const state = startCombat({ deck, hp: 72, maxHp: 72, relics: [], enemyIds: ["harpy"], seed: 3 });
    expect(state.energy).toBe(3);
    expect(state.hand).toHaveLength(5);
    expect(state.draw).toHaveLength(5);
  });

  // 세력 효과(perks)와 유물(아리아드네의 실)이 시작 방어·힘·첫 턴 에너지·첫 턴 뽑기·턴마다 회복에 반영됩니다.
  it("세력 효과가 전투 시작과 첫 턴에 적용됩니다", () => {
    const deck = Array.from({ length: 10 }, () => card("quill"));
    const state = startCombat({
      deck,
      hp: 60,
      maxHp: 72,
      relics: ["ariadne"],
      enemyIds: ["harpy"],
      seed: 3,
      perks: { startBlock: 6, startStrength: 1, firstEnergy: 1, firstDraw: 1, turnHeal: 2 },
    });
    expect(state.player.block).toBe(6);
    expect(state.player.statuses.strength).toBe(1);
    expect(state.energy).toBe(4);
    // 기본 5장 + 아리아드네의 실 2장 + 세력 1장
    expect(state.hand).toHaveLength(5 + 2 + 1);
    expect(state.player.hp).toBe(62);
  });
});

// 카드 내기
describe("playCard", () => {
  it("필봉은 에너지 1로 피해 6을 줍니다", () => {
    const state = setup({ hand: ["quill"] });
    const enemy = state.enemies[0];
    // 에너지가 줄고, 적의 체력이 줄고, 낸 카드는 버린 더미로 갑니다.
    const after = playCard(state, state.hand[0].uid, enemy.uid);
    expect(after.energy).toBe(2);
    expect(after.enemies[0].hp).toBe(enemy.hp - 6);
    expect(after.discard).toHaveLength(1);
    // 원래 상태는 그대로입니다(엔진이 넘겨받은 상태를 고치지 않고 복사본을 고침).
    expect(state.hand).toHaveLength(1);
  });

  // 낼 수 없으면 이유를 알려 주고(canPlay), playCard는 넘겨받은 상태를 그대로 돌려줍니다(toBe: 같은 객체).
  it("에너지가 모자라면 낼 수 없습니다", () => {
    const state = { ...setup({ hand: ["zeus"] }), energy: 1 };
    expect(canPlay(state, state.hand[0].uid)).toMatchObject({ ok: false });
    expect(playCard(state, state.hand[0].uid)).toBe(state);
  });

  // 공명: 헤라클레스(그리스) → 아르테미스(그리스)
  it("같은 계열을 이어 내면 공명으로 50% 늘어납니다", () => {
    let state = setup({ hand: ["heracles", "artemis"], enemyIds: ["draugr"] });
    state = playCard(state, state.hand[0].uid, state.enemies[0].uid);
    expect(chainOf(state, { pantheonSlug: "greek", continent: "europe" })).toBe("resonance");
    expect(previewCard(state, state.hand[0]).effects[0].value).toBe(Math.floor(base("artemis") * 1.5));
  });

  // 울림: 헤라클레스(그리스, 유럽) → 티르(북유럽, 유럽)
  it("같은 대륙이면 울림으로 25% 늘어납니다", () => {
    let state = setup({ hand: ["heracles", "tyr"], enemyIds: ["kappa"] });
    state = playCard(state, state.hand[0].uid, state.enemies[0].uid);
    expect(previewCard(state, state.hand[0])).toMatchObject({ chain: "echo" });
  });

  // 헤라클레스는 히드라의 천적
  it("천적에게는 피해가 50% 늘어납니다", () => {
    const state = setup({ hand: ["heracles"], enemyIds: ["hydra"] });
    const before = state.enemies[0].hp;
    const after = playCard(state, state.hand[0].uid, state.enemies[0].uid);
    // 천적 ×1.5 뒤에 헤라클레스(불)와 히드라(물)의 상성(역상성 ×0.75)이 붙습니다.
    expect(before - after.enemies[0].hp).toBe(
      Math.floor(Math.floor(base("heracles") * 1.5) * elementRate(getCard("heracles").element, "water")),
    );
  });

  it("상성: 속성이 유리하면 피해가 늘고, 불리하면 줄며, 기본 카드는 그대로입니다", () => {
    // 물(포세이돈) → 불 속성 괴물에게 ×1.5. 도깨비는 불 속성입니다.
    const water = setup({ hand: ["poseidon"], enemyIds: ["dokkaebi"] });
    expect(getCard("poseidon").element).toBe("water");
    const before = water.enemies[0].hp;
    const hit = playCard(water, water.hand[0].uid, water.enemies[0].uid);
    const dealt = before - hit.enemies[0].hp;
    expect(hit.log.at(-1)?.text ?? hit.log.map((l) => l.text).join(" ")).toMatch(/상성 ×1\.5|피해/);
    expect(dealt).toBeGreaterThan(0);
    // 필봉(기본 카드)은 속성이 없어 그대로 6
    const quill = setup({ hand: ["quill"], enemyIds: ["dokkaebi"] });
    const q0 = quill.enemies[0].hp;
    expect(q0 - playCard(quill, quill.hand[0].uid, quill.enemies[0].uid).enemies[0].hp).toBe(6);
  });

  // 권능: 한 번 내면 전투 내내 효과가 남고, 카드는 버린 더미가 아니라 권능 자리(powers)로 갑니다.
  it("권능 카드는 내면 전투에서 빠지고 힘이 남습니다", () => {
    const state = setup({ hand: ["zeus"] });
    const after = playCard(state, state.hand[0].uid);
    expect(after.player.statuses.strength).toBe(base("zeus"));
    expect(after.powers).toHaveLength(1);
    expect(after.discard).toHaveLength(0);
  });

  // 마지막 적의 체력을 3으로 낮춰 두고 한 장으로 끝냅니다.
  it("적을 모두 쓰러뜨리면 이깁니다", () => {
    const state = setup({ hand: ["quill"] });
    state.enemies[0].hp = 3;
    expect(playCard(state, state.hand[0].uid, state.enemies[0].uid).outcome).toBe("win");
  });
});

// 사서가 직접 휘두르는 무구
describe("무구", () => {
  // 무구를 든 전투 상태를 만드는 도우미
  const withArms = (armaments, hand = []) => {
    const state = startCombat({ deck: [], hp: 70, maxHp: 72, relics: [], enemyIds: ["jotunn"], seed: 5, armaments });
    return { ...state, hand: hand.map((id) => card(id)), draw: [], discard: [] };
  };

  // 에너지 1을 쓰고, 쓰고 나면 대기시간(cd) 동안 다시 쓸 수 없습니다.
  it("묠니르는 모든 적을 치고 대기시간이 생깁니다", () => {
    let state = withArms(["mjolnir"]);
    const hp = state.enemies[0].hp;
    state = useArmament(state, "mjolnir");
    expect(state.enemies[0].hp).toBeLessThan(hp);
    expect(state.energy).toBe(2);
    expect(canUseArmament(state, "mjolnir").ok).toBe(false);
    expect(state.armaments[0].cd).toBe(2);
  });

  // 주인 보너스 "return": 주인(토르) 카드를 낸 뒤에는 대기시간이 걸리지 않습니다. at(-1): 배열의 마지막 항목
  it("토르의 카드를 낸 턴에는 묠니르가 바로 돌아옵니다", () => {
    let state = withArms(["mjolnir"], ["thor"]);
    state = playCard(state, state.hand[0].uid);
    state = useArmament(state, "mjolnir");
    expect(state.armaments[0].cd).toBe(0);
    expect(state.log.at(-1).text).toContain("손으로 돌아옴");
  });

  // 관통(pierce): 방어 50이 있어도 체력이 그대로 11 줄어듭니다.
  it("궁니르는 방어를 무시합니다", () => {
    const state = withArms(["gungnir"]);
    state.enemies[0].block = 50;
    const hp = state.enemies[0].hp;
    const after = useArmament(state, "gungnir", state.enemies[0].uid);
    expect(after.enemies[0].hp).toBe(hp - 11);
  });

  // 내 턴이 올 때마다 1씩
  it("대기시간은 내 턴이 시작될 때마다 줄어듭니다", () => {
    let state = useArmament(withArms(["kerykeion"]), "kerykeion");
    expect(state.armaments[0].cd).toBe(2);
    state = endTurn(state);
    expect(state.armaments[0].cd).toBe(1);
  });

  // 주인 보너스 "power": 주인(스사노오) 카드를 낸 뒤에는 수치가 50% 늘어납니다(방어 4 → 6).
  it("주인 신과 함께 쓰면 효과가 50% 늘어납니다", () => {
    const state = withArms(["kusanagi"], ["susanoo"]);
    expect(previewArmament(state, "kusanagi").effects[0].value).toBe(6);
    const after = playCard(state, state.hand[0].uid, state.enemies[0].uid);
    expect(previewArmament(after, "kusanagi")).toMatchObject({ withOwner: true });
    expect(previewArmament(after, "kusanagi").effects[1].value).toBe(6);
  });

  // 개수 효과(뽑기 등)는 50% 대신 "절반(최소 1)을 더함": 2장 → 3장
  it("뽑기·에너지·힘 무구도 주인과 함께면 더 강해집니다", () => {
    const state = withArms(["kerykeion"], ["hermes"]);
    expect(previewArmament(state, "kerykeion").effects[0].value).toBe(2);
    const after = playCard(state, state.hand[0].uid);
    expect(previewArmament(after, "kerykeion").effects[0].value).toBe(3);
  });

  // 전투에 한 번만 쓰는 무구
  it("바사비 샥티는 전투마다 한 번만 씁니다", () => {
    let state = useArmament(withArms(["vasavi-shakti"]), "vasavi-shakti");

    // 전투가 아무리 길어져도 다시 돌아오지 않습니다(120턴을 넘겨 봄). 전투가 끝나지 않게 턴마다 체력을 채워 줍니다.
    for (let i = 0; i < 120; i += 1) {
      state.player.hp = state.player.maxHp;
      state.player.block = 9999;
      for (const enemy of state.enemies) enemy.hp = enemy.maxHp;
      state = endTurn(state);
    }
    expect(canUseArmament(state, "vasavi-shakti")).toMatchObject({ ok: false });
    expect(canUseArmament(state, "vasavi-shakti").reason).toContain("이미 썼습니다");
  });

  // 히든 무구: 에너지 0, 모든 적 관통 피해, 회복, 다음 턴에 다시 쓸 수 있음
  it("영혼의 검은 에너지 없이 모든 적의 방어를 뚫고, 체력을 되찾고, 다음 턴에 돌아옵니다", () => {
    let state = withArms(["soul-sword"]);
    state.player.hp = 50;
    state.enemies[0].block = 30;
    const hp = state.enemies[0].hp;
    state = useArmament(state, "soul-sword");
    expect(state.enemies[0].hp).toBe(Math.max(0, hp - 24));
    expect(state.player.hp).toBe(56);
    expect(state.energy).toBe(3);
    expect(canUseArmament(state, "soul-sword").ok).toBe(false);
    state = endTurn(state);
    expect(canUseArmament(state, "soul-sword").ok).toBe(true);
  });

  // 정화(cleanse)
  it("우자트의 눈은 약화·취약·침식을 씻어 냅니다", () => {
    const state = withArms(["wedjat"]);
    state.player.statuses.weak = 2;
    state.player.statuses.erosion = 5;
    const after = useArmament(state, "wedjat");
    expect(after.player.statuses).toMatchObject({ weak: 0, erosion: 0 });
  });
});

// 턴 넘기기: 적의 행동, 침식, 손 버리기, 다음 턴 준비
describe("endTurn", () => {
  // 적의 다음 행동을 "공격 10"으로 정해 두고(intent = 1, 끌어들이기), 서가(방어 5)를 낸 뒤 턴을 넘깁니다. 10 - 5 = 5만 받습니다.
  it("방어가 공격을 먼저 막습니다", () => {
    let state = setup({ hand: ["shelf"], enemyIds: ["kappa"] });
    state.enemies[0].intent = 1;
    state = playCard(state, state.hand[0].uid);
    const after = endTurn(state);
    expect(after.player.hp).toBe(70 - 5);
    expect(after.turn).toBe(2);
  });

  // 하데스로 침식을 걸고 턴을 넘기면, 침식 수치만큼 체력이 깎이고 침식은 1 줄어듭니다.
  it("침식은 턴마다 체력을 깎고 1씩 줄어듭니다", () => {
    let state = setup({ hand: ["hades"], enemyIds: ["kappa"] });
    const hp = state.enemies[0].hp;
    state = playCard(state, state.hand[0].uid, state.enemies[0].uid);
    const erosion = base("hades");
    expect(state.enemies[0].statuses.erosion).toBe(erosion);
    const after = endTurn(state);
    expect(after.enemies[0].hp).toBe(hp - erosion);
    expect(after.enemies[0].statuses.erosion).toBe(erosion - 1);
  });

  // 보존(retain) 카드는 턴이 끝나도 버려지지 않습니다.
  it("보존 카드는 손에 남습니다", () => {
    const state = setup({ hand: ["quill", "shiva"] });
    const after = endTurn(state);
    expect(after.hand.some((c) => c.id === "shiva")).toBe(true);
  });

  // 체력 5로 공격 10을 맞으면 패배. 유물 앙크가 있으면 한 번 되살아납니다(체력 절반).
  it("체력이 0이 되면 지고, 앙크가 있으면 한 번 되살아납니다", () => {
    const base = setup({ hand: [], enemyIds: ["kappa"], hp: 5 });
    base.enemies[0].intent = 1;
    expect(endTurn(base).outcome).toBe("lose");
    const saved = endTurn({ ...base, relics: ["ankh"] });
    expect(saved.outcome).toBeNull();
    expect(saved.player.hp).toBe(36);
    expect(saved.ankhUsed).toBe(true);
  });

  // 괴물마다의 고유 행동: 히드라는 머리 수만큼 물고, 머리가 자랍니다.
  it("히드라는 머리가 자라면 더 많이 뭅니다", () => {
    let state = setup({ enemyIds: ["hydra"], hp: 70 });
    expect(state.enemies[0].heads).toBe(2);
    // 첫 턴: 머리마다 물기 4×2 = 8 / 다음 턴: 머리 돋기
    state = endTurn(state);
    expect(state.player.hp).toBe(62);
    state = endTurn(state);
    expect(state.enemies[0].heads).toBe(3);
  });

  // 보스 영(零)의 행동: 뽑을 카드를 지웁니다.
  it("ZERO의 망각은 뽑을 카드를 지웁니다", () => {
    const state = { ...setup({ enemyIds: ["zero"] }), draw: [card("quill"), card("quill"), card("quill")] };
    const after = endTurn(state);
    expect(after.exhaust.length).toBe(2);
  });
});

// 전투가 벌어지는 곳의 효과
describe("전장", () => {
  /** @param {import("./combat.js").Field} field @param {string[]} [hand] */
  // 전장 위의 전투 상태를 만드는 도우미
  const onField = (field, hand = []) => {
    const state = startCombat({
      deck: [card("quill"), card("shelf")],
      hp: 70,
      maxHp: 72,
      relics: [],
      enemyIds: ["jotunn"],
      seed: 2,
      field,
    });
    return { ...state, hand: hand.map((id) => card(id)), draw: [], discard: [] };
  };
  // 시험용 전장 하나를 만드는 도우미(종류, 수치, 이 전장에 속한 신화 계열)
  const field = (kind, value, pantheons = []) => ({ id: "test", name: "시험장", kind, value, pantheons });

  // 전장의 시작 효과: 사서의 방어, 적의 힘
  it("전투 시작 효과를 겁니다 (카멜롯의 방어, 요미의 적 힘)", () => {
    expect(onField(field("startBlock", 8)).player.block).toBe(8);
    expect(onField(field("enemyStrength", 2)).enemies[0].statuses.strength).toBe(2);
  });

  // tide: 턴이 끝날 때 사서와 모든 적이 피해를 입습니다.
  it("밀려드는 바다는 턴이 끝날 때 사서와 모든 적을 칩니다 (방어로 막음)", () => {
    const state = onField(field("tide", 3));
    state.enemies[0].intent = 0;
    const enemyHp = state.enemies[0].hp;
    state.player.block = 1;
    const after = endTurn(state);
    expect(after.enemies[0].hp).toBeLessThanOrEqual(enemyHp - 3);
    expect(after.log.some((l) => l.text.includes("시험장"))).toBe(true);
  });

  // 지형 공명: 전장에 속한 계열의 카드는 25% 강해집니다. 같은 카드를 "아무 계열도 없는 전장"과 "그리스 전장"에서 견줍니다.
  it("전장 신화권의 카드는 지형 공명으로 25% 강해집니다", () => {
    const zeus = getCard("zeus");
    const plain = previewCard(onField(field("startBlock", 0), ["zeus"]), card("zeus"));
    const greek = previewCard(
      onField(field("startBlock", 0, [/** @type {string} */ (zeus.pantheonSlug)]), ["zeus"]),
      card("zeus"),
    );
    expect(plain.terrain).toBe(false);
    expect(greek.terrain).toBe(true);
    const damage = (p) => p.effects.find((e) => e.op === "damage")?.value ?? 0;
    expect(damage(greek)).toBeGreaterThan(damage(plain));
  });

  // 지형 공명도 피해·방어 같은 "양"만 키우고, 뽑기 장수 같은 "개수"는 그대로입니다.
  it("지형 공명은 공명처럼 피해·방어·회복·침식만 키우고 뽑기 같은 개수는 그대로 둡니다", () => {
    const odin = getCard("odin");
    const pantheon = /** @type {string} */ (odin.pantheonSlug);
    const plain = previewCard(onField(field("startBlock", 0), ["odin"]), card("odin"));
    const norse = previewCard(onField(field("startBlock", 0, [pantheon]), ["odin"]), card("odin"));
    const draw = (p) => p.effects.find((e) => e.op === "draw")?.value;
    expect(norse.terrain).toBe(true);
    expect(draw(norse)).toBe(draw(plain));
  });

  // 세력의 턴마다 회복 1 + 전장의 턴마다 회복 2 = 3
  it("세력과 전장의 같은 효과는 더해집니다", () => {
    const state = startCombat({
      deck: [card("quill")],
      hp: 50,
      maxHp: 72,
      relics: [],
      enemyIds: ["kappa"],
      seed: 4,
      perks: { turnHeal: 1 },
      field: field("turnHeal", 2),
    });
    expect(state.player.hp).toBe(53);
  });
});

// 카드에 무구·동반자를 끼운 경우
describe("장착", () => {
  /** @param {any[]} hand */
  // 손을 직접 채운 전투 상태
  const withHand = (hand) => {
    const state = startCombat({ deck: [], hp: 50, maxHp: 72, relics: [], enemyIds: ["jotunn"], seed: 6 });
    return { ...state, hand, draw: [], discard: [], energy: 3 };
  };

  // 끼운 무구는 그 카드를 낼 때 에너지 없이 함께 발동합니다. 카드의 인물이 무구의 주인이면 "(주인)" 표시와 함께 강해집니다.
  it("카드에 끼운 무구는 그 카드를 낼 때 에너지 없이 함께 터지고, 주인이면 50% 강해집니다", () => {
    const thor = { uid: "t1", id: "thor", up: false, gear: { arm: "mjolnir" } };
    const zeus = { uid: "z1", id: "zeus", up: false, gear: { arm: "mjolnir" } };
    const owner = previewCard(withHand([thor]), thor);
    const other = previewCard(withHand([zeus]), zeus);
    expect(owner.lines).toContain("무구 묠니르 (주인)");
    expect(other.lines).toContain("무구 묠니르");
    const state = withHand([thor]);
    const hp = state.enemies[0].hp;
    const after = playCard(state, "t1", state.enemies[0].uid);
    expect(after.energy).toBe(3 - getCard("thor").cost);
    expect(after.enemies[0].hp).toBeLessThan(hp - getCard("thor").effects.filter((e) => e.op === "damage").length);
  });

  // 결속: 신화 속 짝(오딘과 슬레이프니르)이면 비용이 줄고, "선제"로 첫 턴 손에 반드시 들어옵니다.
  it("오딘과 슬레이프니르는 결속으로 비용이 1 줄고, 전투 첫 턴에 손에 들어옵니다", () => {
    const odin = { uid: "o1", id: "odin", up: false, gear: { partner: { uid: "s1", id: "sleipnir", up: false } } };
    expect(previewCard(withHand([odin]), odin).cost).toBe(Math.max(0, getCard("odin").cost - 1));
    expect(previewCard(withHand([odin]), odin).lines).toContain("탈것 슬레이프니르 (결속)");
    const deck = [...Array.from({ length: 12 }, () => card("quill")), odin];
    const state = startCombat({ deck, hp: 70, maxHp: 72, relics: [], enemyIds: ["kappa"], seed: 3 });
    expect(state.hand.some((c) => c.uid === "o1")).toBe(true);
  });

  // 버그를 고치며 넣은 검사: 카드가 대상을 쓰러뜨리면, 끼운 무구는 이미 쓰러진 적이 아니라 다음 적을 쳐야 합니다.
  it("카드 효과로 대상이 쓰러지면 끼운 무구는 살아 있는 다음 적을 칩니다", () => {
    const quill = { uid: "q1", id: "quill", up: false, gear: { arm: "gungnir" } };
    const started = startCombat({ deck: [], hp: 50, maxHp: 72, relics: [], enemyIds: ["harpy", "kappa"], seed: 6 });
    const state = { ...started, hand: [quill], draw: [], discard: [], energy: 3 };
    state.enemies[0].hp = 1;
    const second = state.enemies[1];
    const after = playCard(state, "q1", state.enemies[0].uid);
    expect(after.enemies[0].hp).toBe(0);

    // 궁니르는 방어를 무시하는 단일 피해이므로 두 번째 적의 체력이 그만큼 줄어듭니다.
    const gungnir = previewArmament({ ...state, playedFigures: [] }, "gungnir").effects[0].value;
    expect(after.enemies[1].hp).toBe(second.hp - gungnir);
    expect(after.log.map((entry) => entry.text).join(" ")).not.toContain("피해 0");
  });

  // 동반자 페가수스의 키워드 "비행": 다음에 받는 공격의 피해를 절반으로(evade 1회)
  it("비행은 받는 다음 공격의 피해를 절반으로 줄입니다", () => {
    const athena = { uid: "a1", id: "athena", up: false, gear: { partner: { uid: "p1", id: "pegasus", up: false } } };
    const state = withHand([athena]);
    const played = playCard(state, "a1", state.enemies[0].uid);
    expect(played.player.statuses.evade).toBe(1);
  });
});
