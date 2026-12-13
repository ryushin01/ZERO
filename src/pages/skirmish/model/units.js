// 유닛 만들기. 카드 게임의 자료(인물·카드·무구·동반자·괴물)를 피규어 게임의 능력치로 바꿉니다.
// 새 자료를 만들지 않고 있는 자료에서 "계산"하므로, Ark 동기화로 인물이 늘어도 피규어가 함께 늘어납니다.
import { ARMAMENTS, getArmament, hasArmament } from "#entities/armament/index.js";
import { bondOf, KEYWORDS, partnerOf } from "#entities/bond/index.js";
import { getCard, hasCard } from "#entities/card/index.js";
import { getEnemy, hasEnemy, isNemesis } from "#entities/enemy/index.js";
import { getFigure } from "#entities/figure/index.js";
import { BALANCE } from "#shared/lib/balance/index.js";
import { SKIRMISH_DEFAULTS } from "#shared/config/index.js";

/**
 * @typedef {"god" | "hero" | "monster" | "other"} Kind 인물의 종류(신·영웅·괴물·정령 등)
 * @typedef {{ weak: number, vulnerable: number, erosion: number }} Statuses
 * @typedef {{ arms?: string[], arm?: string | null, partner?: string | null }} Gear 든 무구(최대 5)와 탈것·동반자(인물 slug). arm은 무구가 하나였던 예전 저장
 * @typedef {{
 *   uid: string, side: 0 | 1, source: "figure" | "enemy" | "summon", ref: string, name: string, kind: Kind | "transcendent" | "boss" | "minion",
 *   leader: boolean, hp: number, maxHp: number, atk: number, def: number, move: number, range: number,
 *   aspect: string | null, element?: import("#shared/lib/rules/element.js").Element | null, flying: boolean, mend: boolean, pierce: number, gear: Gear,
 *   pos: import("./hex.js").Cell, moved: boolean, acted: boolean, ran?: number, blessed?: boolean, warded?: boolean, statuses: Statuses,
 *   guard?: number, armReady?: Record<string, number> | number,
 * }} Unit
 * - guard: 무구 휘두르기의 수호(다음 내 차례까지 그만큼 피해를 막음) / armReady: 무구마다 다시 휘두를 수 있는 라운드(숫자는 예전 저장)
 * - source/ref: 어디서 온 유닛인지(인물이면 slug, 괴물이면 괴물 id) / leader: 지휘관(쓰러지면 패배)
 * - atk·def: 굴리는 주사위 수 / move: 한 번에 가는 걸음 / range: 공격이 닿는 거리(1이면 이웃만)
 * - flying: 물을 평지처럼 지남 / mend: 차례가 끝날 때 체력 1 회복 / pierce: 상대의 방어 주사위를 그만큼 줄임
 * - moved·acted: 이번 차례에 움직였는지·행동했는지 / ran: 이번 차례에 걸은 칸 수(돌격 판정) / blessed: 권능 「돌파」로 다음 공격이 강해짐 / warded: 권능 「방패의 벽」으로 이번 라운드 방어 주사위 +1
 */

/** 종류마다의 기본 능력치와 신위(군단 점수) [일반, 희귀, 전설] */
export const BASE_KINDS =
  /** @type {Record<Kind, { hp: number, atk: number, def: number, move: number, points: [number, number, number] }>} */ ({
    god: { ...SKIRMISH_DEFAULTS.kinds.god, points: [6, 8, 10] },
    hero: { ...SKIRMISH_DEFAULTS.kinds.hero, points: [3, 4, 6] },
    monster: { ...SKIRMISH_DEFAULTS.kinds.monster, points: [4, 5, 7] },
    other: { ...SKIRMISH_DEFAULTS.kinds.other, points: [2, 3, 5] },
  });

/** 실제로 쓰는 값: 백오피스의 밸런스 패치(skirmish.god 등)를 위에 덮습니다. */
export const KIND_BASE = /** @type {typeof BASE_KINDS} */ (
  Object.fromEntries(Object.entries(BASE_KINDS).map(([kind, base]) => [kind, { ...base, ...BALANCE.skirmish?.[kind] }]))
);

/** 종류의 한글 이름 */
export const KIND_LABEL = /** @type {Record<string, string>} */ ({
  god: "신",
  hero: "영웅",
  monster: "괴물",
  other: "정령",
  transcendent: "초월자",
  boss: "우두머리",
  minion: "괴물",
});

/** 희귀도 → 신위 표의 칸 번호(히든·기본은 일반으로 봄) */
const TIER = /** @type {Record<string, 0 | 1 | 2>} */ ({ common: 0, rare: 1, legend: 2 });

/** 원거리 공격(사거리 3)을 주는 영역 낱말과, 이동 +1을 주는 영역 낱말 */
const RANGED = ["번개", "천둥", "활", "궁술", "태양"];
const SWIFT = ["폭풍", "바람", "전령", "여행"];

/** 피규어가 될 수 있는 인물인지(카드가 있는 인물) @param {unknown} slug */
/** 그 인물의 종류: 유신은 신·영웅·괴물과 다른 "초월자", 나머지는 Ark의 종류 @param {string} slug @returns {Kind | "transcendent"} */
export const kindOf = (slug) => (slug === RYUSHIN ? "transcendent" : (getFigure(slug)?.kind ?? "other"));

export const isRecruit = (slug) =>
  slug === RYUSHIN || (typeof slug === "string" && hasCard(slug) && Boolean(getFigure(slug)));

/** 유신(히든 인물)과 그의 전용 소환수 불사조의 군주. 폴더 이름(3D 모델)도 이 값입니다. */
export const RYUSHIN = "ryushin";
export const PHOENIX_LORD = "phoenix-lord";

/** 유신: 혼자 여러 신을 상대하는 절대자. 군단의 신위를 모두 써서 다른 유닛은 함께 설 수 없습니다. 백오피스의 밸런스 패치(skirmish.ryushin)가 덮습니다. */
const RYUSHIN_STATS = { ...SKIRMISH_DEFAULTS.kinds.ryushin, ...BALANCE.skirmish?.ryushin };
/** 불사조의 군주: 유신 곁에서 시작하는 날아다니는 소환수. 쓰러져도 유신은 지지 않습니다. 밸런스 패치는 skirmish.phoenix. */
const PHOENIX_STATS = { ...SKIRMISH_DEFAULTS.kinds.phoenix, ...BALANCE.skirmish?.phoenix };

/** 그 인물의 신위(점수) @param {string} slug */
export function pointsOf(slug) {
  // 유신은 군단의 신위 한도를 모두 씁니다(밸런스 패치의 한도를 따름).
  if (slug === RYUSHIN) return BALANCE.skirmish?.army?.points ?? SKIRMISH_DEFAULTS.army.points;
  const kind = /** @type {Kind} */ (getFigure(slug)?.kind ?? "god");
  return KIND_BASE[kind].points[TIER[getCard(slug).rarity] ?? 0];
}

/** 한 유닛이 들 수 있는 무구 수(2026-12-13 1 → 5, 유신 결정) */
export const ARMS_PER_UNIT = 5;

/**
 * 장비의 무구 목록: 있는 무구만, 같은 무구는 한 번, 다섯 점까지. 예전 저장의 arm(하나)도 읽습니다.
 * @param {Gear} gear @returns {string[]}
 */
export function armsOf(gear) {
  const list = Array.isArray(gear.arms) ? gear.arms : gear.arm ? [gear.arm] : [];
  return [...new Set(list)].filter((id) => typeof id === "string" && hasArmament(id)).slice(0, ARMS_PER_UNIT);
}

/** 장비의 신위: 무구마다 에너지 비용 + 1, 탈것·동반자는 1 @param {Gear} gear */
export const gearPoints = (gear) =>
  armsOf(gear).reduce((sum, id) => sum + getArmament(id).cost + 1, 0) + (gear.partner ? 1 : 0);

/** 그 인물이 주인인 무구(없으면 null). 추천 군단이 자동으로 끼울 때 씁니다. @param {string} slug */
export const ownArmament = (slug) => ARMAMENTS.find((arm) => arm.owners[0] === slug)?.id ?? null;

/**
 * 무구가 늘 붙여 주는 효과. 무구의 첫 효과가 무엇인지로 정합니다(주인이면 한 단계 더).
 * 피해 → 공격 +1, 방어 → 방어 +1, 회복 → 체력 +2, 그 밖(뽑기·에너지 등) → 이동 +1. 관통 무구는 방어 무시 1.
 * @param {string} armId @param {string} slug 든 사람
 */
function armBonus(armId, slug) {
  const arm = getArmament(armId);
  const owner = arm.owners.includes(slug);
  const step = owner ? 2 : 1;
  const first = arm.effects[0];
  const bonus = { atk: 0, def: 0, hp: 0, move: 0, pierce: first && "pierce" in first && first.pierce ? 1 : 0, owner };
  if (first?.op === "damage") bonus.atk = step;
  else if (first?.op === "block") bonus.def = step;
  else if (first?.op === "heal") bonus.hp = step * 2;
  else bonus.move = step;
  return bonus;
}

/**
 * 인물을 유닛으로 만듭니다. 능력치 = 종류의 기본값 + 희귀도 + 주 속성 + 영역 + 장비
 * @param {string} slug @param {{ uid: string, side: 0 | 1, leader?: boolean, gear?: Gear }} options
 * @returns {Unit}
 */
export function figureUnit(slug, { uid, side, leader = false, gear = {} }) {
  const figure = getFigure(slug);
  const card = getCard(slug);
  const kind = /** @type {Kind} */ (figure?.kind ?? "god");
  // 유신은 종류·희귀도 계산 없이 정해 둔 능력치로 만듭니다(속성은 히든 카드를 따름).
  if (slug === RYUSHIN)
    return {
      ...plainUnit(uid, side, RYUSHIN_STATS),
      source: "figure",
      ref: slug,
      name: card.name,
      kind: "transcendent",
      leader,
      aspect: card.aspect,
      element: card.element,
    };
  const base = KIND_BASE[kind];
  let { hp, atk, def, move } = base;
  let range = 1;
  let flying = false;
  let mend = false;
  let pierce = 0;

  // 희귀도: 희귀는 체력 +2, 전설은 체력 +3·공격 +1·방어 +1
  if (card.rarity === "rare") hp += 2;
  if (card.rarity === "legend") {
    hp += 3;
    atk += 1;
    def += 1;
  }
  // 주 속성: 戰 공격 +1, 守 방어 +1 (生·死·天·智는 행동할 때 쓰는 효과라 skirmish.js가 봅니다)
  if (card.aspect === "war") atk += 1;
  if (card.aspect === "guard") def += 1;
  // 영역: 번개·활이면 멀리서 치고, 폭풍·바람이면 한 걸음 더 갑니다.
  if (card.domains.some((domain) => RANGED.some((word) => domain.includes(word)))) range = 3;
  if (card.domains.some((domain) => SWIFT.some((word) => domain.includes(word)))) move += 1;

  // 무구: 늘 붙는 효과는 든 무구마다 모두 쌓입니다(대신 무구마다 신위가 듦).
  const arms = armsOf(gear);
  for (const arm of arms) {
    const bonus = armBonus(arm, slug);
    atk += bonus.atk;
    def += bonus.def;
    hp += bonus.hp;
    move += bonus.move;
    pierce += bonus.pierce;
  }
  // 탈것·동반자: 카드 게임의 키워드를 판 위의 효과로 바꿉니다. 신화 속 짝(결속)이면 체력 +2를 더 줍니다.
  const partner = gear.partner && partnerOf(gear.partner) ? gear.partner : null;
  if (partner) {
    const keyword = /** @type {NonNullable<ReturnType<typeof partnerOf>>} */ (partnerOf(partner)).keyword;
    if (keyword === "agile") move += 2;
    if (keyword === "vanguard") move += 1;
    if (keyword === "flight") flying = true;
    if (keyword === "scout") range += 1;
    if (keyword === "guard") def += 1;
    if (keyword === "mend") mend = true;
    if (bondOf(slug, partner)) hp += 2;
  }

  return {
    uid,
    side,
    source: "figure",
    ref: slug,
    name: card.name,
    kind,
    leader,
    hp,
    maxHp: hp,
    atk,
    def,
    move,
    range,
    aspect: card.aspect,
    element: card.element,
    flying,
    mend,
    pierce,
    gear: { arms, partner },
    pos: { c: 0, r: 0 },
    moved: false,
    acted: false,
    ran: 0,
    blessed: false,
    warded: false,
    statuses: { weak: 0, vulnerable: 0, erosion: 0 },
  };
}

/**
 * 능력치만 채운 빈 유닛(소환수·유신처럼 계산하지 않고 정한 값을 쓰는 유닛의 바탕)
 * @param {string} uid @param {0 | 1} side @param {{ hp: number, atk: number, def: number, move: number }} stats
 */
function plainUnit(uid, side, stats) {
  return {
    uid,
    side,
    source: /** @type {const} */ ("figure"),
    ref: "",
    name: "",
    kind: /** @type {Kind} */ ("god"),
    leader: false,
    hp: stats.hp,
    maxHp: stats.hp,
    atk: stats.atk,
    def: stats.def,
    move: stats.move,
    range: 1,
    aspect: null,
    flying: false,
    mend: false,
    pierce: 0,
    gear: {},
    pos: { c: 0, r: 0 },
    moved: false,
    acted: false,
    ran: 0,
    blessed: false,
    warded: false,
    statuses: { weak: 0, vulnerable: 0, erosion: 0 },
  };
}

/**
 * 불사조의 군주(유신의 소환수). 날아서 물을 평지처럼 지나고, 불 속성입니다.
 * @param {{ uid: string, side: 0 | 1 }} options
 * @returns {Unit}
 */
export function phoenixUnit({ uid, side }) {
  return {
    ...plainUnit(uid, side, PHOENIX_STATS),
    source: "summon",
    ref: PHOENIX_LORD,
    name: "불사조의 군주",
    kind: "god",
    element: "fire",
    flying: true,
  };
}

/** 괴물 등급마다의 능력치. 카드 게임의 체력(수십~수백)은 주사위 판에 맞지 않아 등급과 장으로 다시 정합니다. */
const ENEMY_BASE = {
  normal: { hp: 3, atk: 2, def: 1, move: 2 },
  elite: { hp: 6, atk: 3, def: 1, move: 2 },
  boss: { hp: 12, atk: 4, def: 2, move: 2 },
};

/**
 * 카드 게임의 괴물을 유닛으로 만듭니다. 장이 높을수록 체력이 1씩 많습니다. 보스가 원정의 우두머리입니다.
 * @param {string} id 괴물 id @param {{ uid: string, side?: 0 | 1 }} options
 * @returns {Unit}
 */
export function enemyUnit(id, { uid, side = 1 }) {
  const enemy = getEnemy(id);
  const base = ENEMY_BASE[enemy.tier];
  const hp = base.hp + enemy.act;
  return {
    uid,
    side,
    source: "enemy",
    ref: id,
    name: enemy.name,
    kind: enemy.tier === "boss" ? "boss" : "minion",
    leader: enemy.tier === "boss",
    hp,
    maxHp: hp,
    atk: base.atk,
    def: base.def,
    move: base.move,
    range: 1,
    aspect: null,
    element: enemy.element,
    flying: false,
    mend: false,
    pierce: 0,
    gear: {},
    pos: { c: 0, r: 0 },
    moved: false,
    acted: false,
    ran: 0,
    blessed: false,
    warded: false,
    statuses: { weak: 0, vulnerable: 0, erosion: 0 },
  };
}

/**
 * 천적인지: 카드 게임에서 그 괴물의 천적인 인물이면 공격 주사위 +2
 * @param {Unit} attacker @param {Unit} target
 */
export function isNemesisOf(attacker, target) {
  if (attacker.source !== "figure" || target.source !== "enemy" || !hasEnemy(target.ref)) return false;
  return isNemesis(getEnemy(target.ref), getCard(attacker.ref));
}

/** 유닛의 장비를 화면에 적을 글로("무구 묠니르(주인) · 탈것 슬레이프니르") @param {Unit} unit */
export function gearText(unit) {
  const parts = [];
  const arms = armsOf(unit.gear).map((id) => getArmament(id));
  if (arms.length)
    parts.push(`무구 ${arms.map((arm) => `${arm.name}${arm.owners.includes(unit.ref) ? "(주인)" : ""}`).join(", ")}`);
  if (unit.gear.partner) {
    const info = partnerOf(unit.gear.partner);
    const label = info?.relation === "mount" ? "탈것" : "동반자";
    parts.push(`${label} ${getCard(unit.gear.partner).name}(${info ? KEYWORDS[info.keyword].label : ""})`);
  }
  return parts.join(" · ");
}
