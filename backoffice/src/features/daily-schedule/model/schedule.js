import { bossPool, enemyName, fieldName, fieldPicker } from "#bo/entities/catalog/index.js";
import { baseDailySeed, bossFor, dailyKey, fieldsFor, guideOptions } from "#features/run/index.js";

/**
 * 오늘의 신화 일정 미리 보기(기능). 게임과 같은 함수(길잡이 후보·전장·보스)를 지금 고치는 중인 패치로 돌립니다.
 * @typedef {import("#shared/lib/balance/index.js").Balance} Balance
 * @typedef {{ key: string, seed: number, pinned: boolean, guides: string[], fields: string[], bosses: string[] }} DayPlan
 */

/** 오늘(한국 시간) */
export const today = () => dailyKey();

/**
 * @param {Balance} balance @param {string} key
 * @returns {DayPlan}
 */
// 게임의 규칙 함수(시드 → 길잡이 후보·전장·보스)를 그대로 불러, 게임이 그날 보여 줄 것과 같은 결과를 냅니다.
export function dayPlan(balance, key) {
  const pinned = balance.daily[key]?.seed;
  const seed = pinned ?? baseDailySeed(key);
  const fields = fieldsFor(seed, fieldPicker(balance));
  const acts = /** @type {const} */ ([1, 2, 3]);
  return {
    key,
    seed,
    pinned: pinned !== undefined,
    guides: guideOptions(seed).map((p) => p.name),
    fields: acts.map((act) => fieldName(fields[act])),
    bosses: acts.map((act) => bossFor(seed, act, bossPool(balance, act)).map(enemyName).join("·")),
  };
}
