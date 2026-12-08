import { ARMAMENT_SLOTS, ARMAMENTS, hasArmament, HIDDEN_ARMAMENTS } from "#entities/armament/index.js";
import {
  BATTLEFIELDS,
  battlefieldsOf,
  getBattlefield,
  hasBattlefield,
  isFieldEnabled,
} from "#entities/battlefield/index.js";
import { partnerOf } from "#entities/bond/index.js";
import { FIGURE_CARDS, getCard, hasCard } from "#entities/card/index.js";
import { ENCOUNTERS, getEnemy, hasEnemy } from "#entities/enemy/index.js";
import { figuresOf, getPantheon, PANTHEONS } from "#entities/figure/index.js";
import { factionStatus, perksOf } from "#entities/faction/index.js";
import { generateMap, NODE_INFO, reachableNodes } from "#entities/map/index.js";
import { hasRelic, RELICS } from "#entities/relic/index.js";
import { createRng, rollWith, withJosa } from "#shared/lib/index.js";

import { bonusOf, startCombat } from "./combat.js";
import { EVENTS, getEvent, hasEvent, HIDDEN_EVENT, HIDDEN_EVENT_CHANCE } from "./events.js";
import { clampOblivion, OBLIVION_MAX, oblivionEffects } from "./oblivion.js";

/**
 * 한 판의 흐름. 모든 함수는 run을 복사해 새 run을 돌려줍니다.
 *
 * 한 판(run) = 3개의 장(act), 장마다 지도(7층 + 보스). 칸에 들어가면 판의 "단계(phase)"가 바뀌고,
 * 화면은 단계에 맞는 화면을 그립니다: map 지도 → battle 전투 → reward 보상 → map … → victory·defeat
 * 그 밖에 rest 쉼터, shrine 성소, event 사건, pick 카드 고르기, gear 장착이 있습니다.
 *
 * 타입: Phase 단계 / PickRequest 카드 고르기 요청(덜어 내기·강화, 몇 장, 끝나고 갈 단계)
 *       Reward 전투 보상 / Run 판 전체(시드·난수 상태·체력·덱·유물·무구·지도·지금 단계와 그 단계의 상태·통계)
 *       offers·picks: 보상으로 제시된 카드와 그 가운데 고른 카드(판이 끝나면 기록의 카드 통계로 옮김)
 * @typedef {import("./combat.js").CardInstance} CardInstance
 * @typedef {import("./combat.js").CombatState} CombatState
 * @typedef {"map" | "battle" | "reward" | "rest" | "shrine" | "event" | "pick" | "gear" | "victory" | "defeat"} Phase
 * @typedef {{ purpose: "remove" | "upgrade", count: number, title: string, then: Phase, cost?: { hp?: number } }} PickRequest
 * @typedef {{
 *   cards: string[], relics: string[], relicPick: boolean, cardTaken: boolean, relicTaken: boolean, title: string,
 *   armaments?: string[], armamentTaken?: boolean,
 * }} Reward
 * @typedef {{
 *   version: number, seed: number, rng: number, guide: string,
 *   hp: number, maxHp: number, deck: CardInstance[], relics: string[], ankhUsed: boolean, armaments: string[],
 *   act: 1 | 2 | 3, map: import("#entities/map/index.js").ActMap, position: { row: number, lane: number } | null,
 *   fields?: Record<1 | 2 | 3, string>, rift?: { field: string } | null,
 *   phase: Phase, combat: CombatState | null, reward: Reward | null, event: string | null, pick: PickRequest | null,
 *   lastEncounter: string, nextUid: number, notice: string | null, path: string[], recorded?: boolean,
 *   daily?: string | null, discovered?: string[], oblivion?: number, unlocked?: number,
 *   offers?: string[], picks?: string[],
 *   stats: { floors: number, battles: number, elites: number, bosses: number, defeatedBy: string | null },
 * }} Run
 */

// 저장 형식의 버전. 판의 모양을 바꾸면 이 숫자를 올리고 migrateRun에 옮기는 규칙을 더합니다.
const RUN_VERSION = 2;
// 시작 체력
export const START_HP = 72;

// 판을 통째로 깊은 복사합니다(combat.js의 clone과 같은 까닭).
/** @param {Run} run */
const clone = (run) => structuredClone(run);

// 판의 난수 상태로 한 번 굴립니다(짧은 이름으로 쓰려고 다시 이름 붙임).
const roll = rollWith;

// 덱에 넣을 카드 한 장을 만듭니다. 같은 카드가 여러 장이어도 구별되게 장마다 고유 번호(uid)를 줍니다.
/** @param {Run} run @param {string} id @param {boolean} [up] @returns {CardInstance} */
function makeCard(run, id, up = false) {
  run.nextUid += 1;
  return { uid: `c${run.nextUid}`, id, up };
}

/** 길잡이로 고를 수 있는 신화 계열 (신이 셋 이상) */
export const GUIDE_PANTHEONS = PANTHEONS.filter((p) => figuresOf(p.slug).length >= 3);

// 새 판에서 고를 길잡이 계열 셋. 같은 시드면 같은 셋이 나옵니다.
/** @param {number} seed */
export function guideOptions(seed) {
  return createRng(seed).sample(GUIDE_PANTHEONS, 3);
}

// 길잡이 계열이 시작 덱에 넣어 주는 카드 둘: 희귀 하나(계열의 둘째 인물)와 일반 하나
/** @param {string} pantheonSlug */
export function guideCards(pantheonSlug) {
  const figures = figuresOf(pantheonSlug);
  const rare = figures.find((f) => f.order === 2) ?? figures[0];
  const common = figures.find((f) => f.order >= 4) ?? figures.find((f) => f.order === 3) ?? figures[1];
  return [rare.slug, common.slug];
}

/**
 * 새 판을 만듭니다.
 * @param {{ seed: number, guide: string, daily?: string | null, hidden?: boolean, oblivion?: number }} options
 * oblivion: 망각 단계(난이도). 오늘의 신화는 모두 같은 조건으로 겨루므로 늘 0단계입니다.
 * @returns {Run}
 */
export function createRun({ seed, guide, daily = null, hidden = false, oblivion = 0 }) {
  // 오늘의 신화는 난이도를 늘 0으로 둡니다.
  const level = daily ? 0 : clampOblivion(oblivion);
  const startHp = START_HP - oblivionEffects(level).startHpCut;
  /** @type {Run} */
  const run = {
    version: RUN_VERSION,
    seed,
    // 판의 난수 상태. 지도·전장도 같은 시드에서 나오므로, 서로 다른 수를 섞어(^) 같은 난수 줄을 쓰지 않게 합니다.
    rng: seed ^ 0x5bd1e995,
    guide,
    hp: startHp,
    maxHp: startHp,
    deck: [],
    relics: [],
    armaments: [],
    ankhUsed: false,
    act: 1,
    map: generateMap(1, seed),
    fields: fieldsFor(seed),
    rift: null,
    position: null,
    phase: "map",
    combat: null,
    reward: null,
    event: null,
    pick: null,
    lastEncounter: "",
    nextUid: 0,
    notice: null,
    path: [],
    daily,
    discovered: [],
    oblivion: level,
    stats: { floors: 0, battles: 0, elites: 0, bosses: 0, defeatedBy: null },
  };
  // 시작 덱: 필봉 5장 + 서가 4장 + 길잡이 카드 2장. Array.from({ length: 5 }, 함수)는 길이 5인 배열을 만들어 채웁니다.
  const ids = [
    ...Array.from({ length: 5 }, () => "quill"),
    ...Array.from({ length: 4 }, () => "shelf"),
    ...guideCards(guide),
  ];
  run.deck = ids.map((id) => makeCard(run, id));

  // 길잡이 신화에 전해지는 무구가 있으면 그것을, 없으면 아무 무구나 하나 들고 떠납니다.
  const native = ARMAMENTS.filter((a) => a.pantheon === guide);
  run.armaments = [roll(run, (rng) => rng.pick(native.length ? native : ARMAMENTS)).id];

  // 히든 캐릭터와 함께 시작하면 유신과 영혼의 검을 처음부터 듭니다. (무구 자리와 따로)
  if (hidden) {
    run.deck.push(makeCard(run, "ryushin"));
    run.armaments.push("soul-sword");
  }
  return run;
}

/**
 * 한 판이 지날 전장: 장마다 그 영역의 전장 하나. 시드로 정하므로 같은 시드(오늘의 신화)는 같은 전장입니다.
 * pick은 영역의 후보 전장을 줍니다(백오피스가 아직 반영하지 않은 설정으로 미리 볼 때 바꿔 넣음).
 * @param {number} seed @param {typeof battlefieldsOf} [pick] @returns {Record<1 | 2 | 3, string>}
 */
export function fieldsFor(seed, pick = battlefieldsOf) {
  const rng = createRng(seed ^ 0x2545f491);
  return {
    1: rng.pick(pick("sanctuary")).id,
    2: rng.pick(pick("divine")).id,
    3: rng.pick(pick("outer")).id,
  };
}

// 카드에 끼운 무구들의 id
/** @param {Run} run */
export const equippedArms = (run) => run.deck.map((c) => c.gear?.arm).filter((id) => typeof id === "string");

// 다른 카드에 끼울 수 있는 탈것·동반자 카드인지
/** @param {CardInstance} instance */
export const isPartnerCard = (instance) => Boolean(partnerOf(getCard(instance.id).figureSlug));

// 장착할 수 있는 카드: 신·영웅의 카드 (기본 카드 제외)
/** @param {CardInstance} instance */
export const canWearGear = (instance) => Boolean(getCard(instance.id).figureSlug);

// 지도에서 장착 화면을 엽니다. 조건이 맞지 않으면 받은 판을 그대로 돌려줍니다(아무 일도 일어나지 않음).
/** @param {Run} prev */
export function openGear(prev) {
  if (prev.phase !== "map") return prev;
  const run = clone(prev);
  run.phase = "gear";
  return run;
}

// 장착 화면을 닫고 지도로 돌아갑니다
/** @param {Run} prev */
export function closeGear(prev) {
  if (prev.phase !== "gear") return prev;
  const run = clone(prev);
  run.phase = "map";
  return run;
}

/**
 * 카드에 무구를 끼우거나(id) 뺍니다(null). 다른 카드에 끼워 둔 무구라면 옮겨 끼웁니다.
 * @param {Run} prev @param {string} uid @param {string | null} armId
 */
export function equipArm(prev, uid, armId) {
  const target = prev.deck.find((c) => c.uid === uid);
  if (prev.phase !== "gear" || !target || !canWearGear(target)) return prev;
  if (armId !== null && !prev.armaments.includes(armId)) return prev;
  const run = clone(prev);
  // 덱의 모든 카드를 돌며: 다른 카드가 끼고 있던 같은 무구는 빼고, 고른 카드에는 끼우거나 뺍니다.
  run.deck = run.deck.map((c) => {
    const gear = { ...c.gear };
    if (armId !== null && gear.arm === armId) delete gear.arm;
    if (c.uid === uid) {
      if (armId === null) delete gear.arm;
      else gear.arm = armId;
    }
    // 장착이 하나도 남지 않으면 gear 칸 자체를 없앱니다(빈 객체를 저장하지 않게).
    return Object.keys(gear).length ? { ...c, gear } : { uid: c.uid, id: c.id, up: c.up };
  });
  return run;
}

/**
 * 카드에 탈것·동반자 카드를 끼우거나(partnerUid) 뺍니다(null). 끼운 카드는 덱에서 빠져 한 장이 되고, 빼면 돌아옵니다.
 * @param {Run} prev @param {string} uid @param {string | null} partnerUid
 */
export function equipPartner(prev, uid, partnerUid) {
  const target = prev.deck.find((c) => c.uid === uid);
  if (prev.phase !== "gear" || !target || !canWearGear(target)) return prev;
  const run = clone(prev);
  const host = /** @type {CardInstance} */ (run.deck.find((c) => c.uid === uid));

  // 먼저 지금 끼운 것을 덱으로 돌려놓습니다.
  const current = host.gear?.partner;
  if (current) {
    run.deck.push(current);
    host.gear = { ...host.gear };
    delete host.gear.partner;
    if (!Object.keys(host.gear).length) delete host.gear;
  }
  if (partnerUid === null) return run;
  const partner = run.deck.find((c) => c.uid === partnerUid);
  // 끼울 수 없는 경우(없는 카드, 자기 자신, 탈것·동반자가 아님, 이미 장착을 한 카드)에는 아무것도 바꾸지 않습니다.
  if (!partner || partner.uid === uid || !isPartnerCard(partner) || partner.gear) return prev;
  // 끼운 카드는 덱에서 빼고, 주인 카드의 gear에 담아 둡니다.
  run.deck = run.deck.filter((c) => c.uid !== partnerUid);
  host.gear = { ...host.gear, partner: { uid: partner.uid, id: partner.id, up: partner.up } };
  return run;
}

// 지금 장의 전장. 전장이 생기기 전에 저장된 판이면 시드로 다시 구합니다.
/** @param {Run} run */
export const currentField = (run) => getBattlefield((run.fields ?? fieldsFor(run.seed))[run.act]);

/**
 * 장의 보스 무리. 후보 가운데 판의 시드로 고르므로 같은 시드(오늘의 신화)는 같은 보스를 만나고,
 * 판의 난수(run.rng)를 쓰지 않아 다른 선택이 보스를 바꾸지 않습니다.
 * candidates는 보스 후보 무리(백오피스가 아직 반영하지 않은 설정으로 미리 볼 때 바꿔 넣음).
 * @param {number} seed @param {1 | 2 | 3} act @param {string[][]} [candidates] @returns {string[]}
 */
export function bossFor(seed, act, candidates = ENCOUNTERS[act].boss) {
  return createRng(seed ^ (act * 0x27d4eb2d) ^ 0x165667b1).pick(candidates);
}

/**
 * 전투에 넘길 전장 정보(전투 엔진은 엔티티의 전장 전체가 아니라 필요한 칸만 받음)
 * @param {import("#entities/battlefield/index.js").Battlefield} field @param {string} [name]
 * @returns {import("./combat.js").Field}
 */
const fieldInfo = (field, name = field.name) => ({
  id: field.id,
  name,
  kind: field.field,
  value: field.value,
  pantheons: field.pantheons,
});

// 무구 자리(3점)를 차지하는 보통 무구의 수. 히든 무구는 자리와 따로 듭니다.
/** @param {Run} run */
const normalArmaments = (run) => run.armaments.filter((id) => !HIDDEN_ARMAMENTS.some((a) => a.id === id)).length;

// 적 무리를 고릅니다. 같은 무리가 연달아 나오지 않게 합니다.
/** @param {Run} run @param {"easy" | "normal" | "elite"} pool */
function chooseEncounter(run, pool) {
  const options = ENCOUNTERS[run.act][pool];
  // 무리를 "a,b" 글자로 이어 직전 무리와 비교합니다.
  const fresh = options.filter((group) => group.join() !== run.lastEncounter);
  const group = roll(run, (rng) => rng.pick(fresh.length ? fresh : options));
  run.lastEncounter = group.join();
  return group;
}

/**
 * 전투를 시작합니다. 판의 덱·체력·유물·무구·세력 효과·전장을 전투 엔진에 넘깁니다.
 * @param {Run} run @param {string[]} enemyIds @param {CombatState["tier"]} tier
 * @param {import("./combat.js").Field} [field] 정하지 않으면 지금 장의 전장
 */
function beginBattle(run, enemyIds, tier, field = fieldInfo(currentField(run))) {
  run.phase = "battle";
  run.combat = startCombat({
    deck: run.deck,
    hp: run.hp,
    maxHp: run.maxHp,
    relics: run.relics,
    enemyIds,
    seed: roll(run, (rng) => rng.int(1, 2 ** 30)),
    tier,
    ankhUsed: run.ankhUsed,

    // 카드에 끼운 무구는 그 카드와 함께 터지므로 사서가 따로 휘두르지 않습니다.
    armaments: run.armaments.filter((id) => !equippedArms(run).includes(id)),
    // 덱의 카드 계열을 세어 켜진 세력 효과를 구합니다.
    perks: perksOf(factionStatus(run.deck.map((c) => getCard(c.id).pantheonSlug))),
    field,
    oblivion: run.oblivion ?? 0,
  });
}

/**
 * 지도에서 칸을 고릅니다. 갈 수 없는 칸이면 아무 일도 일어나지 않습니다.
 * @param {Run} prev @param {string} nodeId
 * @returns {Run}
 */
export function enterNode(prev, nodeId) {
  if (prev.phase !== "map") return prev;
  const node = reachableNodes(prev.map, prev.position).find((n) => n.id === nodeId);
  if (!node) return prev;
  const run = clone(prev);
  // 위치·지나온 길·층 수를 갱신하고, 칸의 종류에 따라 다음 단계를 정합니다.
  run.position = { row: node.row, lane: node.lane };
  run.path.push(node.id);
  run.stats.floors += 1;
  run.notice = null;

  switch (node.type) {
    case "battle":
      // 첫 두 층은 쉬운 무리만 나옵니다.
      beginBattle(run, chooseEncounter(run, node.row <= 1 ? "easy" : "normal"), "normal");
      break;
    case "elite":
      beginBattle(run, chooseEncounter(run, "elite"), "elite");
      break;
    // 이차원의 균열: 다른 영역의 전장 하나가 그림자처럼 겹치고, 정예와 싸웁니다.
    case "rift": {
      const here = currentField(run);
      const elsewhere = BATTLEFIELDS.filter((b) => b.realm !== here.realm);
      const usable = elsewhere.filter((b) => isFieldEnabled(b.id));
      const other = roll(run, (rng) => rng.pick(usable.length ? usable : elsewhere));
      run.rift = { field: other.id };
      beginBattle(run, chooseEncounter(run, "elite"), "elite", fieldInfo(other, `이차원 · ${other.name}의 그림자`));
      break;
    }
    case "boss":
      beginBattle(run, bossFor(run.seed, run.act), "boss");
      break;
    case "rest":
      run.phase = "rest";
      break;
    case "shrine":
      run.phase = "shrine";
      break;
    case "event":
      run.phase = "event";
      // 사건을 하나 고릅니다. 낮은 확률로 히든 사건이 열립니다(이미 유신을 가졌으면 열리지 않음).
      // 오늘의 신화는 모두 같은 조건으로 겨루므로 히든 사건이 열리지 않습니다.
      run.event = roll(run, (rng) =>
        !run.daily && !run.deck.some((c) => c.id === "ryushin") && rng.float() < HIDDEN_EVENT_CHANCE
          ? HIDDEN_EVENT.id
          : rng.pick(EVENTS.map((e) => e.id)),
      );
      break;
    default:
      break;
  }
  return run;
}

/** 보상 카드의 희귀도 가중치. 정예는 희귀가, 보스는 전설만 나옵니다. */
const RARITY_WEIGHTS = {
  normal: { common: 60, rare: 37, legend: 3 },
  elite: { common: 30, rare: 58, legend: 12 },
  boss: { common: 0, rare: 0, legend: 1 },
};

/**
 * 카드 보상 후보. 길잡이 계열 카드가 더 자주 나옵니다.
 * @param {Run} run @param {CombatState["tier"]} tier @param {{ pantheon?: string, count?: number }} [options]
 */
function rollCards(run, tier, { pantheon, count } = {}) {
  // 후보 수: 정해 주지 않으면 3장(유물 삼포가 있으면 4장)
  const total = count ?? (run.relics.includes("sampo") ? 4 : 3);
  /** @type {string[]} */
  const picked = [];
  return roll(run, (rng) => {
    // 후보를 하나씩 뽑습니다(guard는 무한 반복을 막는 횟수 제한).
    for (let guard = 0; picked.length < total && guard < 200; guard += 1) {
      const rarity = rng.weighted(RARITY_WEIGHTS[tier]);
      // 35% 확률로 길잡이 계열에서 뽑습니다(계열을 정해 준 경우는 그 계열에서만).
      const fromGuide = !pantheon && rng.float() < 0.35;
      const pool = FIGURE_CARDS.filter(
        (c) =>
          c.rarity === rarity &&
          (pantheon ? c.pantheonSlug === pantheon : !fromGuide || c.pantheonSlug === run.guide) &&
          !picked.includes(c.id),
      );
      // 조건에 맞는 카드가 없으면 희귀도를 따지지 않고 뽑습니다.
      const fallback = FIGURE_CARDS.filter(
        (c) => (pantheon ? c.pantheonSlug === pantheon : true) && !picked.includes(c.id),
      );
      const choice = pool.length ? rng.pick(pool) : fallback.length ? rng.pick(fallback) : null;
      if (!choice) break;
      picked.push(choice.id);
    }
    return picked;
  });
}

// 아직 없는 유물 가운데 count개
/** @param {Run} run @param {number} count */
function rollRelics(run, count) {
  const unowned = RELICS.filter((r) => !run.relics.includes(r.id)).map((r) => r.id);
  return roll(run, (rng) => rng.sample(unowned, count));
}

// 유물을 얻습니다. 얻는 순간 효과가 있는 유물(암리타: 최대 체력 +12)은 여기서 처리합니다.
/** @param {Run} run @param {string} id */
function gainRelic(run, id) {
  if (run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === "amrita") {
    run.maxHp += 12;
    run.hp += 12;
  }
}

/**
 * 전투 상태를 받아 반영합니다. 끝났으면 보상이나 패배로 넘어갑니다.
 * (화면이 카드를 낼 때마다 새 전투 상태를 이 함수로 판에 넣고, 스토어가 그 판을 저장합니다)
 * @param {Run} prev @param {CombatState} combat
 * @returns {Run}
 */
export function updateCombat(prev, combat) {
  const run = clone(prev);
  run.combat = combat;
  run.hp = combat.player.hp;
  // 앙크가 이번 전투에서 쓰였으면 판에서도 없앱니다.
  if (combat.ankhUsed && !run.ankhUsed) {
    run.ankhUsed = true;
    run.relics = run.relics.filter((r) => r !== "ankh");
  }
  // 졌으면 패배 단계로. 누구에게 졌는지 남깁니다.
  if (combat.outcome === "lose") {
    run.phase = "defeat";
    run.stats.defeatedBy = combat.enemies.map((e) => e.id).join(",");
    return run;
  }
  // 아직 싸우는 중이면 여기까지
  if (combat.outcome !== "win") return run;

  // 이겼을 때: 전투 뒤 회복(유물·세력·전장) → 통계 → 보상 만들기
  run.combat = null;
  if (run.relics.includes("yeouiju")) run.hp = Math.min(run.maxHp, run.hp + 5);
  const endHeal = bonusOf(combat, "endHeal");
  if (endHeal) run.hp = Math.min(run.maxHp, run.hp + endHeal);
  const { tier } = combat;
  if (tier === "normal") run.stats.battles += 1;
  if (tier === "elite") run.stats.elites += 1;
  if (tier === "boss") run.stats.bosses += 1;

  // 이차원의 균열을 닫으면 유물을 둘 가운데 하나 고릅니다.
  const rift = Boolean(run.rift);
  run.rift = null;
  run.phase = "reward";
  run.reward = {
    title: rift
      ? "균열을 닫았습니다"
      : tier === "boss"
        ? "보스를 물리쳤습니다"
        : tier === "elite"
          ? "정예를 물리쳤습니다"
          : "괴물을 물리쳤습니다",
    cards: rollCards(run, tier),
    // 유물 후보: 보스 3개 중 1개, 균열 2개 중 1개, 정예 1개, 일반 전투는 없음
    relics:
      tier === "boss" ? rollRelics(run, 3) : rift ? rollRelics(run, 2) : tier === "elite" ? rollRelics(run, 1) : [],
    relicPick: tier === "boss" || rift,
    cardTaken: false,
    relicTaken: false,
    // 정예를 이기고 무구 자리가 남아 있으면 무구 둘 가운데 하나를 고를 수 있습니다.
    armaments: tier === "elite" && normalArmaments(run) < ARMAMENT_SLOTS ? rollArmaments(run, 2) : [],
    armamentTaken: false,
  };
  return run;
}

// 보상 카드를 덱에 넣습니다. 이미 받았거나 후보에 없는 카드면 아무 일도 일어나지 않습니다.
/** @param {Run} prev @param {string} cardId */
export function takeCard(prev, cardId) {
  if (!prev.reward || prev.reward.cardTaken || !prev.reward.cards.includes(cardId)) return prev;
  const run = clone(prev);
  run.deck.push(makeCard(run, cardId));
  // 고른 카드를 적어 둡니다(카드 통계의 "선택률"에 씀).
  run.picks = [...(run.picks ?? []), cardId];
  /** @type {Reward} */ (run.reward).cardTaken = true;
  return run;
}

// 아직 없는 무구 후보
/** @param {Run} run @param {number} count */
function rollArmaments(run, count) {
  const unowned = ARMAMENTS.filter((a) => !run.armaments.includes(a.id)).map((a) => a.id);
  return roll(run, (rng) => rng.sample(unowned, count));
}

// 보상 무구 하나를 고릅니다
/** @param {Run} prev @param {string} id */
export function takeArmament(prev, id) {
  const reward = prev.reward;
  if (!reward || reward.armamentTaken || !reward.armaments?.includes(id)) return prev;
  if (normalArmaments(prev) >= ARMAMENT_SLOTS) return prev;
  const run = clone(prev);
  run.armaments.push(id);
  /** @type {Reward} */ (run.reward).armamentTaken = true;
  return run;
}

// 보상 유물을 얻습니다
/** @param {Run} prev @param {string} relicId */
export function takeRelic(prev, relicId) {
  if (!prev.reward || prev.reward.relicTaken || !prev.reward.relics.includes(relicId)) return prev;
  const run = clone(prev);
  gainRelic(run, relicId);
  const reward = /** @type {Reward} */ (run.reward);

  // 보스 보상은 하나만 고르고, 정예 보상은 하나뿐입니다.
  reward.relicTaken = true;
  return run;
}

// 지금 칸이 보스였는지(지도의 마지막 층)
/** @param {Run} run */
const atBoss = (run) => run.position !== null && run.position.row === run.map.rows.length - 1;

/**
 * 보상 화면을 닫고 지도나 다음 장, 승리로 넘어갑니다.
 * @param {Run} prev
 * @returns {Run}
 */
export function leaveReward(prev) {
  const run = clone(prev);
  // 보상 화면을 닫을 때, 이번에 제시됐던 카드를 적어 둡니다(고르지 않고 지나간 것도 "제시됨"으로 셈).
  if (run.reward?.cards.length) run.offers = [...(run.offers ?? []), ...run.reward.cards];
  run.reward = null;
  if (!atBoss(run)) {
    run.phase = "map";
    return run;
  }
  // 3장의 보스(영)를 이겼으면 승리
  if (run.act === 3) {
    run.phase = "victory";
    return run;
  }
  // 다음 장으로: 새 지도를 만들고, 잃은 체력의 일부를 되찾습니다(이둔의 사과가 있으면 모두).
  run.act = /** @type {2 | 3} */ (run.act + 1);
  run.map = generateMap(run.act, run.seed);
  run.position = null;
  run.hp = run.relics.includes("golden-apple")
    ? run.maxHp
    : Math.min(run.maxHp, run.hp + Math.ceil((run.maxHp - run.hp) * oblivionEffects(run.oblivion ?? 0).actHeal));
  run.phase = "map";
  return run;
}

// 쉼터에서 회복하는 양 (망각 3단계부터 줄어듦, 황금 양털이 있으면 1.5배)
/** @param {Run} run */
export const restAmount = (run) =>
  Math.ceil(run.maxHp * oblivionEffects(run.oblivion ?? 0).rest * (run.relics.includes("fleece") ? 1.5 : 1));

// 쉼터에서 쉽니다
/** @param {Run} prev */
export function rest(prev) {
  const run = clone(prev);
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + restAmount(run));
  run.notice = `쉼터에서 체력 ${withJosa(run.hp - before, "을/를")} 회복했습니다.`;
  run.phase = "map";
  return run;
}

/**
 * 카드 고르기 화면을 엽니다. (쉼터·성소·사건)
 * @param {Run} prev @param {PickRequest} pick
 */
export function requestPick(prev, pick) {
  const run = clone(prev);
  run.phase = "pick";
  run.pick = pick;
  return run;
}

// 고를 수 있는 카드: 강화는 아직 강화하지 않은 카드만, 덜어 내기는 모든 카드
/** @param {Run} run */
export function pickableCards(run) {
  if (!run.pick) return [];
  return run.pick.purpose === "upgrade" ? run.deck.filter((c) => !c.up) : run.deck;
}

/**
 * 카드를 지우거나 강화합니다.
 * @param {Run} prev @param {string[]} uids
 */
export function resolvePick(prev, uids) {
  if (!prev.pick) return prev;
  const run = clone(prev);
  const pick = /** @type {PickRequest} */ (run.pick);
  if (pick.purpose === "remove") {
    // 지운 카드에 끼워 둔 탈것·동반자는 덱으로 돌아옵니다. (무구는 사서에게 돌아감)
    const returned = run.deck
      .filter((c) => uids.includes(c.uid))
      .flatMap((c) => (c.gear?.partner ? [c.gear.partner] : []));
    run.deck = [...run.deck.filter((c) => !uids.includes(c.uid)), ...returned];
    // 강화: 고른 카드만 up을 true로 바꾼 복사본으로 갈아 끼웁니다.
  } else run.deck = run.deck.map((c) => (uids.includes(c.uid) ? { ...c, up: true } : c));
  // 대가로 체력을 내는 고르기(사건)는 체력을 깎되 1 아래로는 내리지 않습니다.
  if (pick.cost?.hp) run.hp = Math.max(1, run.hp - pick.cost.hp);
  run.notice =
    pick.purpose === "remove" ? `카드 ${uids.length}장을 덜어 냈습니다.` : `카드 ${uids.length}장을 강화했습니다.`;
  run.phase = pick.then;
  run.pick = null;
  return run;
}

// 고르지 않고 닫습니다
/** @param {Run} prev */
export function cancelPick(prev) {
  if (!prev.pick) return prev;
  const run = clone(prev);
  run.phase = "map";
  run.pick = null;
  return run;
}

// 쉼터·성소·사건을 그냥 지나갑니다
/** @param {Run} prev */
export function skipToMap(prev) {
  const run = clone(prev);
  run.phase = "map";
  run.event = null;
  return run;
}

/**
 * 사건의 선택지를 고릅니다.
 * @param {Run} prev @param {string} choiceId
 */
export function chooseEvent(prev, choiceId) {
  if (!prev.event) return prev;
  const event = getEvent(prev.event);
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice || (choice.available && !choice.available(prev))) return prev;
  const run = clone(prev);
  run.event = null;
  run.phase = "map";
  run.notice = null;
  // 선택지의 효과를 적용합니다. 사건 파일이 판의 안쪽 함수를 직접 가져다 쓰지 않게, 필요한 도구만 묶어 건넵니다.
  choice.apply(run, {
    roll: (fn) => roll(run, fn),
    makeCard: (id, up) => makeCard(run, id, up),
    rollCards: (tier, options) => rollCards(run, tier, options),
    rollRelics: (count) => rollRelics(run, count),
    gainRelic: (id) => gainRelic(run, id),
    pickPantheon: () => roll(run, (rng) => rng.pick(GUIDE_PANTHEONS)),
  });
  if (!run.notice && choice.result) run.notice = choice.result;
  return run;
}

// 덱을 비용 → 이름(가나다) → 강화 여부 순으로 정렬한 새 배열. toSorted는 원본을 바꾸지 않습니다.
// `a - b || c`: 앞의 비교가 0(같음)이면 다음 기준으로 넘어가는 표현입니다.
/** @param {CardInstance[]} deck */
export function sortDeck(deck) {
  return deck.toSorted((a, b) => {
    const ca = getCard(a.id, a.up);
    const cb = getCard(b.id, b.up);
    return ca.cost - cb.cost || ca.name.localeCompare(cb.name, "ko") || Number(a.up) - Number(b.up);
  });
}

// 저장된 run이 이 버전에서 읽을 수 있는지
/** @param {unknown} value @returns {value is Run} */
export function isRun(value) {
  return Boolean(value && typeof value === "object" && /** @type {Run} */ (value).version === RUN_VERSION);
}

/** 0.3.0에서 무구로 옮긴 옛 유물 */
const MOVED_RELICS = ["aegis", "kusanagi", "cheonbuin", "mjolnir", "gungnir"];

/**
 * 이전 버전의 저장을 지금 형식으로 옮깁니다. 옮길 수 없으면 null.
 * 1 → 2: 무구와 세력이 생겼고, 무기였던 유물이 무구가 되었습니다.
 * 저장된 판은 "바깥에서 온 값"입니다(옛 버전이 썼거나, 사용자가 고쳤거나, 깨졌을 수 있음). 그대로 믿고 그리면
 * 화면이 멈추므로 여기서 한 번 걸러, 이어 할 수 없는 판은 버리고 새 판을 시작하게 합니다.
 * @param {unknown} value
 * @returns {Run | null}
 */
export function migrateRun(value) {
  if (!value || typeof value !== "object") return null;
  try {
    const run = upgradeRun(/** @type {any} */ (structuredClone(value)));

    // 옛 저장에 빠진 전투 더미는 빈 더미로 채워, 화면이 `combat.hand.some` 같은 곳에서 멈추지 않게 합니다.
    if (run?.combat) for (const pile of COMBAT_PILES) run.combat[pile] ??= [];

    // 카드·유물·무구가 바뀌어 지금은 없는 것을 가리키는 판은 열면 화면이 깨지므로 버립니다.
    return run && isRunUsable(run) ? run : null;
  } catch {
    // 옮기다 오류가 나면(예상하지 못한 모양) 이어 할 수 없는 판으로 봅니다.
    return null;
  }
}

/** 전투 상태의 카드 더미 */
const COMBAT_PILES = /** @type {const} */ (["draw", "hand", "discard", "exhaust", "powers"]);

// 저장된 판을 지금 버전으로 옮깁니다. 옮길 수 없으면 null
/** @param {any} saved */
function upgradeRun(saved) {
  // 히든 카드의 id가 yushin에서 ryushin으로 바뀌었습니다. 옛 저장의 덱·손패·보상 속 id를 모두 새 이름으로 바꿉니다.
  if (JSON.stringify(saved).includes('"yushin"'))
    saved = JSON.parse(JSON.stringify(saved).replaceAll('"yushin"', '"ryushin"'));
  if (saved.version === RUN_VERSION) {
    // 전장이 생기기 전에 시작한 판도 시드로 전장을 정해 이어 갑니다.
    if (!saved.fields && typeof saved.seed === "number") saved.fields = fieldsFor(saved.seed);
    return saved;
  }
  if (saved.version !== 1 || !Array.isArray(saved.deck)) return null;

  // 옛 유물 가운데 무기는 같은 이름의 무구로 바꿔 줍니다. (천부인 유물은 무구 천부인)
  const moved = (saved.relics ?? []).filter((id) => MOVED_RELICS.includes(id));
  saved.relics = (saved.relics ?? []).filter((id) => !MOVED_RELICS.includes(id));
  const native = ARMAMENTS.filter((a) => a.pantheon === saved.guide).map((a) => a.id);
  saved.armaments = [...new Set([...moved, ...(native.length ? [native[0]] : ["kerykeion"])])].slice(0, ARMAMENT_SLOTS);
  if (saved.reward) {
    saved.reward.relics = (saved.reward.relics ?? []).filter((id) => !MOVED_RELICS.includes(id));
    saved.reward.armaments = saved.reward.armaments ?? [];
    saved.reward.armamentTaken = saved.reward.armamentTaken ?? false;
  }
  if (saved.combat) {
    saved.combat.relics = saved.relics;
    saved.combat.armaments = saved.combat.armaments ?? saved.armaments.map((id) => ({ id, cd: 0 }));
    saved.combat.playedFigures = saved.combat.playedFigures ?? [];
    saved.combat.perks = saved.combat.perks ?? {};
  }
  saved.fields = fieldsFor(saved.seed);
  saved.version = RUN_VERSION;
  return saved;
}

// 카드와, 그 카드에 끼운 무구(gear.arm)·동반자(gear.partner)까지 지금 있는지
/** @param {any} card @returns {boolean} */
const isCardUsable = (card) =>
  Boolean(card) &&
  typeof card.id === "string" &&
  hasCard(card.id) &&
  (card.gear?.arm === undefined || hasArmament(card.gear.arm)) &&
  (card.gear?.partner === undefined || isCardUsable(card.gear.partner));
// 목록 전체가 쓸 수 있는 카드인지 / 목록 전체가 지금 있는 id인지(has에 확인 함수를 넘김)
const isCardList = (/** @type {unknown} */ list) => Array.isArray(list) && list.every(isCardUsable);
const isIdList = (/** @type {unknown} */ list, /** @type {(id: string) => boolean} */ has) =>
  Array.isArray(list) && list.every((id) => typeof id === "string" && has(id));

/** 화면이 아는 단계 */
const PHASES = new Set(["map", "battle", "reward", "rest", "shrine", "event", "pick", "gear", "victory", "defeat"]);

/** 고르기를 마치고 갈 수 있는 단계. 전투·보상·사건처럼 따로 상태가 있어야 하는 단계는 뺍니다. */
const PICK_NEXT = new Set(["map", "rest", "shrine", "gear"]);

/**
 * 지도의 층과 칸이 지금 그릴 수 있는 모양인지. 칸 종류는 지도 화면이 이름을 찾는 표에 있어야 하고,
 * 마지막 층(보스)이 아니면 다음 층에 실제로 있는 칸으로 이어져야 합니다. (이어지지 않으면 더 갈 곳이 없음)
 * @param {any} map
 */
const isMapUsable = (map) =>
  Boolean(map) &&
  Array.isArray(map.rows) &&
  map.rows.length > 0 &&
  // 아직 아무 곳도 가지 않았으면 첫 층에서 고르므로, 첫 층이 비면 갈 곳이 없습니다.
  Array.isArray(map.rows[0]) &&
  map.rows[0].length > 0 &&
  map.rows.every(
    (/** @type {any} */ row, /** @type {number} */ index) =>
      Array.isArray(row) &&
      row.every((/** @type {any} */ node) => {
        if (!node || typeof node.id !== "string" || !Object.hasOwn(NODE_INFO, node.type)) return false;

        // 칸의 층 번호는 들어간 뒤 지금 위치가 되므로, 실제로 놓인 층과 같아야 합니다.
        if (node.row !== index || !Number.isInteger(node.lane) || !Array.isArray(node.next)) return false;
        const next = map.rows[index + 1];
        if (!next) return true;
        return (
          node.next.length > 0 &&
          node.next.every((/** @type {unknown} */ lane) =>
            Array.isArray(next) ? next.some((/** @type {any} */ n) => n?.lane === lane) : false,
          )
        );
      }),
  );

// 상태 이상 칸이 모두 숫자인지. 하나라도 비면 피해 계산이 NaN이 됩니다.
/** @param {any} statuses @param {readonly string[]} keys */
const hasStatuses = (statuses, keys) =>
  typeof statuses === "object" && statuses !== null && keys.every((key) => Number.isFinite(statuses[key]));

/** 적의 상태 이상 칸 */
const ENEMY_STATUSES = /** @type {const} */ (["strength", "weak", "vulnerable", "erosion"]);

/** 사서의 상태 이상 칸 (비행 evade는 나중에 생겨 없으면 0으로 봅니다) */
const PLAYER_STATUSES = /** @type {const} */ ([...ENEMY_STATUSES, "eclipse", "foundation"]);

// 전투 중인 적이 지금 있고, 다음 행동 칸이 그 적의 행동 목록 안에 있는지
/** @param {any} enemy */
const isEnemyUsable = (enemy) =>
  Boolean(enemy) &&
  hasEnemy(enemy.id) &&
  Number.isFinite(enemy.hp) &&
  Number.isFinite(enemy.maxHp) &&
  Number.isFinite(enemy.block) &&
  Number.isInteger(enemy.intent) &&
  Boolean(getEnemy(enemy.id).intents[enemy.intent]) &&
  hasStatuses(enemy.statuses, ENEMY_STATUSES);

// 전투의 사서 상태. 머리글이 체력을 읽고 전투가 수치를 더하므로 모두 숫자여야 합니다.
/** @param {any} player */
const isPlayerUsable = (player) =>
  Boolean(player) &&
  Number.isFinite(player.hp) &&
  Number.isFinite(player.maxHp) &&
  Number.isFinite(player.block) &&
  hasStatuses(player.statuses, PLAYER_STATUSES);

/**
 * 판이 가리키는 카드·유물·무구·길잡이 계열, 적·사건·전장·지도가 지금 모두 있는지 확인합니다.
 * 하나라도 없으면 화면을 그리다 오류가 나므로 이어 할 수 없습니다.
 * @param {any} run
 */
function isRunUsable(run) {
  if (typeof run.seed !== "number" || typeof run.hp !== "number" || !getPantheon(run.guide)) return false;
  if (![1, 2, 3].includes(run.act) || !PHASES.has(run.phase)) return false;
  if (
    run.oblivion !== undefined &&
    !(Number.isInteger(run.oblivion) && run.oblivion >= 0 && run.oblivion <= OBLIVION_MAX)
  )
    return false;
  if (!isCardList(run.deck) || !isIdList(run.relics, hasRelic) || !isIdList(run.armaments, hasArmament)) return false;
  if (!isMapUsable(run.map)) return false;
  if (run.position && !run.map.rows[run.position.row]?.some((/** @type {any} */ n) => n.lane === run.position.lane))
    return false;
  if (!run.fields || ![1, 2, 3].every((act) => hasBattlefield(run.fields[act]))) return false;
  if (run.rift && !hasBattlefield(run.rift.field)) return false;

  // 사건은 사건 단계에서만 쓰지만, 단계가 사건이면 반드시 있어야 합니다.
  if (run.event !== null && run.event !== undefined && !hasEvent(run.event)) return false;
  if (run.phase === "event" && !hasEvent(run.event)) return false;
  if (run.discovered !== undefined && !isIdList(run.discovered, hasCard)) return false;
  // 카드 통계용 목록은 없어도 되지만(옛 저장), 있으면 글자 목록이어야 합니다. 지금 없는 카드는 기록할 때 걸러 냅니다.
  if (![run.offers, run.picks].every((list) => list === undefined || isIdList(list, () => true))) return false;
  const defeatedBy = run.stats?.defeatedBy;
  if (defeatedBy && !String(defeatedBy).split(",").every(hasEnemy)) return false;
  const combat = run.combat;
  if (run.phase === "battle" && !combat) return false;
  if (combat) {
    if (!isPlayerUsable(combat.player)) return false;
    if (!COMBAT_PILES.every((pile) => isCardList(combat[pile]))) return false;
    if (!(combat.armaments ?? []).every((/** @type {any} */ a) => a && hasArmament(a.id))) return false;
    if (!Array.isArray(combat.enemies) || !combat.enemies.every(isEnemyUsable)) return false;
  }
  const reward = run.reward;
  if (run.phase === "reward" && !reward) return false;
  if (reward) {
    if (!isIdList(reward.cards ?? [], hasCard) || !isIdList(reward.relics ?? [], hasRelic)) return false;
    if (!isIdList(reward.armaments ?? [], hasArmament)) return false;
  }
  if (run.phase === "pick" && !run.pick) return false;

  // 고르기를 마치면 pick.then 단계로 가므로, 그 단계는 다른 상태 없이 그릴 수 있어야 합니다.
  if (run.pick && (!PICK_NEXT.has(run.pick.then) || !["remove", "upgrade"].includes(run.pick.purpose))) return false;
  return true;
}

// 길잡이 계열 이름
/** @param {Run} run */
export const guideName = (run) => getPantheon(run.guide)?.name ?? "";
