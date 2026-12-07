import { STORAGE_KEYS } from "#shared/config/index.js";
import {
  emptyBalance,
  FILE_BALANCE,
  mergeBalance,
  parseBalance,
  readStoredBalance,
} from "#shared/lib/balance/index.js";
import { storage } from "#shared/lib/index.js";

/**
 * 백오피스에서 고친 값(밸런스 패치)을 다룹니다.
 *
 * 편집 → 게임 반영:
 * - 데모: 고친 값을 브라우저 저장소 `zero:balance`에 둡니다. 게임(/)은 같은 출처라 다음에 열 때 이 값을 읽어 덮습니다.
 * - 운영: 「내보내기」로 받은 JSON(저장소 파일 + 브라우저 패치를 합친 것)을 `src/shared/config/balance.json`에 넣어
 *   PR로 병합하면 배포와 함께 모두에게 반영됩니다.
 *
 * @typedef {import("#shared/lib/balance/index.js").Balance} Balance
 * @typedef {import("#shared/lib/balance/index.js").CardPatch} CardPatch
 * @typedef {import("#shared/lib/balance/index.js").ArmamentPatch} ArmamentPatch
 * @typedef {import("#shared/lib/balance/index.js").EnemyPatch} EnemyPatch
 * @typedef {import("#shared/lib/balance/index.js").BattlefieldPatch} BattlefieldPatch
 * @typedef {{ cards: Set<string>, armaments: Set<string>, enemies: Set<string>, battlefields: Set<string>, bossOf: (id: string, act: 1 | 2 | 3) => boolean }} KnownIds
 */

/** 이 브라우저에 저장된 백오피스 패치 */
// "초안(draft)" = 백오피스가 이 브라우저에 저장해 둔 밸런스 패치. 게임과 같은 열쇠(zero:balance)를 씁니다.
export const loadDraft = () => readStoredBalance();

/** @param {Balance} draft @returns {Balance} 저장한 값 */
export function saveDraft(draft) {
  const saved = { ...draft, updatedAt: new Date().toISOString() };
  storage.write(STORAGE_KEYS.balance, saved);
  return saved;
}

/** 데모 데이터 초기화: 브라우저 패치를 지웁니다(저장소 파일의 값만 남음). */
export function clearDraft() {
  storage.remove(STORAGE_KEYS.balance);
  return emptyBalance();
}

/** 게임이 실제로 쓰게 될 패치: 저장소 파일 위에 브라우저 패치 @param {Balance} draft */
export const effectiveBalance = (draft) => mergeBalance(FILE_BALANCE, draft);

/**
 * 묶음의 항목 하나를 바꿉니다. patch가 비었거나 null이면 지웁니다(원래 값으로).
 * @template {"cards" | "armaments" | "enemies" | "battlefields" | "skirmish"} K
 * @param {Balance} draft @param {K} section @param {string} id @param {Balance[K][string] | null} patch
 * @returns {Balance}
 */
// 받은 초안을 고치지 않고 새 객체를 만들어 돌려줍니다(불변). 원래 값과 같아진 칸은 지워 패치를 작게 유지합니다.
export function setPatch(draft, section, id, patch) {
  const next = { ...draft[section] };
  if (!patch || Object.keys(patch).length === 0) delete next[id];
  else next[id] = patch;
  return { ...draft, [section]: next };
}

/** 장의 보스 후보를 정합니다. null이면 원래 후보 @param {Balance} draft @param {1 | 2 | 3} act @param {string[] | null} ids */
export function setBosses(draft, act, ids) {
  const bosses = { ...draft.bosses };
  const key = /** @type {"1" | "2" | "3"} */ (String(act));
  if (!ids || !ids.length) delete bosses[key];
  else bosses[key] = ids;
  return { ...draft, bosses };
}

/** 그날 오늘의 신화 시드를 고정합니다. null이면 날짜로 정한 시드 @param {Balance} draft @param {string} day @param {number | null} seed */
export function setDailySeed(draft, day, seed) {
  const daily = { ...draft.daily };
  if (seed === null) delete daily[day];
  else daily[day] = { seed };
  return { ...draft, daily };
}

/** 고친 항목 수 @param {Balance} balance */
export const editCount = (balance) =>
  Object.keys(balance.cards).length +
  Object.keys(balance.armaments).length +
  Object.keys(balance.enemies).length +
  Object.keys(balance.battlefields).length +
  Object.keys(balance.bosses).length +
  Object.keys(balance.daily).length +
  Object.keys(balance.skirmish ?? {}).length;

/** 내보낼 JSON 글: 저장소 파일과 같은 모양(그대로 `src/shared/config/balance.json`에 넣음) @param {Balance} draft */
export function exportText(draft) {
  const { updatedAt, ...rest } = effectiveBalance(draft);
  return `${JSON.stringify({ ...rest, updatedAt: updatedAt ?? new Date().toISOString() }, null, 2)}\n`;
}

/**
 * 가져올 JSON 글을 검사합니다. 모양이 틀리거나 지금 게임에 없는 아이디가 하나라도 있으면 가져오지 않습니다.
 * @param {string} text @param {KnownIds} known
 * @returns {{ ok: true, value: Balance } | { ok: false, errors: string[] }}
 */
// 가져오기: JSON으로 읽고 → 모양 검사(parseBalance) → 지금 있는 id인지 검사. 하나라도 틀리면 가져오지 않습니다.
export function readImport(text, known) {
  /** @type {unknown} */
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["JSON으로 읽을 수 없는 파일입니다."] };
  }
  const { value, errors } = parseBalance(json);
  for (const section of /** @type {const} */ (["cards", "armaments", "enemies", "battlefields"])) {
    for (const id of Object.keys(value[section])) {
      if (!known[section].has(id)) errors.push(`${section}.${id}: 게임에 없는 아이디입니다.`);
    }
  }
  for (const [act, ids] of Object.entries(value.bosses)) {
    for (const id of ids) {
      if (!known.bossOf(id, /** @type {1 | 2 | 3} */ (Number(act))))
        errors.push(`bosses.${act}: ${id}는 ${act}장의 보스가 아닙니다.`);
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, value };
}
