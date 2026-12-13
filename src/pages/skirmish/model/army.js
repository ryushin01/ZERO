// 군단 짜기. 신위(점수) 24점 안에서 지휘관 하나와 나머지 유닛을 고릅니다.
// 직접 고를 수도 있고(validateArmy로 검사), 신화 계열 하나를 골라 추천 군단을 받을 수도 있습니다(recommendArmy).
import { BONDS } from "#entities/bond/index.js";
import { FIGURE_CARDS } from "#entities/card/index.js";
import { getFigure, getPantheon, PANTHEONS } from "#entities/figure/index.js";

import { armsOf, gearPoints, isRecruit, ownArmament, pointsOf } from "./units.js";
import { BALANCE } from "#shared/lib/balance/index.js";
import { SKIRMISH_DEFAULTS } from "#shared/config/index.js";

/**
 * @typedef {import("./skirmish.js").Recruit} Recruit
 */

/** 군단의 신위 한도와 유닛 수 한도 */
// 백오피스의 밸런스 패치(skirmish.army)가 있으면 그 값을 씁니다.
export const ARMY_POINTS = BALANCE.skirmish?.army?.points ?? SKIRMISH_DEFAULTS.army.points;
export const ARMY_SIZE = 6;

const RARITY_RANK = /** @type {Record<string, number>} */ ({ legend: 2, rare: 1, common: 0 });

/** 인물 하나의 신위: 인물 + 장비 @param {Recruit} recruit */
export const recruitPoints = (recruit) => pointsOf(recruit.slug) + gearPoints(recruit.gear ?? {});

/** 군단의 신위 합계 @param {Recruit[]} army */
export const armyPoints = (army) => army.reduce((sum, recruit) => sum + recruitPoints(recruit), 0);

/**
 * 군단이 규칙에 맞는지와, 안 맞는다면 그 이유
 * @param {Recruit[]} army
 */
export function validateArmy(army) {
  if (!army.length) return { ok: false, reason: "유닛을 하나 이상 골라 주세요." };
  if (army.some((recruit) => !isRecruit(recruit.slug)))
    return { ok: false, reason: "지금은 없는 인물이 들어 있습니다." };
  if (new Set(army.map((recruit) => recruit.slug)).size !== army.length)
    return { ok: false, reason: "같은 인물은 한 번만 고를 수 있습니다." };
  if (army.filter((recruit) => recruit.leader).length !== 1)
    return { ok: false, reason: "지휘관을 한 명 정해 주세요." };
  if (army.length > ARMY_SIZE) return { ok: false, reason: `유닛은 ${ARMY_SIZE}명까지입니다.` };
  const points = armyPoints(army);
  if (points > ARMY_POINTS)
    return { ok: false, reason: `신위가 ${points - ARMY_POINTS}점 넘었습니다. (한도 ${ARMY_POINTS})` };
  return { ok: true, reason: "" };
}

/** 그 인물에게 끼울 장비: 주인 무구와, 신화 속 짝인 탈것·동반자(있으면) @param {string} slug @returns {import("./units.js").Gear} */
export function signatureGear(slug) {
  const partner = BONDS.find((bond) => bond.rider === slug)?.partner ?? null;
  const own = ownArmament(slug);
  return { arms: own ? [own] : [], partner };
}

/** 그 계열의 인물 카드(강한 순: 희귀도 → Ark의 순서) @param {string} pantheonSlug */
export function rosterOf(pantheonSlug) {
  return FIGURE_CARDS.filter((card) => card.pantheonSlug === pantheonSlug).toSorted(
    (a, b) =>
      RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || (getFigure(a.id)?.order ?? 0) - (getFigure(b.id)?.order ?? 0),
  );
}

/**
 * 남은 신위로 장비를 끼웁니다(앞에 선 인물부터 주인 무구, 그다음 신화 속 짝). 받은 군단을 고쳐 그대로 돌려줍니다.
 * @param {Recruit[]} army @returns {Recruit[]}
 */
export function equipArmy(army) {
  for (const recruit of army) {
    const { arms = [], partner } = signatureGear(recruit.slug);
    const fits = (/** @type {import("./units.js").Gear} */ gear) =>
      armyPoints(army) - recruitPoints(recruit) + recruitPoints({ ...recruit, gear }) <= ARMY_POINTS;
    // 주인 무구를 이미 든 무구 뒤에 더합니다(다섯 점이 넘으면 armsOf가 자름).
    const withOwn = { ...recruit.gear, arms: [...armsOf(recruit.gear ?? {}), ...arms] };
    if (arms.length && fits(withOwn)) recruit.gear = withOwn;
    if (partner && !army.some((r) => r.slug === partner) && fits({ ...recruit.gear, partner }))
      recruit.gear = { ...recruit.gear, partner };
  }
  return army;
}

/**
 * 추천 군단: 그 계열에서 가장 높은 신을 지휘관으로 세우고, 점수가 되는 만큼 강한 인물부터 채운 뒤(다섯 명 안팎),
 * 남은 점수로 주인 무구·신화 속 짝을 끼웁니다. 같은 계열이면 늘 같은 군단이 나옵니다.
 * @param {string} pantheonSlug @returns {Recruit[]}
 */
export function recommendArmy(pantheonSlug) {
  const roster = rosterOf(pantheonSlug);
  const leader = roster.find((card) => getFigure(card.id)?.kind === "god") ?? roster[0];
  if (!leader) return [];
  /** @type {Recruit[]} */
  const army = [{ slug: leader.id, leader: true, gear: {} }];
  // ① 먼저 사람을 채웁니다. 강한 인물만 고르면 두세 명으로 점수가 다 차서 판이 단조로워지므로,
  //    가장 강한 인물 하나를 더한 뒤에는 신위가 낮은 인물부터 채워 다섯 명 안팎이 되게 합니다.
  const rest = roster.filter((card) => card.id !== leader.id);
  const ace = rest.find((card) => armyPoints(army) + pointsOf(card.id) <= ARMY_POINTS - 6);
  if (ace) army.push({ slug: ace.id, leader: false, gear: {} });
  // toSorted는 순서가 같은 것끼리 원래 순서를 지키므로(안정 정렬), 같은 신위 안에서는 강한 순서가 남습니다.
  for (const card of rest.toSorted((a, b) => pointsOf(a.id) - pointsOf(b.id))) {
    if (army.length >= ARMY_SIZE - 1) break;
    if (army.some((recruit) => recruit.slug === card.id)) continue;
    if (armyPoints(army) + pointsOf(card.id) <= ARMY_POINTS) army.push({ slug: card.id, leader: false, gear: {} });
  }
  // ② 남은 점수로 장비를 끼웁니다: 지휘관부터, 주인 무구 → 신화 속 짝 순서로.
  //    다른 유닛으로 이미 서 있는 인물은 탈것·동반자로 끼우지 않습니다.
  return equipArmy(army);
}

/** 추천 군단을 고를 수 있는 계열: 인물이 셋 이상인 계열 */
export const ARMY_PANTHEONS = PANTHEONS.filter((pantheon) => rosterOf(pantheon.slug).length >= 3).map((pantheon) => ({
  slug: pantheon.slug,
  name: getPantheon(pantheon.slug)?.name ?? pantheon.slug,
}));
