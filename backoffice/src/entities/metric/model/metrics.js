import { createRng } from "#shared/lib/index.js";

/**
 * 밸런스 지표: 데모 시드 값과 이 브라우저의 실제 기록.
 * 게임은 서버 없이 브라우저에만 기록을 두므로 모든 플레이어의 통계는 없습니다.
 * - 데모 값(cardMetric): 카드 아이디로 정한 시드와 카드의 지금 수치(몫)로 만든 값. 수치를 고치면 몫이 바뀌어
 *   지표도 따라 움직이므로, 편집의 방향을 가늠하는 데 씁니다.
 * - 실제 값(realMetric): 이 브라우저에서 끝낸 판이 남긴 카드 통계(제시·선택·든 판·이긴 판). 표본이 적을 수 있습니다.
 *
 * @typedef {import("#entities/card/index.js").CardDef} CardDef
 * @typedef {{ id: string, offered: number, pickRate: number, winRate: number, power: number }} CardMetric
 */

/** 효과마다 몫 1에 해당하는 수치(카드 규칙의 RATE와 같은 눈금) */
// 지표는 실제 통계가 아니라 "카드 id에서 만든 고정된 가짜 값"입니다(게임이 서버에 기록을 보내지 않으므로).
// 같은 카드는 언제나 같은 값이 나오고, 카드의 세기(power)에 따라 그럴듯하게 달라집니다.
const UNIT = {
  damage: 6,
  block: 5.5,
  draw: 1.6,
  heal: 2.2,
  energy: 0.9,
  strength: 1.4,
  foundation: 2.4,
  erosion: 3.5,
  vulnerable: 1.2,
  weak: 1.2,
};

/** 희귀도별 기준 몫과 선택률 */
const RARITY_BASE = {
  common: { power: 1.35, pick: 0.11 },
  rare: { power: 1.6, pick: 0.16 },
  legend: { power: 1.6, pick: 0.22 },
};

/** 아이디 → 31비트 시드 (FNV-1a) @param {string} text */
export function seedOf(text) {
  let hash = 0x811c9dc5;
  for (const ch of text) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % 2 ** 31;
}

/**
 * 비용 1당 효과의 몫. 모든 적을 치는 효과는 조금 더 쳐 줍니다.
 * @param {Pick<CardDef, "cost" | "effects">} card
 */
export function powerOf(card) {
  const units = card.effects.reduce((sum, e) => {
    const unit = UNIT[/** @type {keyof typeof UNIT} */ (e.op)];
    if (!unit) return sum;
    return sum + ((e.value * (e.times ?? 1)) / unit) * (e.all ? 1.33 : 1);
  }, 0);
  return units / Math.max(card.cost, 0.6);
}

// 값을 min~max 사이로 묶습니다.
const clamp = (/** @type {number} */ v, /** @type {number} */ min, /** @type {number} */ max) =>
  Math.min(max, Math.max(min, v));

/**
 * 카드 하나의 데모 지표
 * @param {CardDef} card
 * @returns {CardMetric}
 */
export function cardMetric(card) {
  const rng = createRng(seedOf(`metric:${card.id}`));
  const base = RARITY_BASE[/** @type {keyof typeof RARITY_BASE} */ (card.rarity)] ?? RARITY_BASE.common;
  const power = powerOf(card);
  const ratio = power / base.power;
  const offered = 240 + Math.floor(rng.float() * 1800);
  const pickRate = clamp(base.pick * (0.7 + rng.float() * 0.6) * Math.sqrt(Math.max(ratio, 0.05)), 0.01, 0.6);
  const winRate = clamp(0.42 + (rng.float() - 0.5) * 0.1 + (ratio - 1) * 0.12, 0.2, 0.8);
  return { id: card.id, offered, pickRate, winRate, power };
}

/**
 * 이 브라우저에 쌓인 실제 기록으로 본 카드 하나의 지표. 표본이 없으면 그 칸은 null입니다.
 * - 선택률: 보상에 제시된 횟수 가운데 고른 횟수
 * - 승률: 마지막 덱에 그 카드가 든 판 가운데 이긴 판
 * @param {{ offered: number, taken: number, runs: number, wins: number } | undefined} stat 게임이 남긴 카드 통계(records.cards[id])
 * @returns {{ offered: number, runs: number, pickRate: number | null, winRate: number | null }}
 */
export function realMetric(stat) {
  const offered = stat?.offered ?? 0;
  const runs = stat?.runs ?? 0;
  return {
    offered,
    runs,
    pickRate: offered > 0 ? (stat?.taken ?? 0) / offered : null,
    winRate: runs > 0 ? (stat?.wins ?? 0) / runs : null,
  };
}

/** 승률로 본 밸런스 표시 @param {number} winRate */
export const verdictOf = (winRate) => (winRate >= 0.55 ? "강함" : winRate <= 0.36 ? "약함" : "보통");

/**
 * 2인 듀얼 데모 기록: 날짜로 시드를 정해 같은 날은 같은 기록을 보여 줍니다.
 * @param {string} day @param {{ id: string, name: string }[]} classes @param {number} [count]
 */
export function demoDuels(day, classes, count = 8) {
  const rng = createRng(seedOf(`duel:${day}`));
  return Array.from({ length: count }, (_, i) => {
    const [a, b] = rng.sample(classes, 2);
    return {
      id: `d${i + 1}`,
      classes: /** @type {[string, string]} */ ([a.id, b.id]),
      winner: /** @type {0 | 1} */ (rng.float() < 0.5 ? 0 : 1),
      turns: rng.int(5, 19),
      minutesAgo: (i + 1) * rng.int(6, 40),
    };
  });
}
