import { DUEL_HP, getClass, hasClass } from "./classes.js";
import { ARMAMENTS, getArmament, hasArmament, isOncePerBattle } from "#entities/armament/index.js";
import { FIGURE_CARDS, getCard, hasCard } from "#entities/card/index.js";
import { describePerk, factionStatus, perksOf, TIERS } from "#entities/faction/index.js";
// 효과 수치 계산(힘·약화·주인 보너스)은 한 판의 전투와 같은 식을 씁니다.
import { armEffects, scaleEffects } from "#features/run/index.js";
import { MAX_HAND } from "#shared/config/index.js";
import { createRng, rollWith, withJosa } from "#shared/lib/index.js";

/**
 * 2인 듀얼: 한 기기에서 두 사람이 번갈아 두는 핫시트 대전.
 * 각자 클래스를 고르면 그 클래스의 속성에 맞는 신·영웅 카드로 덱을 무작위로 짜고, 상대의 체력을 0으로 만들면 이깁니다.
 * 차례가 바뀌면 ‘넘기기’ 화면으로 상대의 손을 가립니다.
 *
 * 한 판의 규칙과 같은 것(docs/card-rules.md의 「2인 듀얼」):
 * - 무구: 덱에 주인이 있는 무구를 먼저 골라 두 점을 듭니다. 에너지를 내고 휘두르며, 쓰고 나면 대기시간 동안 쉽니다.
 *   주인 카드를 낸 뒤에는 더 강해지거나(power) 대기시간 없이 돌아옵니다(return).
 * - 세력: 덱에 같은 신화 계열이 3장·5장 모이면 그 계열의 세력 효과가 켜집니다. 덱을 짤 때 한 계열에서 세 장을 먼저 뽑아
 *   두 사람 모두 세력 하나는 켜진 채 시작합니다.
 * - 효과 수치(힘·약화·주인 보너스)는 features/run의 scale.js 한 곳에서 계산합니다.
 *
 * @typedef {{ uid: string, id: string, up: boolean }} DuelCard
 * @typedef {{ strength: number, weak: number, vulnerable: number, erosion: number, evade: number, foundation: number }} DuelStatuses
 * @typedef {{
 *   name: string, classId: string, hp: number, maxHp: number, block: number, energy: number,
 *   statuses: DuelStatuses, raged: boolean,
 *   draw: DuelCard[], hand: DuelCard[], discard: DuelCard[], exhaust: DuelCard[],
 *   armaments: DuelArm[], perks: Perks, played: string[], reborn: boolean,
 * }} Duelist
 * - armaments: 든 무구와 남은 대기시간(cd) / perks: 켜진 세력 효과 / played: 이 듀얼에서 낸 인물(무구의 주인 판정)
 * - reborn: 세력의 회복 효과(endHeal)를 이미 썼는지
 * @typedef {{ id: string, cd: number }} DuelArm
 * @typedef {import("#entities/faction/index.js").Perks} Perks
 * @typedef {{ text: string, side: 0 | 1 | null }} DuelLog
 * @typedef {{
 *   seed: number, rng: number, turn: number, active: 0 | 1, phase: "handoff" | "play" | "over",
 *   winner: 0 | 1 | null, players: [Duelist, Duelist], log: DuelLog[],
 * }} DuelState
 */

// 듀얼의 규칙 엔진. 한 판의 전투(features/run의 combat.js)와 같은 방식의 순수 함수들입니다:
// 상태를 복사해 고친 새 상태를 돌려주고, 화면은 그 상태를 그리기만 합니다.
// 차례마다 뽑는 카드 수와 받는 에너지
const DUEL_HAND = 5;
const DUEL_ENERGY = 3;
/** 덱: 클래스 속성의 신·영웅 카드 10장 + 필봉 2장 + 서가 2장 */
const FIGURE_COUNT = 10;
/** 덱에 먼저 넣는 본거지 계열의 카드 수. 세력 1단계가 켜지는 장수(entities/faction의 TIERS[0])와 같습니다. */
const FACTION_CORE = TIERS[0];
/** 한 사람이 드는 무구 수(한 판은 3점까지지만 듀얼은 체력이 적고 짧아 2점) */
export const DUEL_ARMS = 2;

// 상태를 깊은 복사 / 상태 안의 난수로 굴리기(다른 파일과 같은 도우미)
const clone = (/** @type {DuelState} */ s) => structuredClone(s);

const roll = rollWith;

/** @param {DuelState} state @param {string} text @param {0 | 1 | null} [side] */
const log = (state, text, side = null) => {
  state.log = [...state.log, { text, side }].slice(-30);
};

/**
 * 클래스의 속성에 맞는 신·영웅 카드로 덱을 무작위로 짭니다. 전설 카드는 두 장까지.
 * @param {string} classId @param {number} seed @param {string} prefix
 * @returns {DuelCard[]}
 */
export function buildDeck(classId, seed, prefix) {
  const cls = getClass(classId);
  const rng = createRng(seed);
  // 클래스의 속성에 맞는 카드만 후보로 삼습니다.
  const pool = FIGURE_CARDS.filter(
    (c) => cls.aspects.includes(c.aspect) || (c.secondary && cls.aspects[0] === c.secondary),
  );
  const legends = rng.shuffle(pool.filter((c) => c.rarity === "legend")).slice(0, 2);
  const plain = pool.filter((c) => c.rarity !== "legend");
  // 세력이 켜지도록 "본거지 계열" 하나에서 세 장을 먼저 뽑습니다(세력은 같은 계열 3장부터).
  // 무작위로만 뽑으면 세력이 켜지는 덱이 셋 가운데 하나뿐이라, 두 사람 가운데 한쪽만 세력을 갖는 일이 잦았습니다.
  // 본거지는 후보에 세 장 이상 있는 계열 가운데 시드로 고릅니다(늘 가장 큰 계열만 나오지 않게).
  /** @type {Map<string, typeof plain>} */
  const byPantheon = new Map();
  for (const c of plain) {
    if (!c.pantheonSlug) continue;
    byPantheon.set(c.pantheonSlug, [...(byPantheon.get(c.pantheonSlug) ?? []), c]);
  }
  const homes = [...byPantheon.values()].filter((list) => list.length >= FACTION_CORE);
  const core = homes.length ? rng.shuffle(rng.shuffle(homes)[0]).slice(0, FACTION_CORE) : [];
  // 나머지 자리는 본거지에서 뽑은 것을 뺀 후보에서 무작위로 채웁니다.
  const others = rng
    .shuffle(plain.filter((c) => !core.includes(c)))
    .slice(0, FIGURE_COUNT - legends.length - core.length);
  const ids = [...legends, ...core, ...others].map((c) => c.id);
  // 기본 카드 넷을 더하고, 장마다 고유 번호를 붙여 섞습니다.
  const all = [...ids, "quill", "quill", "shelf", "shelf"];
  return all.map((id, i) => ({ uid: `${prefix}-${i}`, id, up: false }));
}

/**
 * 덱에 맞는 무구를 고릅니다. 덱에 주인(무구를 쓰던 신·영웅)이 있는 무구를 먼저, 모자라면 나머지에서 채웁니다.
 * 주인 카드를 내면 무구가 강해지므로, 주인이 덱에 있는 무구를 줘야 그 규칙이 듀얼에서도 살아납니다.
 * @param {DuelCard[]} deck @param {number} seed
 * @returns {DuelArm[]}
 */
export function pickArmaments(deck, seed) {
  const rng = createRng(seed);
  // Set: 같은 값이 한 번만 들어가는 묶음. has()로 "덱에 이 인물이 있나"를 빠르게 봅니다.
  const figures = new Set(deck.map((c) => getCard(c.id).figureSlug));
  const owned = ARMAMENTS.filter((arm) => arm.owners.some((slug) => figures.has(slug)));
  const rest = ARMAMENTS.filter((arm) => !owned.includes(arm));
  return [...rng.shuffle(owned), ...rng.shuffle(rest)].slice(0, DUEL_ARMS).map((arm) => ({ id: arm.id, cd: 0 }));
}

/** 덱의 신화 계열로 켜진 세력 효과를 셉니다(한 판과 같은 기준: 3장이면 1단계, 5장이면 2단계). @param {DuelCard[]} deck */
const perksOfDeck = (deck) => perksOf(factionStatus(deck.map((c) => getCard(c.id).pantheonSlug ?? null)));

/**
 * 세력 효과를 듀얼의 말로 풀어 씁니다. 한 판의 설명(describePerk)을 쓰되 듀얼에서 뜻이 달라지는 것만 바꿉니다.
 * @param {string} kind @param {number} value
 */
export function describeDuelPerk(kind, value) {
  // 한 판에서는 전투가 끝난 뒤 회복하지만 듀얼은 한 번의 전투라, 체력이 절반 아래로 처음 떨어질 때 회복합니다.
  if (kind === "endHeal") return `체력이 절반 이하가 되면 한 번 체력 ${value} 회복`;
  // 공명(같은 계열 카드를 이어 내기)은 듀얼에 없는 규칙이라 이 효과는 쉽니다.
  if (kind === "resonanceBoost") return "공명 강화(듀얼에는 공명이 없어 쉼)";
  return describePerk(/** @type {import("#entities/faction/index.js").PerkKind} */ (kind), value).replace(
    "모든 적에게",
    "상대에게",
  );
}

/**
 * @param {string} name @param {string} classId @param {DuelCard[]} deck @param {number} seed 무구를 고를 시드
 * @returns {Duelist}
 */
function makeDuelist(name, classId, deck, seed) {
  const cls = getClass(classId);
  const maxHp = DUEL_HP + (cls.passive === "maxHp" ? cls.value : 0);
  return {
    name,
    classId,
    hp: maxHp,
    maxHp,
    block: 0,
    energy: 0,
    statuses: { strength: 0, weak: 0, vulnerable: 0, erosion: 0, evade: 0, foundation: 0 },
    raged: false,
    draw: deck,
    hand: [],
    discard: [],
    exhaust: [],
    armaments: pickArmaments(deck, seed),
    perks: perksOfDeck(deck),
    played: [],
    reborn: false,
  };
}

/** @param {Duelist} p @param {string} kind */
// 그 플레이어의 클래스가 이 종류의 능력을 가졌으면 그 값을, 아니면 0을 돌려줍니다.
// (능력마다 if를 따로 쓰지 않고 "값이 0보다 큰가"로 한 번에 다루려는 것)
const passive = (p, kind) => {
  const cls = getClass(p.classId);
  return cls.passive === kind ? cls.value : 0;
};

/** @param {DuelState} state @param {0 | 1} side @param {number} count */
// 카드를 뽑습니다(손이 가득 차면 멈추고, 더미가 떨어지면 버린 카드를 섞어 다시 씀).
function drawCards(state, side, count) {
  const p = state.players[side];
  for (let i = 0; i < count; i += 1) {
    if (p.hand.length >= MAX_HAND) return;
    if (p.draw.length === 0) {
      if (p.discard.length === 0) return;
      p.draw = roll(state, (rng) => rng.shuffle(p.discard));
      p.discard = [];
    }
    const card = p.draw.shift();
    if (card) p.hand.push(card);
  }
}

/**
 * 듀얼을 시작합니다. 첫 차례는 플레이어 1이고, 넘기기 화면부터 보여 줍니다.
 * @param {{ seed: number, classes: [string, string], names?: [string, string] }} options
 * @returns {DuelState}
 */
export function startDuel({ seed, classes, names = ["플레이어 1", "플레이어 2"] }) {
  const rng = createRng(seed);
  const decks = /** @type {[DuelCard[], DuelCard[]]} */ (
    classes.map((id, i) => rng.shuffle(buildDeck(id, seed + i * 7919, `p${i + 1}`)))
  );
  /** @type {DuelState} */
  const state = {
    seed,
    rng: rng.state,
    turn: 0,
    active: 0,
    phase: "handoff",
    winner: null,
    players: [
      makeDuelist(names[0], classes[0], decks[0], seed + 104729),
      makeDuelist(names[1], classes[1], decks[1], seed + 104729 * 2),
    ],
    log: [],
  };
  // 전투 시작 능력: 방어, 힘, 상대 약화·취약
  for (const side of /** @type {const} */ ([0, 1])) {
    const p = state.players[side];
    const foe = state.players[side === 0 ? 1 : 0];
    p.block += passive(p, "startBlock");
    p.statuses.strength += passive(p, "startStrength");
    foe.statuses.weak += passive(p, "weakenFoe");
    foe.statuses.vulnerable += passive(p, "vulnFoe");
  }
  log(
    state,
    `${state.players[0].name}(${getClass(classes[0]).name})와 ${state.players[1].name}(${getClass(classes[1]).name})의 듀얼이 시작됩니다.`,
  );
  // 세력의 전투 시작 효과. 한 판에서 "모든 적"에게 거는 효과는 듀얼에서 상대 한 사람에게 겁니다.
  for (const side of /** @type {const} */ ([0, 1])) applyStartPerks(state, side);
  beginTurn(state);
  return state;
}

/**
 * 세력의 전투 시작 효과를 겁니다. 켜진 효과가 없으면 아무것도 하지 않습니다.
 * @param {DuelState} state @param {0 | 1} side
 */
function applyStartPerks(state, side) {
  const p = state.players[side];
  const foe = state.players[side === 0 ? 1 : 0];
  const k = p.perks;
  const parts = [];
  if (k.startBlock) {
    p.block += k.startBlock;
    parts.push(`방어 ${k.startBlock}`);
  }
  if (k.startStrength) {
    p.statuses.strength += k.startStrength;
    parts.push(`힘 ${k.startStrength}`);
  }
  for (const [kind, status, label] of /** @type {const} */ ([
    ["startWeakAll", "weak", "약화"],
    ["startVulnAll", "vulnerable", "취약"],
    ["startErosionAll", "erosion", "침식"],
  ])) {
    if (!k[kind]) continue;
    foe.statuses[status] += k[kind];
    parts.push(`상대에게 ${label} ${k[kind]}`);
  }
  if (k.startDamageAll) {
    // 방어가 먼저 깎입니다(상대가 시작 방어를 가진 클래스일 수 있음).
    const absorbed = Math.min(foe.block, k.startDamageAll);
    foe.block -= absorbed;
    foe.hp -= k.startDamageAll - absorbed;
    parts.push(`상대에게 피해 ${k.startDamageAll - absorbed}`);
  }
  if (parts.length) log(state, `${p.name}의 세력: ${parts.join(", ")}`, side);
}

/** 차례가 시작될 때: 침식, 능력, 세력, 무구 대기시간, 에너지, 뽑기 @param {DuelState} state */
function beginTurn(state) {
  state.turn += 1;
  const side = state.active;
  const p = state.players[side];
  const first = state.turn <= 2;
  if (!first) p.block = 0;
  if (p.statuses.erosion > 0) {
    p.hp -= p.statuses.erosion;
    log(state, `${p.name}: 침식으로 체력 ${p.statuses.erosion} 잃음`, side);
    p.statuses.erosion -= 1;
    applyRage(state, p);
    if (checkOver(state)) return;
  }
  // 클래스 능력과 세력 효과를 더합니다(?? 0: 그 세력 효과가 없으면 0).
  p.block += passive(p, "turnBlock") + (p.perks.turnBlock ?? 0) + p.statuses.foundation;
  const heal = passive(p, "turnHeal") + (p.perks.turnHeal ?? 0);
  if (heal) p.hp = Math.min(p.maxHp, p.hp + heal);
  p.statuses.evade = passive(p, "evade");
  // 무구의 대기시간은 자기 차례가 올 때마다 1씩 줄어듭니다(첫 차례 제외, 전투에 한 번만 쓰는 무구는 줄지 않음).
  if (!first)
    for (const arm of p.armaments) if (!isOncePerBattle(getArmament(arm.id))) arm.cd = Math.max(0, arm.cd - 1);
  let energy = DUEL_ENERGY + (first ? passive(p, "firstEnergy") + (p.perks.firstEnergy ?? 0) : 0);
  const blood = passive(p, "bloodcast");
  if (blood) {
    p.hp -= blood;
    energy += 1;
    applyRage(state, p);
    if (checkOver(state)) return;
  }
  let extra = passive(p, "turnDraw") + (first ? (p.perks.firstDraw ?? 0) : 0);
  if (passive(p, "gamble")) {
    const pick = roll(state, (rng) => rng.int(0, 2));
    if (pick === 0) energy += 1;
    else if (pick === 1) extra += 1;
    else p.statuses.strength += 1;
    log(state, `${p.name}: 운에 맡긴 결과 ${["에너지 1", "카드 1장", "힘 1"][pick]}`, side);
  }
  p.energy = energy;
  drawCards(state, side, DUEL_HAND + extra);
}

/**
 * 체력이 절반 아래로 떨어졌을 때 한 번씩 켜지는 것. 체력이 줄어드는 곳마다 부릅니다.
 * - 광전사 같은 클래스: 힘을 얻습니다(rage).
 * - 세력의 회복 효과(endHeal): 한 판에서는 전투가 끝난 뒤 회복하지만, 듀얼에는 "전투 뒤"가 없어 이때 회복합니다.
 * @param {DuelState} state @param {Duelist} who
 */
function applyRage(state, who) {
  if (who.hp <= 0 || who.hp > who.maxHp / 2) return;
  const rage = passive(who, "rage");
  if (rage && !who.raged) {
    who.raged = true;
    who.statuses.strength += rage;
  }
  const rebirth = who.perks.endHeal ?? 0;
  if (rebirth && !who.reborn) {
    who.reborn = true;
    who.hp = Math.min(who.maxHp, who.hp + rebirth);
    log(state, `${who.name}의 세력: 체력 ${rebirth} 회복`, state.players[0] === who ? 0 : 1);
  }
}

/** @param {DuelState} state */
// 누가 쓰러졌는지 보고 승자를 정합니다.
function checkOver(state) {
  for (const side of /** @type {const} */ ([0, 1])) {
    if (state.players[side].hp <= 0) {
      state.players[side].hp = 0;
      state.phase = "over";
      state.winner = side === 0 ? 1 : 0;
      log(state, `${withJosa(state.players[state.winner].name, "이/가")} 이겼습니다.`);
      return true;
    }
  }
  return false;
}

/** 넘기기 화면에서 패를 펼칩니다 @param {DuelState} prev */
export function reveal(prev) {
  if (prev.phase !== "handoff") return prev;
  const state = clone(prev);
  state.phase = "play";
  return state;
}

/** @param {DuelState} state @param {string} uid */
// 카드를 낼 수 있는지와, 못 내면 그 까닭
export function canPlayDuel(state, uid) {
  if (state.phase !== "play") return { ok: false, reason: "지금은 카드를 낼 수 없습니다." };
  const p = state.players[state.active];
  const instance = p.hand.find((c) => c.uid === uid);
  if (!instance) return { ok: false, reason: "손에 없는 카드입니다." };
  const card = getCard(instance.id, instance.up);
  if (card.cost > p.energy) return { ok: false, reason: `에너지가 부족합니다. (필요 ${card.cost}, 남은 ${p.energy})` };
  return { ok: true, reason: "" };
}

/**
 * 상대에게 피해를 줍니다. 방어·비행·관통을 반영하고 반격(가시)을 돌려받습니다.
 * @param {DuelState} state @param {0 | 1} from @param {number} amount @param {boolean} pierce
 */
function strike(state, from, amount, pierce) {
  const attacker = state.players[from];
  const target = state.players[from === 0 ? 1 : 0];
  let value = amount;
  if (target.statuses.vulnerable > 0) value = Math.floor(value * 1.5);
  if (target.statuses.evade > 0) {
    value = Math.floor(value / 2);
    target.statuses.evade -= 1;
  }
  const absorbed = pierce ? 0 : Math.min(target.block, value);
  target.block -= absorbed;
  const lost = value - absorbed;
  target.hp -= lost;
  // 반격은 살아 있을 때만 돌려줍니다. 쓰러뜨린 공격에는 반격이 없어, 먼저 쓰러진 쪽이 집니다.
  const thorns = passive(target, "thorns");
  if (thorns && target.hp > 0) attacker.hp -= thorns;
  applyRage(state, target);
  applyRage(state, attacker);
  return lost;
}

/**
 * 효과 목록을 차례로 겁니다. 카드와 무구가 함께 씁니다.
 * 피해·약화·취약·침식은 상대에게, 방어·회복·힘·뽑기·에너지·정화는 자신에게 겁니다.
 * 수치는 이미 계산된 값(scaleEffects·armEffects의 결과)으로 받습니다.
 * @param {DuelState} state @param {0 | 1} side 효과를 쓰는 쪽
 * @param {{ op: string, value: number, times?: number, pierce?: boolean }[]} effects
 * @param {string[]} parts 기록에 적을 말(여기에 더함)
 * @param {boolean} pierce 모든 피해가 방어를 뚫는지(클래스 능력). 효과에 pierce가 있으면 그 효과만 뚫습니다.
 */
function applyEffects(state, side, effects, parts, pierce) {
  const p = state.players[side];
  const foe = state.players[side === 0 ? 1 : 0];
  for (const effect of effects) {
    switch (effect.op) {
      case "damage": {
        let dealt = 0;
        // times: 여러 번 때리는 효과. 한 번마다 방어·피해 절반을 따로 계산합니다.
        for (let i = 0; i < (effect.times ?? 1); i += 1)
          dealt += strike(state, side, effect.value, pierce || Boolean(effect.pierce));
        parts.push(`피해 ${dealt}`);
        break;
      }
      case "block":
        p.block += effect.value;
        parts.push(`방어 ${effect.value}`);
        break;
      case "heal":
        p.hp = Math.min(p.maxHp, p.hp + effect.value);
        parts.push(`체력 ${effect.value} 회복`);
        break;
      case "draw":
        drawCards(state, side, effect.value);
        parts.push(`카드 ${effect.value}장`);
        break;
      case "energy":
        p.energy += effect.value;
        parts.push(`에너지 ${effect.value}`);
        break;
      case "strength":
        p.statuses.strength += effect.value;
        parts.push(`힘 ${effect.value}`);
        break;
      case "foundation":
        p.statuses.foundation += effect.value;
        parts.push(`매 턴 방어 ${effect.value}`);
        break;
      case "erosion":
      case "weak":
      case "vulnerable":
        foe.statuses[effect.op] += effect.value;
        parts.push(`상대에게 ${{ erosion: "침식", weak: "약화", vulnerable: "취약" }[effect.op]} ${effect.value}`);
        break;
      case "cleanse":
        // 정화: 내게 걸린 약화·취약·침식을 지웁니다(무구의 효과).
        p.statuses.weak = 0;
        p.statuses.vulnerable = 0;
        p.statuses.erosion = 0;
        parts.push("약화·취약·침식을 씻어 냄");
        break;
      default:
        break;
    }
  }
}

/**
 * 카드를 냅니다. 피해·약화·취약·침식은 상대에게, 방어·회복·힘·뽑기·에너지는 자신에게 겁니다.
 * @param {DuelState} prev @param {string} uid
 */
export function playDuelCard(prev, uid) {
  if (!canPlayDuel(prev, uid).ok) return prev;
  const state = clone(prev);
  const side = state.active;
  const foeSide = side === 0 ? 1 : 0;
  const p = state.players[side];
  const foe = state.players[foeSide];
  const index = p.hand.findIndex((c) => c.uid === uid);
  const [instance] = p.hand.splice(index, 1);
  const card = getCard(instance.id, instance.up);
  p.energy -= card.cost;
  /** @type {string[]} */
  const parts = [];
  // 클래스의 피해 보너스는 힘처럼 피해에 더해집니다. 그래서 힘에 얹어 같은 계산식(scaleEffects)에 넘깁니다.
  const scaler = { strength: p.statuses.strength + passive(p, "damageBonus"), weak: p.statuses.weak };
  applyEffects(state, side, scaleEffects(scaler, card.effects, 1), parts, passive(p, "pierce") > 0);
  // 무구의 주인 판정에 쓰도록, 낸 인물을 적어 둡니다.
  if (card.figureSlug && !p.played.includes(card.figureSlug)) p.played.push(card.figureSlug);
  if (card.type === "attack") {
    const steal = passive(p, "lifesteal");
    if (steal) p.hp = Math.min(p.maxHp, p.hp + steal);
    const poison = passive(p, "poison");
    if (poison) foe.statuses.erosion += poison;
  }
  if (card.exhaust || card.type === "power") p.exhaust.push(instance);
  else p.discard.push(instance);
  log(state, `${p.name}: ${card.name} — ${parts.join(", ") || "효과 없음"}`, side);
  applyRage(state, p);
  checkOver(state);
  return state;
}

/**
 * 무구를 휘두르면 어떻게 되는지 미리 봅니다(화면의 버튼 설명과 실제 사용이 같은 값을 씀).
 * - withOwner: 이 듀얼에서 주인 카드를 낸 적이 있는지
 * - 주인과 함께이고 무구의 보너스가 power면 효과가 강해집니다. return이면 효과는 그대로이고 대기시간 없이 돌아옵니다.
 * @param {DuelState} state @param {string} id
 */
export function previewDuelArmament(state, id) {
  const p = state.players[state.active];
  const arm = getArmament(id);
  const withOwner = arm.owners.some((slug) => p.played.includes(slug));
  const effects = armEffects(p.statuses, arm.effects, withOwner && arm.bonus === "power");
  return { arm, withOwner, effects };
}

/** 무구를 쓸 수 있는지와, 쓸 수 없다면 그 이유 @param {DuelState} state @param {string} id */
export function canUseDuelArmament(state, id) {
  if (state.phase !== "play") return { ok: false, reason: "지금은 무구를 쓸 수 없습니다." };
  const p = state.players[state.active];
  const slot = p.armaments.find((a) => a.id === id);
  if (!slot) return { ok: false, reason: "지니지 않은 무구입니다." };
  const arm = getArmament(id);
  if (slot.cd > 0)
    return {
      ok: false,
      reason: isOncePerBattle(arm)
        ? `${withJosa(arm.name, "은/는")} 이번 듀얼에서 이미 썼습니다.`
        : `${withJosa(arm.name, "은/는")} ${slot.cd}턴 뒤에 다시 쓸 수 있습니다.`,
    };
  if (arm.cost > p.energy) return { ok: false, reason: `에너지가 부족합니다. (필요 ${arm.cost}, 남은 ${p.energy})` };
  return { ok: true, reason: "" };
}

/**
 * 무구를 휘두릅니다. 에너지를 내고, 효과를 걸고, 대기시간을 겁니다.
 * @param {DuelState} prev @param {string} id
 */
export function useDuelArmament(prev, id) {
  if (!canUseDuelArmament(prev, id).ok) return prev;
  const state = clone(prev);
  const side = state.active;
  const p = state.players[side];
  const { arm, withOwner, effects } = previewDuelArmament(state, id);
  p.energy -= arm.cost;
  /** @type {string[]} */
  const parts = withOwner ? [`${withJosa(arm.owner, "과/와")} 함께`] : [];
  applyEffects(state, side, effects, parts, false);
  const slot = /** @type {DuelArm} */ (p.armaments.find((a) => a.id === id));
  const returns = withOwner && arm.bonus === "return";
  slot.cd = returns ? 0 : arm.cooldown;
  if (returns) parts.push(`${withJosa(arm.name, "이/가")} 손으로 돌아옴`);
  log(state, `${p.name}: ${arm.name} — ${parts.join(", ")}`, side);
  applyRage(state, p);
  checkOver(state);
  return state;
}

/**
 * 차례를 끝냅니다. 소환한 것이 공격하고, 손을 버리고, 넘기기 화면으로 갑니다.
 * @param {DuelState} prev
 */
export function endDuelTurn(prev) {
  if (prev.phase !== "play") return prev;
  const state = clone(prev);
  const side = state.active;
  const p = state.players[side];
  const summon = passive(p, "summon");
  if (summon) {
    const lost = strike(state, side, summon, false);
    log(state, `${p.name}: 소환한 것이 피해 ${lost}`, side);
    if (checkOver(state)) return state;
  }
  const kept = p.hand.filter((c) => getCard(c.id, c.up).retain);
  p.discard.push(...p.hand.filter((c) => !getCard(c.id, c.up).retain));
  p.hand = kept;
  if (p.statuses.weak > 0) p.statuses.weak -= 1;
  if (p.statuses.vulnerable > 0) p.statuses.vulnerable -= 1;
  state.active = side === 0 ? 1 : 0;
  state.phase = "handoff";
  beginTurn(state);
  return state;
}

/** startDuel이 만드는 상태 이상 칸. 하나라도 빠지면 피해 계산이 NaN이 됩니다. */
const STATUS_KEYS = /** @type {const} */ (["strength", "weak", "vulnerable", "erosion", "evade", "foundation"]);

/**
 * 저장해 둔 듀얼을 이어 할 수 있는지 확인합니다. 모양이 다르거나 지금은 없는 카드를 가리키면 버립니다.
 * @param {any} saved @returns {saved is DuelState}
 */
export function isDuelUsable(saved) {
  if (!saved || typeof saved !== "object" || !Array.isArray(saved.players) || saved.players.length !== 2) return false;
  // 차례·단계가 맞지 않으면 화면이 없는 플레이어나 승자를 그리려다 멈춥니다.
  if (![0, 1].includes(saved.active) || !["handoff", "play", "over"].includes(saved.phase)) return false;
  if (saved.phase === "over" && ![0, 1].includes(saved.winner)) return false;
  // 카드 더미가 모두 지금 있는 카드인지
  const pile = (/** @type {unknown} */ list) =>
    Array.isArray(list) && list.every((c) => c && typeof c.id === "string" && hasCard(c.id));
  return saved.players.every(
    (/** @type {any} */ p) =>
      p &&
      hasClass(p.classId) &&
      Number.isFinite(p.hp) &&
      typeof p.statuses === "object" &&
      p.statuses !== null &&
      STATUS_KEYS.every((key) => Number.isFinite(p.statuses[key])) &&
      pile(p.draw) &&
      pile(p.hand) &&
      pile(p.discard) &&
      pile(p.exhaust) &&
      // 무구·세력이 생기기 전에 저장한 듀얼에는 아래 칸이 없습니다(migrateDuel이 채움). 있으면 모양을 봅니다.
      (p.armaments === undefined ||
        (Array.isArray(p.armaments) &&
          p.armaments.every(
            (/** @type {any} */ a) => a && typeof a.id === "string" && hasArmament(a.id) && Number.isFinite(a.cd),
          ))) &&
      (p.perks === undefined ||
        (typeof p.perks === "object" && p.perks !== null && Object.values(p.perks).every(Number.isFinite))) &&
      (p.played === undefined || (Array.isArray(p.played) && p.played.every((slug) => typeof slug === "string"))),
  );
}

/**
 * 예전에 저장한 듀얼을 지금 모양으로 맞춥니다. 무구·세력이 없던 때의 듀얼은 무구 없이, 세력 없이 이어 둡니다
 * (두던 도중에 규칙이 바뀌지 않게). isDuelUsable을 통과한 값에만 씁니다.
 * @param {DuelState} saved @returns {DuelState}
 */
export function migrateDuel(saved) {
  // 이미 지금 모양이면 그대로 돌려줍니다(새 객체를 만들지 않음).
  if (saved.players.every((p) => p.armaments && p.perks && p.played)) return saved;
  return {
    ...saved,
    players: /** @type {[Duelist, Duelist]} */ (
      saved.players.map((p) => ({
        ...p,
        armaments: p.armaments ?? [],
        perks: p.perks ?? {},
        played: p.played ?? [],
        reborn: p.reborn ?? false,
      }))
    ),
  };
}
