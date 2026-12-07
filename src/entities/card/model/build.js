// 카드 만들기. 신 한 명의 "관장 영역"(전쟁, 지혜, 죽음…)을 읽어 속성·비용·효과 수치를 계산합니다.
// 475명의 카드를 손으로 적지 않고 규칙으로 만들기 때문에, Ark에 신이 늘면 카드도 저절로 늘어납니다.
// 자세한 규칙은 docs/card-rules.md에 있습니다.
import { FIGURES, getPantheon } from "#entities/figure/@x/card.js";
import { BALANCE } from "#shared/lib/balance/index.js";

import { elementOf } from "#shared/lib/index.js";

import { hasAny, pickAspects, SKY_CREATION, SKY_SUN, TRAITS } from "./aspects.js";
import { HIDDEN_CARDS } from "./hidden.js";

/**
 * 카드 자료의 모양
 * - Rarity 희귀도 / CardType 종류(공격·기술·권능) / EffectOp 효과의 종류
 * - Effect: 효과 하나(op 종류, value 수치, times 횟수, all 모든 적에게)
 * - CardDef: 카드 한 장의 정의(이름·계열·속성·비용·효과·꼬리표·대상)
 * @typedef {import("./aspects.js").Aspect} Aspect
 * @typedef {"basic" | "common" | "rare" | "legend" | "hidden"} Rarity
 * @typedef {"attack" | "skill" | "power"} CardType
 * @typedef {"damage" | "block" | "draw" | "heal" | "energy" | "strength" | "foundation" | "erosion" | "vulnerable" | "weak"} EffectOp
 * @typedef {{ op: EffectOp, value: number, times?: number, all?: boolean }} Effect
 * @typedef {{
 *   id: string,
 *   figureSlug: string | null,
 *   pantheonSlug: string | null,
 *   continent: string | null,
 *   name: string,
 *   nameEn: string,
 *   epithet: string,
 *   summary: string,
 *   domains: string[],
 *   rarity: Rarity,
 *   type: CardType,
 *   aspect: Aspect,
 *   secondary: Aspect | null,
 *   element: import("#shared/lib/rules/element.js").Element | null,
 *   cost: number,
 *   effects: Effect[],
 *   exhaust: boolean,
 *   retain: boolean,
 *   target: "enemy" | "none",
 *   upgraded: boolean,
 *   source: "ark" | "zero" | "basic" | "hidden", wiki: string | null,
 * }} CardDef
 */

/**
 * 희귀도와 비용별 효과의 몫. 기본 카드 「필봉」(피해 6)이 1입니다.
 * 예: 전설(legend) 3.2는 "필봉 3.2장만큼의 효과"라는 뜻입니다. trick은 비용 0인 속임수 카드의 몫입니다.
 */
const BUDGET = {
  normal: { common: 1.35, rare: 1.6, legend: 3.2 },
  trick: { common: 0.8, rare: 0.95, legend: 1.25 },
};

/** 효과마다 몫 1에 해당하는 수치. 몫 × 이 값 = 카드에 적히는 숫자 */
const RATE = {
  damage: 6,
  damageAll: 4.5,
  damageTwice: 3.2,
  block: 5.5,
  draw: 1.6,
  heal: 2.2,
  lifeBlock: 3.6,
  erosion: 3.5,
  strength: 1.4,
  foundation: 2.4,
};

// 적을 대상으로 하는 효과와, 전투 끝까지 이어지는(권능) 효과
const ENEMY_OPS = new Set(["damage", "erosion", "vulnerable", "weak"]);
const POWER_OPS = new Set(["strength", "foundation"]);

// 반올림하되 최소값 아래로는 내려가지 않게 합니다.
/** @param {number} value @param {number} [min] */
const amount = (value, min = 1) => Math.max(min, Math.round(value));

/**
 * 주 속성이 내는 효과. units는 이 카드가 쓸 수 있는 몫입니다.
 * @param {Aspect} aspect @param {number} units @param {string[]} domains
 * @returns {Effect[]}
 */
function primaryEffects(aspect, units, domains) {
  switch (aspect) {
    case "war":
      // 같은 전쟁 속성이라도 번개의 신은 모든 적을, 폭풍의 신은 두 번 때립니다.
      if (hasAny(domains, TRAITS.thunder)) return [{ op: "damage", value: amount(RATE.damageAll * units), all: true }];
      if (hasAny(domains, TRAITS.storm)) return [{ op: "damage", value: amount(RATE.damageTwice * units), times: 2 }];
      return [{ op: "damage", value: amount(RATE.damage * units) }];
    case "guard":
      return [{ op: "block", value: amount(RATE.block * units) }];
    case "wisdom":
      return [{ op: "draw", value: amount(RATE.draw * units) }];
    case "life":
      return [
        { op: "block", value: amount(RATE.lifeBlock * units) },
        { op: "heal", value: amount(RATE.heal * units, 1) },
      ];
    case "doom":
      return [{ op: "erosion", value: amount(RATE.erosion * units) }];
    case "sky":
      if (hasAny(domains, SKY_SUN)) return [{ op: "damage", value: amount(RATE.damageAll * units), all: true }];
      if (hasAny(domains, SKY_CREATION)) return [{ op: "foundation", value: amount(RATE.foundation * units) }];
      return [{ op: "strength", value: amount(RATE.strength * units) }];
    default:
      return [];
  }
}

/**
 * 보조 속성이 덧붙이는 작은 효과
 * @param {Aspect} aspect @param {number} units @param {string[]} domains
 * @returns {Effect[]}
 */
function secondaryEffects(aspect, units, domains) {
  switch (aspect) {
    case "war":
      return hasAny(domains, TRAITS.thunder)
        ? [{ op: "damage", value: amount(RATE.damageAll * units, 2), all: true }]
        : [{ op: "damage", value: amount(RATE.damage * units, 2) }];
    case "guard":
      return [{ op: "block", value: amount(RATE.block * units, 2) }];
    case "wisdom":
      return [{ op: "draw", value: 1 }];
    case "life":
      return [{ op: "heal", value: amount(RATE.heal * units * 1.6, 1) }];
    case "doom":
      return [{ op: "vulnerable", value: amount(units * 1.2) }];
    case "sky":
      return units >= 0.9 ? [{ op: "energy", value: 1 }] : [{ op: "block", value: amount(RATE.block * units, 2) }];
    default:
      return [];
  }
}

// 같은 효과는 하나로 합칩니다. 피해는 대상과 횟수가 같을 때만 합칩니다.
/** @param {Effect[]} effects */
function merge(effects) {
  /** @type {Effect[]} */
  const merged = [];
  for (const effect of effects) {
    const same = merged.find(
      (e) => e.op === effect.op && Boolean(e.all) === Boolean(effect.all) && (e.times ?? 1) === (effect.times ?? 1),
    );
    if (same) same.value += effect.value;
    // 받은 객체를 그대로 넣지 않고 복사해 넣습니다. 나중에 value를 더해도 원본이 바뀌지 않습니다.
    else merged.push({ ...effect });
  }
  return merged;
}

// 카드 종류: 권능이면 권능, 피해 효과가 있으면 공격, 아니면 기술
/** @param {Effect[]} effects @param {boolean} power @returns {CardType} */
function typeOf(effects, power) {
  if (power) return "power";
  return effects.some((e) => e.op === "damage") ? "attack" : "skill";
}

// 적 하나를 골라야 하는 카드인지(모든 적에게 거는 효과만 있으면 고를 필요가 없음)
/** @param {Effect[]} effects */
const needsTarget = (effects) => effects.some((e) => ENEMY_OPS.has(e.op) && !e.all);

/**
 * Ark의 신 한 명을 카드로 만듭니다.
 * @param {import("#entities/figure/@x/card.js").Figure} figure
 * @returns {CardDef}
 */
function buildFigureCard(figure) {
  const pantheon = getPantheon(figure.pantheonSlug);
  const { domains } = figure;
  // 관장 영역에서 주 속성과 보조 속성을 고릅니다.
  const { primary, secondary } = pickAspects(domains);
  // 희귀도: 따로 정해 준 값이 없으면 계열 안의 순서로 정합니다(첫째는 전설, 셋째까지는 희귀).
  /** @type {Rarity} */
  const rarity = figure.rarity ?? (figure.order === 1 ? "legend" : figure.order <= 3 ? "rare" : "common");
  // 속임수의 신은 비용 0 대신 효과가 작습니다.
  const trick = hasAny(domains, TRAITS.trick);
  const units = BUDGET[trick ? "trick" : "normal"][rarity];
  const cost = trick ? 0 : rarity === "legend" ? 2 : 1;

  // 보조 속성이 있으면 주 효과의 몫을 75%로 줄이고, 남은 몫 일부(35%)를 보조 효과에 씁니다.
  const main = primaryEffects(primary, units * (secondary ? 0.75 : 1), domains);
  const extra = secondary ? secondaryEffects(secondary, units * 0.35, domains) : [];
  const effects = merge([...main, ...extra]);
  // 주 효과가 힘·기반이면 권능 카드가 됩니다.
  const power = main.some((e) => POWER_OPS.has(e.op));
  // 큰 회복 카드는 한 전투에 한 번만 쓰게(소멸) 합니다.
  const bigHeal = effects.some((e) => e.op === "heal" && e.value >= 4);

  return {
    id: figure.slug,
    figureSlug: figure.slug,
    pantheonSlug: figure.pantheonSlug,
    continent: pantheon?.continent ?? null,
    name: figure.name,
    nameEn: figure.nameEn,
    epithet: figure.epithet,

    // Ark 인물의 소개는 첫 화면 묶음에 넣지 않으므로 카드 상세가 따로 받습니다(getSummary).
    summary: figure.summary ?? "",
    domains,
    rarity,
    type: typeOf(effects, power),
    aspect: primary,
    secondary,
    // 속성(상성): 영역 낱말로 정합니다(shared/lib/element.js).
    element: elementOf(figure.slug, domains, figure.pantheonSlug),
    cost,
    effects,
    exhaust: bigHeal && !power,
    retain: hasAny(domains, TRAITS.rebirth),
    target: needsTarget(effects) ? "enemy" : "none",
    upgraded: false,
    source: figure.source ?? "ark",
    wiki: figure.wiki ?? null,
  };
}

// 사서가 처음 들고 시작하는 기본 카드
/** @type {CardDef[]} */
export const BASIC_CARDS = [
  {
    id: "quill",
    figureSlug: null,
    pantheonSlug: null,
    continent: null,
    name: "필봉",
    nameEn: "Quill",
    epithet: "사서의 붓끝",
    summary: "Ark의 사서가 기록을 지우려는 것을 붓끝으로 찌릅니다.",
    domains: [],
    rarity: "basic",
    type: "attack",
    aspect: "war",
    secondary: null,
    // 사서의 기본 카드는 속성이 없습니다(상성 없이 1배).
    element: null,
    cost: 1,
    effects: [{ op: "damage", value: 6 }],
    exhaust: false,
    retain: false,
    target: "enemy",
    upgraded: false,
    source: "basic",
    wiki: null,
  },
  {
    id: "shelf",
    figureSlug: null,
    pantheonSlug: null,
    continent: null,
    name: "서가",
    nameEn: "Shelf",
    epithet: "사서의 방벽",
    summary: "책장을 세워 날아드는 망각을 막습니다.",
    domains: [],
    rarity: "basic",
    type: "skill",
    aspect: "guard",
    secondary: null,
    // 사서의 기본 카드는 속성이 없습니다(상성 없이 1배).
    element: null,
    cost: 1,
    effects: [{ op: "block", value: 5 }],
    exhaust: false,
    retain: false,
    target: "none",
    upgraded: false,
    source: "basic",
    wiki: null,
  },
];

/** 계산한 그대로의 신 카드 (밸런스 패치 전). 백오피스가 원래 값과 비교할 때 씁니다. */
export const BASE_FIGURE_CARDS = FIGURES.map(buildFigureCard);

/**
 * 밸런스 패치(저장소 파일 + 백오피스 데모 패치)를 카드 하나에 덮습니다.
 * 효과를 바꾸면 대상과 종류(공격·기술)도 효과에 맞게 다시 정합니다. 권능 카드는 권능으로 둡니다.
 * @param {CardDef} card @param {import("#shared/lib/balance/index.js").CardPatch | undefined} patch
 * @returns {CardDef}
 */
export function patchCard(card, patch) {
  if (!patch) return card;
  // 패치의 효과에서 카드가 쓰지 않는 칸(pierce)을 떼어 냅니다.
  // `({ pierce: _p, ...e }) => e`: pierce만 따로 받아 버리고(_p) 나머지를 e로 모으는 구조 분해입니다.
  const effects = /** @type {Effect[] | undefined} */ (patch.effects?.map(({ pierce: _p, ...e }) => e));
  // 원본을 고치지 않고 복사본을 고칩니다.
  const next = { ...card };
  if (patch.cost !== undefined) next.cost = patch.cost;
  if (patch.rarity !== undefined) next.rarity = patch.rarity;
  if (effects?.length) {
    next.effects = effects;
    next.target = needsTarget(effects) ? "enemy" : "none";
    if (card.type !== "power") next.type = typeOf(effects, false);
  }
  return next;
}

/** @param {string} id */
/** 출시된 카드인지: 숨긴 카드는 보상·도감·듀얼 덱에 나오지 않습니다. */
export const isReleased = (id) => BALANCE.cards[id]?.released !== false;

// 밸런스 패치를 덮은 신 카드
const PATCHED_CARDS = BASE_FIGURE_CARDS.map((card) => patchCard(card, BALANCE.cards[card.id]));

/** 신 카드 전체 (Ark의 신과 영웅 순서). 숨긴 카드는 뺍니다. */
export const FIGURE_CARDS = PATCHED_CARDS.filter((card) => isReleased(card.id));

// id로 카드를 찾는 표. 숨긴 카드도 이미 덱에 든 판·듀얼을 이어 할 수 있게 목록에는 남깁니다.
const CATALOG = new Map([...BASIC_CARDS, ...PATCHED_CARDS, ...HIDDEN_CARDS].map((card) => [card.id, card]));

// 강화된 카드의 사본을 id로 기억해 두는 표(getCard가 채움)
/** @type {Map<string, CardDef>} */
const UPGRADED = new Map();

// 강화했을 때의 수치. 에너지는 그대로, 작은 수치(뽑기·힘 등)는 +1, 나머지는 33%(최소 2) 올립니다.
/** @param {number} value @param {EffectOp} op */
function raise(value, op) {
  if (op === "energy") return value;
  if (op === "draw" || op === "strength" || op === "foundation" || op === "vulnerable" || op === "weak")
    return value + 1;
  return value + Math.max(2, Math.round(value * 0.33));
}

/**
 * 카드 정의를 찾습니다. 강화된 카드는 수치를 올린 사본을 돌려줍니다.
 * @param {string} id @param {boolean} [upgraded]
 * @returns {CardDef}
 */
export function getCard(id, upgraded = false) {
  const base = CATALOG.get(id);
  if (!base) throw new Error(`알 수 없는 카드: ${id}`);
  if (!upgraded) return base;
  // 강화 사본은 처음 찾을 때 한 번만 만들어 두고 다시 씁니다.
  // 전투 화면은 그릴 때마다 손의 카드를 모두 찾으므로, 매번 새 객체를 만들지 않게 하려는 것입니다.
  let copy = UPGRADED.get(id);
  if (!copy) {
    copy = {
      ...base,
      upgraded: true,
      effects: base.effects.map((effect) => ({ ...effect, value: raise(effect.value, effect.op) })),
    };
    UPGRADED.set(id, copy);
  }
  return copy;
}

// 그런 카드가 있는지(저장된 판을 검사할 때 씀)
/** @param {string} id */
export const hasCard = (id) => CATALOG.has(id);
