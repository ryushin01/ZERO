import { getArmament, isOncePerBattle } from "#entities/armament/index.js";
// 지형 공명의 배율은 전장 엔티티가 정한 값 하나를 함께 씁니다(화면의 안내 문구와 계산이 어긋나지 않게).
import { TERRAIN_RATE } from "#entities/battlefield/index.js";
import { bondEffects, bondOf, partnerOf } from "#entities/bond/index.js";
import { describeEffect, getCard } from "#entities/card/index.js";
import { getEnemy, isNemesis } from "#entities/enemy/index.js";
import { MAX_HAND } from "#shared/config/index.js";
import { createRng, rollWith, withJosa } from "#shared/lib/index.js";

import { oblivionEffects } from "./oblivion.js";

/**
 * 전투 엔진. 모든 함수는 상태를 복사해 새 상태를 돌려주는 순수 함수입니다.
 * 화면은 상태만 그리고, 규칙은 모두 여기 있습니다.
 *
 * 흐름: startCombat(전투 시작) → [playCard(카드 내기) / useArmament(무구 쓰기)]를 원하는 만큼 → endTurn(턴 끝:
 * 적들이 행동하고 다음 내 턴 시작) → … → outcome이 "win"이나 "lose"가 되면 끝.
 *
 * 순수 함수로 두면 좋은 점: ① 브라우저 없이 테스트할 수 있고 ② 이전 상태가 그대로 남아 앞뒤를 비교해
 * 연출(3D 효과)을 만들 수 있으며 ③ 상태를 그대로 저장했다가 이어 할 수 있습니다.
 *
 * 타입: CardInstance 덱에 든 카드 한 장(uid는 장마다 고유, id는 카드 종류, up은 강화 여부)
 *       Statuses 상태 이상 수치 / EnemyState·PlayerState 적과 사서 / LogEntry 전투 기록 한 줄
 *       CombatState 전투 전체 상태(뽑을 카드 draw, 손 hand, 버린 카드 discard, 사라진 카드 exhaust, 권능 powers 등)
 * @typedef {{ arm?: string, partner?: { uid: string, id: string, up: boolean } }} Gear 카드에 끼운 무구와 탈것·동반자
 * @typedef {{ uid: string, id: string, up: boolean, gear?: Gear }} CardInstance
 * @typedef {{ strength: number, weak: number, vulnerable: number, erosion: number }} Statuses
 * @typedef {{
 *   uid: string, id: string, hp: number, maxHp: number, block: number,
 *   statuses: Statuses, heads: number, intent: number,
 * }} EnemyState
 * @typedef {{ hp: number, maxHp: number, block: number, statuses: Statuses & { eclipse: number, foundation: number, evade?: number } }} PlayerState
 * @typedef {{ text: string, tone: "player" | "enemy" | "info" }} LogEntry
 * @typedef {{
 *   turn: number, energy: number, maxEnergy: number,
 *   player: PlayerState, enemies: EnemyState[],
 *   draw: CardInstance[], hand: CardInstance[], discard: CardInstance[], exhaust: CardInstance[], powers: CardInstance[],
 *   chain: { pantheon: string, continent: string | null } | null,
 *   attackPlayed: boolean, relics: string[], ankhUsed: boolean,
 *   armaments: { id: string, cd: number }[], playedFigures: string[], perks: import("#entities/faction/index.js").Perks,
 *   field: Field | null,
 *   rng: number, log: LogEntry[], history: LogEntry[], outcome: "win" | "lose" | null, tier: "normal" | "elite" | "boss",
 * }} CombatState
 * @typedef {{ id: string, name: string, kind: string, value: number, pantheons: string[] }} Field 전장: 효과 하나와 지형 공명을 받는 신화권
 */

// 턴마다 뽑는 카드 수, 손에 들 수 있는 최대 수(공용 설정을 그대로 다시 내보냄), 턴마다 받는 에너지
export const HAND_SIZE = 5;
export { MAX_HAND };
export const BASE_ENERGY = 3;

// 배율들: 공명(같은 계열을 이어 냄) 1.5배, 울림(같은 대륙) 1.25배, 천적 1.5배
const RESONANCE = 1.5;
const ECHO = 1.25;
const NEMESIS = 1.5;

/** 전장 효과 가운데 전투가 시작될 때 한 번 거는 것 */
const FIELD_START = new Set([
  "startBlock",
  "startStrength",
  "startWeakAll",
  "startVulnAll",
  "startErosionAll",
  "startDamageAll",
]);

/**
 * 세력과 전장이 함께 주는 효과의 합 (매 턴 방어·회복, 첫 턴 에너지·뽑기, 전투 뒤 회복)
 * @param {CombatState} state @param {string} kind
 */
export const bonusOf = (state, kind) =>
  (state.perks?.[/** @type {keyof CombatState["perks"]} */ (kind)] ?? 0) +
  (state.field && state.field.kind === kind ? state.field.value : 0);

// 상태 이상이 하나도 없는 처음 모양. 함수로 두어 부를 때마다 새 객체를 만듭니다(적끼리 같은 객체를 나눠 쓰지 않게).
const emptyStatuses = () => ({ strength: 0, weak: 0, vulnerable: 0, erosion: 0 });

// 상태를 통째로 복사합니다. structuredClone은 안쪽 배열·객체까지 모두 새로 만드는 "깊은 복사"라,
// 복사본을 마음껏 고쳐도 원래 상태(prev)는 그대로입니다.
/** @param {CombatState} state */
const clone = (state) => structuredClone(state);

// 전투 기록 한 줄을 적습니다. tone은 누구의 일인지(사서·적·안내)로, 화면이 색과 낭독 순서에 씁니다.
/** @param {CombatState} state @param {string} text @param {LogEntry["tone"]} [tone] */
const log = (state, text, tone = "info") => state.log.push({ text, tone });

/** 상태 안의 난수 상태로 한 번 굴립니다 */
const withRng = rollWith;

/**
 * 전투를 시작합니다. 덱·체력·유물·적 목록 등을 받아 첫 턴이 시작된 상태를 돌려줍니다.
 * @param {{
 *   deck: CardInstance[], hp: number, maxHp: number, relics: string[],
 *   enemyIds: string[], seed: number, tier?: CombatState["tier"], ankhUsed?: boolean,
 *   armaments?: string[], perks?: CombatState["perks"], field?: Field | null, oblivion?: number,
 * }} options
 * oblivion: 망각 단계. 정예·보스 체력, 괴물이 처음 지니는 힘을 바꿉니다.
 * @returns {CombatState}
 */
// 매개변수를 객체로 받아 구조 분해합니다. 넘길 값이 많을 때 순서를 외우지 않아도 되고, 기본값도 줄 수 있습니다.
export function startCombat({
  deck,
  hp,
  maxHp,
  relics,
  enemyIds,
  seed,
  tier = "normal",
  ankhUsed = false,
  armaments = [],
  perks = {},
  field = null,
  oblivion = 0,
}) {
  const rng = createRng(seed);
  // 망각 단계(난이도)가 바꾸는 수치
  const hard = oblivionEffects(oblivion);
  /** @type {CombatState} */
  const state = {
    turn: 0,
    energy: 0,
    maxEnergy: BASE_ENERGY,
    player: { hp, maxHp, block: 0, statuses: { ...emptyStatuses(), eclipse: 0, foundation: 0, evade: 0 } },
    // 적마다 체력을 범위 안에서 굴립니다. 정예·보스는 난이도 배율을 곱합니다.
    enemies: enemyIds.map((id, index) => {
      const def = getEnemy(id);
      const rolled = rng.int(def.hp[0], def.hp[1]);
      const maxHpRoll = def.tier === "normal" ? rolled : Math.round(rolled * hard.toughHp);
      return {
        // 같은 괴물이 둘이어도 구별되게 순서 번호를 붙입니다.
        uid: `${id}-${index}`,
        id,
        hp: maxHpRoll,
        maxHp: maxHpRoll,
        block: 0,
        statuses: {
          ...emptyStatuses(),
          strength: hard.enemyStrength + (def.tier === "boss" ? hard.bossStrength : 0),
        },
        heads: def.heads ?? 1,

        // 다음 행동의 번호. 같은 적이 여럿이면 행동이 겹치지 않게 시작을 엇갈립니다(보스는 늘 첫 행동부터).
        intent: def.tier === "boss" ? 0 : (index + rng.int(0, def.intents.length - 1)) % def.intents.length,
      };
    }),
    // 덱을 섞어 뽑을 카드 더미로
    draw: rng.shuffle(deck),
    hand: [],
    discard: [],
    exhaust: [],
    powers: [],
    chain: null,
    attackPlayed: false,
    relics,
    ankhUsed,
    // 무구마다 남은 쉬는 턴(cd). 0이면 쓸 수 있습니다.
    armaments: armaments.map((id) => ({ id, cd: 0 })),
    playedFigures: [],
    perks,
    field,
    // 여기까지 쓴 난수의 다음 상태를 저장해 두고, 이후에는 rollWith로 이어 굴립니다.
    rng: rng.state,
    log: [],
    history: [],
    outcome: null,
    tier,
  };

  // 선제: 탈것·동반자의 힘으로 첫 턴에 반드시 손에 들어오는 카드는 뽑을 카드 맨 위로 올립니다.
  const innate = state.draw.filter((c) => gearOf(c)?.innate);
  if (innate.length) state.draw = [...innate, ...state.draw.filter((c) => !gearOf(c)?.innate)];
  // 전투 시작 효과: 세력 → 전장 → 유물 순서로 겁니다.
  applyStartPerks(state, state.perks, "세력의 힘");
  applyFieldStart(state);
  if (relics.includes("feather")) {
    for (const enemy of state.enemies) enemy.statuses.weak += 1;
    log(state, "마아트의 깃털: 모든 적에게 약화 1");
  }
  // 첫 기록을 남기고 첫 턴을 시작합니다.
  const names = state.enemies.map((e) => getEnemy(e.id).name).join(", ");
  log(state, `${withJosa(names, "이/가")} 나타났습니다.`, "enemy");
  beginPlayerTurn(state);
  return remember(state);
}

// 전장이 전투 시작에 거는 효과
/** @param {CombatState} state */
function applyFieldStart(state) {
  const field = state.field;
  if (!field) return;
  // 세력과 같은 종류의 효과는 같은 함수로 겁니다. `{ [field.kind]: 값 }`은 변수의 값을 열쇠로 쓰는 문법입니다.
  if (FIELD_START.has(field.kind)) applyStartPerks(state, { [field.kind]: field.value }, `전장 ${field.name}`);
  if (field.kind === "enemyStrength") {
    for (const enemy of state.enemies) enemy.statuses.strength += field.value;
    log(state, `전장 ${field.name}: 모든 적이 힘 ${field.value}을 얻었습니다.`, "enemy");
  }
}

/**
 * 세력이나 전장이 전투 시작에 거는 효과. source는 기록에 적을 출처 이름입니다.
 * @param {CombatState} state @param {import("#entities/faction/index.js").Perks} p @param {string} source
 */
function applyStartPerks(state, p, source) {
  const parts = [];
  if (p.startBlock) {
    state.player.block += p.startBlock;
    parts.push(`방어 ${p.startBlock}`);
  }
  if (p.startStrength) {
    state.player.statuses.strength += p.startStrength;
    parts.push(`힘 ${p.startStrength}`);
  }
  // 모양이 같은 세 효과(약화·취약·침식)는 표로 묶어 한 번에 처리합니다.
  for (const [kind, status, label] of /** @type {const} */ ([
    ["startWeakAll", "weak", "약화"],
    ["startVulnAll", "vulnerable", "취약"],
    ["startErosionAll", "erosion", "침식"],
  ])) {
    if (!p[kind]) continue;
    for (const enemy of state.enemies) enemy.statuses[status] += p[kind];
    parts.push(`모든 적에게 ${label} ${p[kind]}`);
  }
  if (p.startDamageAll) {
    for (const enemy of state.enemies) hitEnemy(state, enemy, p.startDamageAll);
    parts.push(`모든 적에게 피해 ${p.startDamageAll}`);
  }
  if (parts.length) log(state, `${source}: ${parts.join(", ")}`, "player");
}

// 카드를 뽑습니다. 손이 가득 차면 멈추고, 뽑을 카드가 떨어지면 버린 카드를 섞어 다시 씁니다.
/** @param {CombatState} state @param {number} count */
function drawCards(state, count) {
  for (let i = 0; i < count; i += 1) {
    if (state.hand.length >= MAX_HAND) return;
    if (state.draw.length === 0) {
      if (state.discard.length === 0) return;
      state.draw = withRng(state, (rng) => rng.shuffle(state.discard));
      state.discard = [];
    }
    // shift: 배열의 맨 앞을 꺼냅니다(더미의 맨 위 카드).
    const card = state.draw.shift();
    if (card) state.hand.push(card);
  }
}

// 내 턴을 시작합니다: 방어 초기화 → 침식 피해 → 매 턴 효과 → 무구 쉬는 턴 줄이기 → 에너지 → 카드 뽑기
/** @param {CombatState} state */
function beginPlayerTurn(state) {
  state.turn += 1;
  const { player } = state;
  // 방어는 내 턴이 시작되면 사라집니다. 첫 턴만은 전투 시작 효과로 얻은 방어를 남깁니다.
  player.block = state.turn === 1 ? player.block : 0;

  // 침식: 수치만큼 체력을 잃고 1 줄어듭니다(방어로 막지 못함). 이 피해로 쓰러지면 여기서 끝납니다.
  if (player.statuses.erosion > 0) {
    player.hp -= player.statuses.erosion;
    log(state, `침식으로 체력 ${withJosa(player.statuses.erosion, "을/를")} 잃었습니다.`, "enemy");
    player.statuses.erosion -= 1;
    if (checkDefeat(state)) return;
  }
  const turnBlock = bonusOf(state, "turnBlock");
  const turnHeal = bonusOf(state, "turnHeal");
  if (turnBlock) player.block += turnBlock;
  if (turnHeal && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + turnHeal);
    log(state, `체력 ${turnHeal} 회복`, "player");
  }

  // 전투마다 한 번 쓰는 무구는 턴이 지나도 돌아오지 않습니다.
  if (state.turn > 1)
    for (const arm of state.armaments) if (!isOncePerBattle(getArmament(arm.id))) arm.cd = Math.max(0, arm.cd - 1);
  // 권능 카드로 쌓은 "매 턴 방어"
  if (player.statuses.foundation > 0) {
    player.block += player.statuses.foundation;
    log(state, `권능으로 ${withJosa(`방어 ${player.statuses.foundation}`, "을/를")} 얻었습니다.`, "player");
  }

  // 에너지: 기본 3에서 일식만큼 빼고, 첫 턴 덤과 유물(세 번째 턴마다 +1)을 더합니다.
  let energy = BASE_ENERGY - player.statuses.eclipse;
  if (player.statuses.eclipse > 0) log(state, `일식으로 에너지가 ${player.statuses.eclipse} 줄었습니다.`, "enemy");
  player.statuses.eclipse = 0;
  if (state.turn === 1) energy += bonusOf(state, "firstEnergy");
  if (state.turn % 3 === 0 && state.relics.includes("draupnir")) energy += 1;
  state.energy = Math.max(0, energy);
  state.maxEnergy = BASE_ENERGY;

  // 턴마다 초기화하는 것들: 공명 사슬, 공격 카드를 냈는지, 이번 턴에 낸 신
  state.chain = null;
  state.attackPlayed = false;
  state.playedFigures = [];
  // 첫 턴에만 유물과 세력·전장의 덤만큼 더 뽑습니다.
  const extra = state.turn === 1 ? (state.relics.includes("ariadne") ? 2 : 0) + bonusOf(state, "firstDraw") : 0;
  drawCards(state, HAND_SIZE + extra);
}

// 쓰러졌는지 보고, 앙크가 있으면 한 번 되살립니다. 졌으면 true
/** @param {CombatState} state */
function checkDefeat(state) {
  if (state.player.hp > 0) return false;
  if (state.relics.includes("ankh") && !state.ankhUsed) {
    state.ankhUsed = true;
    state.player.hp = Math.floor(state.player.maxHp / 2);
    log(state, `앙크가 빛나며 체력 ${withJosa(state.player.hp, "으로/로")} 되살아났습니다.`, "player");
    return false;
  }
  state.player.hp = 0;
  state.outcome = "lose";
  log(state, "기록이 모두 지워졌습니다.", "enemy");
  return true;
}

// 이겼는지 봅니다. every는 "모든 항목이 조건을 만족하는가"입니다.
/** @param {CombatState} state */
function checkVictory(state) {
  if (state.outcome) return true;
  if (state.enemies.every((e) => e.hp <= 0)) {
    state.outcome = "win";
    log(state, "괴물을 모두 물리쳤습니다.", "player");
    return true;
  }
  return false;
}

/**
 * 직전에 낸 신 카드와의 관계: 같은 계열이면 공명, 계열은 달라도 같은 대륙이면 울림
 * @param {CombatState} state
 * @param {{ pantheonSlug: string | null, continent: string | null }} card
 * @returns {"resonance" | "echo" | null}
 */
export function chainOf(state, card) {
  if (!state.chain || !card.pantheonSlug) return null;
  if (state.chain.pantheon === card.pantheonSlug) return "resonance";
  if (card.continent && state.chain.continent === card.continent) return "echo";
  return null;
}

// 탈것인지 동반자인지(표시용 낱말)
/** @param {string} cardId */
const relationLabel = (cardId) => (partnerOf(getCard(cardId).figureSlug)?.relation === "mount" ? "탈것" : "동반자");

// 이 전장의 신화권 카드인지 (지형 공명)
/** @param {CombatState} state @param {{ pantheonSlug: string | null }} card */
export const onTerrain = (state, card) =>
  Boolean(card.pantheonSlug && state.field?.pantheons.includes(card.pantheonSlug));

// 공명·울림의 배율. 운명의 서판 세력은 공명을 더 키웁니다(%p 단위라 100으로 나눔).
/** @param {CombatState} state @param {"resonance" | "echo"} chain */
const chainRate = (state, chain) =>
  chain === "resonance" ? RESONANCE + (state.perks?.resonanceBoost ?? 0) / 100 : ECHO;

/**
 * 손에 든 카드가 지금 내면 어떤 수치가 되는지. 대상별 취약·천적은 빼고 계산합니다.
 * 화면이 카드 앞면에 "지금 내면 이만큼"을 보여 줄 때도, playCard가 실제로 낼 때도 이 함수를 씁니다(계산을 한곳에).
 * @param {CombatState} state @param {CardInstance} instance
 */
export function previewCard(state, instance) {
  const card = getCard(instance.id, instance.up);
  const chain = chainOf(state, card);
  const terrain = onTerrain(state, card);
  // 배율은 곱으로 쌓입니다: 공명·울림 × 지형 공명
  const rate = (chain ? chainRate(state, chain) : 1) * (terrain ? TERRAIN_RATE : 1);
  const effects = scaleEffects(state, card.effects, rate);
  const armed = armEffectsOf(state, instance);
  const bond = gearOf(instance);

  // 카드 앞면에는 짧게 적습니다. 자세한 효과는 장착 화면과 전투 기록에 나옵니다.
  const partner = instance.gear?.partner;
  const gearLines = [
    armed ? `무구 ${armed.arm.name}${armed.owner ? " (주인)" : ""}` : null,
    bond && partner
      ? `${relationLabel(partner.id)} ${getCard(partner.id).name}${bondOf(card.figureSlug, getCard(partner.id).figureSlug ?? "") ? " (결속)" : ""}`
      : null,
  ].filter((line) => line !== null);
  return {
    card,
    chain,
    terrain,
    effects,
    cost: costOf(instance),
    lines: [...effects.map(describeEffect), ...gearLines],
  };
}

/**
 * 효과 수치에 배율·힘·약화를 반영합니다. 카드와 무구가 함께 씁니다.
 * @param {CombatState} state @param {any[]} list @param {number} rate
 */
function scaleEffects(state, list, rate) {
  const strength = state.player.statuses.strength;
  const weak = state.player.statuses.weak > 0;
  return list.map((effect) => {
    if (effect.op === "damage") {
      // 피해 = (수치 × 배율, 버림) + 힘 → 약화면 ×0.75(버림) → 0 미만이 되지 않게
      let value = Math.floor(effect.value * rate) + strength;
      if (weak) value = Math.floor(value * 0.75);
      return { ...effect, value: Math.max(0, value) };
    }
    // 방어·회복·침식은 배율만 받습니다. 그 밖의 효과(뽑기·에너지 등)는 그대로입니다.
    if (["block", "heal", "erosion"].includes(effect.op)) return { ...effect, value: Math.floor(effect.value * rate) };
    return effect;
  });
}

/** 주인과 함께일 때 절반(최소 1)을 더하는 작은 수의 효과. 피해·방어·회복·침식은 대신 50% 늘어납니다. */
const COUNT_OPS = new Set(["draw", "energy", "strength", "weak", "vulnerable"]);

/**
 * 무구 효과에 배율·힘·약화를 반영하고, 주인과 함께라면 더 강하게 합니다.
 * 카드에 끼운 무구와 사서가 직접 휘두르는 무구가 같은 규칙을 씁니다.
 * @param {CombatState} state @param {any[]} effects @param {boolean} withOwner
 */
function armEffects(state, effects, withOwner) {
  return scaleEffects(state, effects, withOwner ? 1.5 : 1).map((e) =>
    withOwner && COUNT_OPS.has(e.op) ? { ...e, value: e.value + Math.max(1, Math.floor(e.value / 2)) } : e,
  );
}

/**
 * 카드에 끼운 탈것·동반자의 효과. 없으면 null
 * @param {CardInstance} instance
 */
export function gearOf(instance) {
  const partner = instance.gear?.partner;
  if (!partner) return null;
  return bondEffects(getCard(instance.id).figureSlug, /** @type {string} */ (getCard(partner.id).figureSlug));
}

// 장착을 반영한 비용(결속이 비용을 줄여 줄 수 있음. 0 아래로는 내려가지 않음)
/** @param {CardInstance} instance */
export const costOf = (instance) =>
  Math.max(0, getCard(instance.id, instance.up).cost + (gearOf(instance)?.costDelta ?? 0));

/**
 * 카드에 끼운 무구가 그 카드를 낼 때 함께 터지는 효과. 주인 신의 카드면 50% 강해집니다. 에너지와 대기시간은 들지 않습니다.
 * @param {CombatState} state @param {CardInstance} instance
 */
function armEffectsOf(state, instance) {
  const id = instance.gear?.arm;
  if (!id) return null;
  const arm = getArmament(id);
  const owner = arm.owners.includes(/** @type {string} */ (getCard(instance.id).figureSlug));
  return { arm, owner, effects: armEffects(state, arm.effects, owner) };
}

/**
 * 카드를 낼 수 있는지. 못 내면 이유를 함께 돌려줘, 화면이 그 이유를 화면 낭독기에 알립니다.
 * (단추를 아예 비활성화하면 왜 안 되는지 알 길이 없으므로, 누를 수 있게 두고 이유를 알려 주는 방식)
 */
export function canPlay(state, uid) {
  if (state.outcome) return { ok: false, reason: "전투가 끝났습니다." };
  const instance = state.hand.find((c) => c.uid === uid);
  if (!instance) return { ok: false, reason: "손에 없는 카드입니다." };
  const cost = costOf(instance);
  if (cost > state.energy) return { ok: false, reason: `에너지가 부족합니다. (필요 ${cost}, 남은 ${state.energy})` };
  return { ok: true, reason: "" };
}

// 살아 있는 적들
/** @param {CombatState} state */
export const livingEnemies = (state) => state.enemies.filter((e) => e.hp > 0);

/**
 * 적에게 피해를 줍니다. 반환값은 실제로 깎인 체력. pierce면 방어를 무시합니다.
 * @param {CombatState} state @param {EnemyState} enemy @param {number} amount
 */
function hitEnemy(state, enemy, amount, pierce = false) {
  let rest = amount;
  // 방어가 먼저 피해를 막고, 남은 피해만 체력을 깎습니다.
  if (enemy.block > 0 && !pierce) {
    const absorbed = Math.min(enemy.block, rest);
    enemy.block -= absorbed;
    rest -= absorbed;
  }
  enemy.hp = Math.max(0, enemy.hp - rest);
  if (enemy.hp === 0) log(state, `${withJosa(getEnemy(enemy.id).name, "이/가")} 쓰러졌습니다.`, "player");
  return rest;
}

/**
 * 효과를 차례로 적용합니다. 카드와 무구가 함께 씁니다.
 * @param {CombatState} state @param {any[]} effects @param {EnemyState | null} target
 * @param {{ figureSlug: string | null, pantheonSlug: string | null, domains: string[] }} source 천적 판정에 쓰는 출처
 * @param {string[]} parts 기록할 문장
 */
function applyEffects(state, effects, target, source, parts) {
  const card = source;
  for (const effect of effects) {
    switch (effect.op) {
      case "damage": {
        // 대상: 모든 적 / 고른 적 하나 / 없음
        const targets = effect.all ? livingEnemies(state) : target ? [target] : [];
        for (const enemy of targets) {
          const def = getEnemy(enemy.id);
          let value = effect.value;
          // 대상마다 따로 곱하는 배율: 천적 ×1.5 → 취약 ×1.5 (각각 버림)
          const nemesis = isNemesis(def, card);
          if (nemesis) value = Math.floor(value * NEMESIS);
          if (enemy.statuses.vulnerable > 0) value = Math.floor(value * 1.5);
          let dealt = 0;
          // 여러 번 치는 공격은 한 번씩 따로 들어갑니다(방어를 여러 번 깎음). 이미 쓰러진 적은 더 치지 않습니다.
          for (let i = 0; i < (effect.times ?? 1); i += 1) {
            if (enemy.hp > 0) dealt += hitEnemy(state, enemy, value, Boolean(effect.pierce));
          }
          parts.push(`${def.name}에게 피해 ${dealt}${nemesis ? " (천적)" : ""}`);
        }
        break;
      }
      case "block":
        state.player.block += effect.value;
        parts.push(`방어 ${effect.value}`);
        break;
      case "draw":
        drawCards(state, effect.value);
        parts.push(`카드 ${effect.value}장 뽑기`);
        break;
      // 회복은 최대 체력을 넘지 않고, 실제로 찬 만큼만 기록합니다.
      case "heal": {
        const before = state.player.hp;
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + effect.value);
        if (state.player.hp > before) parts.push(`체력 ${state.player.hp - before} 회복`);
        break;
      }
      case "energy":
        state.energy += effect.value;
        parts.push(`에너지 ${effect.value}`);
        break;
      case "strength":
        state.player.statuses.strength += effect.value;
        parts.push(`힘 ${effect.value}`);
        break;
      case "foundation":
        state.player.statuses.foundation += effect.value;
        parts.push(`매 턴 방어 ${effect.value}`);
        break;
      // 세 상태 이상은 같은 방식이라 case를 이어 붙였습니다(위에서 아래로 "떨어지는" switch의 성질).
      case "erosion":
      case "vulnerable":
      case "weak": {
        const targets = effect.all ? livingEnemies(state) : target ? [target] : [];
        for (const enemy of targets) enemy.statuses[effect.op] += effect.value;
        const label = { erosion: "침식", vulnerable: "취약", weak: "약화" }[effect.op];
        parts.push(
          `${effect.all ? "모든 적에게" : target ? `${getEnemy(target.id).name}에게` : ""} ${label} ${effect.value}`.trim(),
        );
        break;
      }
      // 비행: 받는 다음 공격의 피해를 절반으로
      case "evade":
        state.player.statuses.evade = (state.player.statuses.evade ?? 0) + effect.value;
        parts.push(`받는 공격 ${effect.value}회 피해 절반`);
        break;
      // 정화: 나쁜 상태를 모두 지움
      case "cleanse": {
        const st = state.player.statuses;
        st.weak = 0;
        st.vulnerable = 0;
        st.erosion = 0;
        parts.push("약화·취약·침식을 씻어 냄");
        break;
      }
      default:
        break;
    }
  }
}

/**
 * 카드를 냅니다. 낼 수 없으면 받은 상태를 그대로 돌려줍니다.
 * @param {CombatState} prev @param {string} uid @param {string | null} [targetUid]
 * @returns {CombatState}
 */
export function playCard(prev, uid, targetUid = null) {
  const check = canPlay(prev, uid);
  if (!check.ok) return prev;
  // 여기서부터는 복사본(state)만 고칩니다. log는 "이번 행동의 기록"이라 비우고 시작합니다.
  const state = clone(prev);
  state.log = [];
  const index = state.hand.findIndex((c) => c.uid === uid);
  // 손에서 그 카드를 빼냅니다. splice는 빼낸 것들의 배열을 돌려주므로 첫 항목만 받습니다.
  const [instance] = state.hand.splice(index, 1);
  const { card, chain, terrain, effects } = previewCard(prev, instance);

  const alive = livingEnemies(state);
  // 대상이 필요한 카드면 고른 적을, 그 적이 없거나 이미 쓰러졌으면 살아 있는 첫 적을 겨눕니다.
  const target = card.target === "enemy" ? (alive.find((e) => e.uid === targetUid) ?? alive[0] ?? null) : null;

  state.energy -= costOf(instance);
  const parts = [];
  if (chain === "resonance") parts.push("공명");
  if (chain === "echo") parts.push("울림");
  if (terrain) parts.push("지형 공명");

  applyEffects(state, effects, target, card, parts);

  // 카드에 끼운 무구와 탈것·동반자가 함께 터집니다. 카드 효과로 대상이 쓰러졌으면 살아 있는 첫 적을 겨눕니다.
  const follow = () => (target && target.hp > 0 ? target : (livingEnemies(state)[0] ?? null));
  const armed = armEffectsOf(state, instance);
  if (armed) {
    parts.push(armed.arm.name);
    applyEffects(state, armed.effects, follow(), card, parts);
  }
  const bond = gearOf(instance);
  if (bond && bond.effects.length) {
    parts.push(bond.title);
    applyEffects(state, scaleEffects(state, bond.effects, 1), follow(), card, parts);
  }

  // 낸 카드가 갈 곳: 권능은 권능 자리에, 소멸 카드는 사라진 카드에, 나머지는 버린 카드에
  if (card.type === "attack") state.attackPlayed = true;
  if (card.type === "power") state.powers.push(instance);
  else if (card.exhaust) state.exhaust.push(instance);
  else state.discard.push(instance);

  log(state, `${card.name}${card.upgraded ? "+" : ""}: ${parts.join(", ")}`, "player");

  if (card.figureSlug) state.playedFigures.push(card.figureSlug);
  // 다음 카드의 공명·울림을 가릴 수 있게 이번 카드의 계열과 대륙을 남깁니다(기본 카드를 내면 사슬이 끊김).
  state.chain = card.pantheonSlug ? { pantheon: card.pantheonSlug, continent: card.continent } : null;

  checkVictory(state);
  return remember(state);
}

/**
 * 적 한 명이 행동합니다.
 * @param {CombatState} state @param {EnemyState} enemy
 */
function enemyAct(state, enemy) {
  const def = getEnemy(enemy.id);
  // 적의 방어도 자기 차례가 오면 사라지고, 침식 피해를 먼저 받습니다.
  enemy.block = 0;
  if (enemy.statuses.erosion > 0) {
    enemy.hp = Math.max(0, enemy.hp - enemy.statuses.erosion);
    log(
      state,
      `${withJosa(def.name, "이/가")} 침식으로 체력 ${withJosa(enemy.statuses.erosion, "을/를")} 잃었습니다.`,
      "player",
    );
    enemy.statuses.erosion -= 1;
    if (enemy.hp === 0) {
      log(state, `${withJosa(def.name, "이/가")} 쓰러졌습니다.`, "player");
      return;
    }
  }

  // 예고했던 행동을 차례로 실행합니다.
  const intent = def.intents[enemy.intent];
  const parts = [];
  for (const action of intent.actions) {
    switch (action.op) {
      case "attack": {
        const times = action.times === "heads" ? enemy.heads : (action.times ?? 1);
        let value = action.value + enemy.statuses.strength;
        if (enemy.statuses.weak > 0) value = Math.floor(value * 0.75);
        if (state.player.statuses.vulnerable > 0) value = Math.floor(value * 1.5);

        // 비행: 받는 다음 공격 1회의 피해를 절반으로 줄입니다.
        if ((state.player.statuses.evade ?? 0) > 0) {
          value = Math.floor(value / 2);
          state.player.statuses.evade = (state.player.statuses.evade ?? 0) - 1;
        }
        value = Math.max(0, value);
        let lost = 0;
        for (let i = 0; i < times; i += 1) {
          // 사서의 방어가 먼저 막고 남은 만큼 체력을 잃습니다.
          const absorbed = Math.min(state.player.block, value);
          state.player.block -= absorbed;
          lost += value - absorbed;
          state.player.hp -= value - absorbed;
        }
        parts.push(times > 1 ? `공격 ${value}×${times}, 체력 ${lost} 잃음` : `공격 ${value}, 체력 ${lost} 잃음`);
        break;
      }
      case "block":
        enemy.block += action.value;
        parts.push(`방어 ${action.value}`);
        break;
      case "strength":
        enemy.statuses.strength += action.value;
        parts.push(`힘 ${action.value}`);
        break;
      case "heal":
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + action.value);
        parts.push(`체력 ${action.value} 회복`);
        break;
      case "grow":
        enemy.heads += action.value;
        parts.push(`머리가 ${enemy.heads}개가 됨`);
        break;
      case "weak":
      case "vulnerable":
      case "erosion":
      case "eclipse":
        state.player.statuses[action.op] += action.value;
        parts.push(
          `${{ weak: "약화", vulnerable: "취약", erosion: "침식", eclipse: "일식" }[action.op]} ${action.value}`,
        );
        break;
      // 망각: 뽑을 카드(없으면 버린 카드)에서 무작위로 골라 이번 전투에서 지웁니다.
      case "erase": {
        const erased = [];
        for (let i = 0; i < action.value; i += 1) {
          const pile = state.draw.length > 0 ? state.draw : state.discard;
          if (pile.length === 0) break;
          const at = withRng(state, (rng) => rng.int(0, pile.length - 1));
          const [card] = pile.splice(at, 1);
          state.exhaust.push(card);
          erased.push(getCard(card.id, card.up).name);
        }
        if (erased.length) parts.push(`망각: ${erased.join(", ")} 지워짐`);
        break;
      }
      default:
        break;
    }
    // 사서가 쓰러졌으면 남은 행동은 하지 않습니다.
    if (state.player.hp <= 0) break;
  }
  log(state, `${def.name}의 ${intent.name}: ${parts.join(", ")}`, "enemy");

  // 약화·취약은 행동할 때마다 1씩 줄고, 다음 행동을 정합니다.
  if (enemy.statuses.weak > 0) enemy.statuses.weak -= 1;
  if (enemy.statuses.vulnerable > 0) enemy.statuses.vulnerable -= 1;
  enemy.intent = nextIntent(state, def, enemy.intent);
}

// 다음 행동 번호. 차례대로(cycle)면 다음 것, 무작위(random)면 방금 한 행동을 뺀 것 가운데 하나
/** @param {CombatState} state @param {import("#entities/enemy/index.js").EnemyDef} def @param {number} current */
function nextIntent(state, def, current) {
  const count = def.intents.length;
  if (def.order === "cycle") return (current + 1) % count;
  return withRng(state, (rng) => {
    // 방금 한 행동을 빼고 고르는 요령: 하나 적은 범위에서 뽑은 뒤, 방금 것 이상이면 한 칸 밀어 줍니다.
    const pick = rng.int(0, count - 2);
    return pick >= current ? pick + 1 : pick;
  });
}

/**
 * 턴을 마칩니다. 적이 행동하고 다음 내 턴이 시작됩니다.
 * @param {CombatState} prev
 * @returns {CombatState}
 */
export function endTurn(prev) {
  if (prev.outcome) return prev;
  const state = clone(prev);
  state.log = [];

  // 손의 카드는 버립니다. 보존(retain) 카드만 손에 남습니다.
  const kept = [];
  for (const instance of state.hand) {
    if (getCard(instance.id, instance.up).retain) kept.push(instance);
    else state.discard.push(instance);
  }
  state.hand = kept;
  const { statuses } = state.player;
  // 사서의 약화·취약도 턴이 끝날 때 1씩 줄어듭니다.
  if (statuses.weak > 0) statuses.weak -= 1;
  if (statuses.vulnerable > 0) statuses.vulnerable -= 1;

  // 밀려드는 바다처럼 턴이 끝날 때 사서와 모든 적을 덮치는 전장 (방어로 막을 수 있음)
  if (state.field?.kind === "tide") {
    const amount = state.field.value;
    for (const enemy of livingEnemies(state)) hitEnemy(state, enemy, amount);
    const blocked = Math.min(state.player.block, amount);
    state.player.block -= blocked;
    state.player.hp -= amount - blocked;
    log(state, `전장 ${state.field.name}: 사서와 모든 적이 피해 ${amount}`, "info");
    if (checkVictory(state)) return remember(state);
    if (state.player.hp <= 0 && checkDefeat(state)) return remember(state);
  }

  // 적들이 차례로 행동합니다. 행동 하나마다 승패를 확인해, 끝났으면 바로 돌아갑니다.
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    enemyAct(state, enemy);
    if (checkVictory(state)) return remember(state);
    if (state.player.hp <= 0 && checkDefeat(state)) return remember(state);
  }
  log(state, `${state.turn + 1}번째 턴입니다.`);
  beginPlayerTurn(state);
  return remember(state);
}

// 이번 행동의 기록을 전체 기록 끝에 붙입니다. 화면에는 최근 기록만 보여 줍니다(최근 40줄만 남김).
/** @param {CombatState} state */
function remember(state) {
  state.history = [...state.history, ...state.log].slice(-40);
  return state;
}

/**
 * 무구가 지금 어떤 수치가 되는지. 주인 신의 카드를 이번 턴에 냈다면 효과가 늘어납니다.
 * @param {CombatState} state @param {string} id
 */
export function previewArmament(state, id) {
  const arm = getArmament(id);
  const withOwner = arm.owners.some((slug) => state.playedFigures.includes(slug));
  // 주인과 함께일 때의 덤이 "강화"인 무구만 수치가 늘어납니다("돌아옴"인 무구는 쉬는 턴이 없어짐).
  const boosted = withOwner && arm.bonus === "power";
  const effects = armEffects(state, arm.effects, boosted);
  // 적 하나를 골라야 하는 무구인지
  const target = effects.some((e) => ["damage", "erosion", "vulnerable", "weak"].includes(e.op) && !e.all)
    ? "enemy"
    : "none";
  return { arm, withOwner, effects, target };
}

// 무구를 쓸 수 있는지. 못 쓰면 이유를 함께 돌려줍니다.
/** @param {CombatState} state @param {string} id */
export function canUseArmament(state, id) {
  if (state.outcome) return { ok: false, reason: "전투가 끝났습니다." };
  const slot = state.armaments.find((a) => a.id === id);
  if (!slot) return { ok: false, reason: "지니지 않은 무구입니다." };
  const arm = getArmament(id);
  if (slot.cd > 0)
    return {
      ok: false,
      reason: isOncePerBattle(arm)
        ? `${withJosa(arm.name, "은/는")} 이번 전투에서 이미 썼습니다.`
        : `${withJosa(arm.name, "은/는")} ${slot.cd}턴 뒤에 다시 쓸 수 있습니다.`,
    };
  if (arm.cost > state.energy)
    return { ok: false, reason: `에너지가 부족합니다. (필요 ${arm.cost}, 남은 ${state.energy})` };
  return { ok: true, reason: "" };
}

/**
 * 무구를 씁니다.
 * @param {CombatState} prev @param {string} id @param {string | null} [targetUid]
 * @returns {CombatState}
 */
export function useArmament(prev, id, targetUid = null) {
  if (!canUseArmament(prev, id).ok) return prev;
  const state = clone(prev);
  state.log = [];
  // `target: kind`: 꺼낸 값을 다른 이름(kind)으로 받는 구조 분해입니다. 아래에서 target이라는 이름을 따로 쓰려는 것입니다.
  const { arm, withOwner, effects, target: kind } = previewArmament(prev, id);
  const alive = livingEnemies(state);
  const target = kind === "enemy" ? (alive.find((e) => e.uid === targetUid) ?? alive[0] ?? null) : null;
  state.energy -= arm.cost;

  const parts = withOwner ? [`${withJosa(arm.owner, "과/와")} 함께`] : [];

  // 주인 신을 천적으로 둔 괴물에게는 무구도 천적으로 통합니다. (비슈누의 원반과 라후 등)
  const source = { figureSlug: arm.owners[0], pantheonSlug: arm.pantheon, domains: [] };
  applyEffects(state, effects, target, source, parts);

  const slot = /** @type {{ id: string, cd: number }} */ (state.armaments.find((a) => a.id === id));
  // 쉬는 턴을 겁니다. 주인과 함께 쓴 묠니르("돌아옴")는 바로 다시 쓸 수 있습니다.
  slot.cd = withOwner && arm.bonus === "return" ? 0 : arm.cooldown;
  if (withOwner && arm.bonus === "return") parts.push(`${withJosa(arm.name, "이/가")} 손으로 돌아옴`);
  log(state, `${arm.name}: ${parts.join(", ")}`, "player");

  checkVictory(state);
  return remember(state);
}
