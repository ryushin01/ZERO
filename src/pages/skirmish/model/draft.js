// 군단 드래프트(2인 대전): 같은 후보 16명을 놓고 두 사람이 번갈아 한 명씩 뽑아 군단을 짭니다.
// 규칙 엔진과 같은 방식의 순수 함수입니다. 후보는 시드로 정하므로 같은 시드면 같은 후보가 나옵니다.
import { FIGURE_CARDS } from "#entities/card/index.js";
import { getFigure } from "#entities/figure/index.js";
import { createRng } from "#shared/lib/index.js";

import { ARMY_POINTS, ARMY_SIZE, equipArmy } from "./army.js";
import { pointsOf, RYUSHIN } from "./units.js";

/**
 * @typedef {{ seed: number, pool: string[], picks: [string[], string[]], done: [boolean, boolean], turn: 0 | 1 }} Draft
 * - pool: 아직 남은 후보(slug) / picks: 두 사람이 뽑은 인물(먼저 뽑은 인물이 지휘관) / done: 그만 뽑기로 했는지 / turn: 지금 뽑을 사람
 */

/** 후보 수(초월자 유신 한 명을 늘 더해 17명)와, 그 가운데 신의 수(두 사람 모두 신을 지휘관으로 세울 수 있게) */
export const DRAFT_POOL = 17;
const DRAFT_GODS = 6;
const DRAFT_NORMAL = 16;
/** 뽑는 순서: 1 → 2 → 2 → 1을 되풀이합니다(먼저 뽑는 쪽의 이점을 줄임). */
const ORDER = /** @type {(0 | 1)[]} */ ([0, 1, 1, 0]);

/** 그 사람이 쓴 신위 @param {Draft} draft @param {0 | 1} side */
export const draftPoints = (draft, side) => draft.picks[side].reduce((sum, slug) => sum + pointsOf(slug), 0);

/** 그 사람이 더 뽑을 수 있는 후보 @param {Draft} draft @param {0 | 1} side */
const affordable = (draft, side) =>
  draft.picks[side].length >= ARMY_SIZE
    ? []
    : draft.pool.filter((slug) => draftPoints(draft, side) + pointsOf(slug) <= ARMY_POINTS);

/** 다음에 뽑을 사람을 정합니다. 더 뽑을 수 없는 사람은 그만 뽑은 것으로 칩니다. @param {Draft} draft */
function settle(draft) {
  for (const side of /** @type {const} */ ([0, 1])) if (!affordable(draft, side).length) draft.done[side] = true;
  const next = ORDER[(draft.picks[0].length + draft.picks[1].length) % ORDER.length];
  draft.turn = draft.done[next] ? /** @type {0 | 1} */ (1 - next) : next;
  return draft;
}

/**
 * 드래프트를 시작합니다: 신 6명과 그 밖의 인물 10명을 시드로 골라 후보로 두고, 초월자 유신을 늘 하나 더합니다.
 * 유신은 신위를 모두 쓰므로 첫 장으로만 뽑을 수 있고, 뽑으면 그 사람은 더 뽑지 않습니다(불사조의 군주가 곁에 섭니다).
 * @param {number} seed @returns {Draft}
 */
export function createDraft(seed) {
  const rng = createRng(seed);
  /** 목록에서 n명을 겹치지 않게 뽑습니다. @param {string[]} list @param {number} n */
  const take = (list, n) => {
    const rest = [...list];
    const out = [];
    while (out.length < n && rest.length) out.push(...rest.splice(rng.int(0, rest.length - 1), 1));
    return out;
  };
  const gods = FIGURE_CARDS.filter((card) => getFigure(card.id)?.kind === "god").map((card) => card.id);
  const others = FIGURE_CARDS.filter((card) => getFigure(card.id)?.kind !== "god").map((card) => card.id);
  const pool = [...take(gods, DRAFT_GODS), ...take(others, DRAFT_NORMAL - DRAFT_GODS), RYUSHIN];
  return settle({ seed, pool, picks: [[], []], done: [false, false], turn: 0 });
}

/** 두 사람 모두 다 뽑았는지 @param {Draft} draft */
export const isDraftOver = (draft) => draft.done[0] && draft.done[1];

/**
 * 그 후보를 지금 뽑을 수 있는지와, 못 뽑는다면 그 이유
 * @param {Draft} draft @param {string} slug
 */
export function canPick(draft, slug) {
  if (isDraftOver(draft)) return { ok: false, reason: "드래프트가 끝났습니다." };
  if (!draft.pool.includes(slug)) return { ok: false, reason: "이미 뽑힌 인물입니다." };
  if (!affordable(draft, draft.turn).includes(slug))
    return { ok: false, reason: `신위가 모자랍니다. (남은 신위 ${ARMY_POINTS - draftPoints(draft, draft.turn)})` };
  return { ok: true, reason: "" };
}

/** 지금 뽑을 사람이 그 후보를 뽑습니다. @param {Draft} prev @param {string} slug @returns {Draft} */
export function pickRecruit(prev, slug) {
  if (!canPick(prev, slug).ok) return prev;
  const draft = structuredClone(prev);
  draft.picks[draft.turn].push(slug);
  draft.pool = draft.pool.filter((id) => id !== slug);
  return settle(draft);
}

/** 지금 뽑을 사람이 그만 뽑습니다(한 명은 뽑은 뒤에만). @param {Draft} prev @returns {Draft} */
export function stopDraft(prev) {
  if (isDraftOver(prev) || !prev.picks[prev.turn].length) return prev;
  const draft = structuredClone(prev);
  draft.done[draft.turn] = true;
  return settle(draft);
}

/**
 * 뽑은 인물로 두 군단을 만듭니다: 먼저 뽑은 인물이 지휘관이고, 남은 신위로 장비를 끼웁니다.
 * @param {Draft} draft @returns {import("./skirmish.js").Recruit[][]}
 */
export function draftArmies(draft) {
  return draft.picks.map((picks) => equipArmy(picks.map((slug, i) => ({ slug, leader: i === 0, gear: {} }))));
}

/**
 * 봇이 뽑습니다: 첫 장은 가장 비싼 신(지휘관), 그다음은 남은 신위 안에서 가장 비싼 인물.
 * 더 뽑을 인물이 없으면 그만 뽑습니다.
 * @param {Draft} draft @returns {Draft}
 */
export function botPick(draft) {
  const options = draft.pool.filter((slug) => canPick(draft, slug).ok);
  if (!options.length) return stopDraft(draft);
  const first = !draft.picks[draft.turn].length;
  const gods = options.filter((slug) => getFigure(slug)?.kind === "god");
  const pool = first && gods.length ? gods : options;
  // 신위가 같으면 후보에 먼저 놓인 인물(시드로 정해짐)
  const best = pool.toSorted((a, b) => pointsOf(b) - pointsOf(a))[0];
  return pickRecruit(draft, best);
}
