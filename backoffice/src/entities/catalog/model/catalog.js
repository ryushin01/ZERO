import { BASE_ARMAMENTS, patchArmament } from "#entities/armament/index.js";
import { BASE_BATTLEFIELDS, REALMS } from "#entities/battlefield/index.js";
import { BASE_FIGURE_CARDS, patchCard } from "#entities/card/index.js";
import { BASE_ENCOUNTERS, BASE_ENEMIES } from "#entities/enemy/index.js";
import { getPantheon, PANTHEONS } from "#entities/figure/index.js";

/**
 * 게임 데이터를 패치(백오피스가 고치는 중인 값) 기준으로 보는 목록.
 * 게임 쪽 ARMAMENTS·FIGURE_CARDS는 처음 읽을 때의 패치로 굳으므로, 백오피스는 원래 값(BASE_*)에 지금 패치를 덮어 봅니다.
 *
 * @typedef {import("#shared/lib/balance/index.js").Balance} Balance
 * @typedef {import("#entities/card/index.js").CardDef} CardDef
 * @typedef {import("#entities/armament/index.js").ArmamentDef} ArmamentDef
 * @typedef {import("#entities/enemy/index.js").EnemyDef} EnemyDef
 * @typedef {import("#entities/battlefield/index.js").Battlefield} Battlefield
 * @typedef {{ card: CardDef, base: CardDef, released: boolean, edited: boolean }} CardRow
 * @typedef {{ arm: ArmamentDef, base: ArmamentDef, released: boolean, edited: boolean }} ArmamentRow
 */

// 게임의 엔티티를 "읽기만" 합니다. 원래 값(BASE_*)에 패치를 덮어, 표의 한 줄(원래 값·지금 값·고쳤는지)을 만듭니다.
export const CARD_TOTAL = BASE_FIGURE_CARDS.length;
export const ARMAMENT_TOTAL = BASE_ARMAMENTS.length;

// id로 바로 찾는 표들
const CARD_BY_ID = new Map(BASE_FIGURE_CARDS.map((c) => [c.id, c]));
const ARM_BY_ID = new Map(BASE_ARMAMENTS.map((a) => [a.id, a]));
const ENEMY_BY_ID = new Map(BASE_ENEMIES.map((e) => [e.id, e]));
const FIELD_BY_ID = new Map(BASE_BATTLEFIELDS.map((f) => [f.id, f]));

/** @param {Balance} balance @returns {CardRow[]} */
export const cardRows = (balance) =>
  BASE_FIGURE_CARDS.map((base) => {
    const patch = balance.cards[base.id];
    return { card: patchCard(base, patch), base, released: patch?.released !== false, edited: Boolean(patch) };
  });

/** @param {Balance} balance @param {string} id @returns {CardRow | null} */
export function cardRow(balance, id) {
  const base = CARD_BY_ID.get(id);
  if (!base) return null;
  const patch = balance.cards[id];
  return { card: patchCard(base, patch), base, released: patch?.released !== false, edited: Boolean(patch) };
}

/** @param {Balance} balance @returns {ArmamentRow[]} */
export const armamentRows = (balance) =>
  BASE_ARMAMENTS.map((base) => {
    const patch = balance.armaments[base.id];
    return { arm: patchArmament(base, patch), base, released: patch?.released !== false, edited: Boolean(patch) };
  });

/** @param {Balance} balance @param {string} id @returns {ArmamentRow | null} */
export function armamentRow(balance, id) {
  const base = ARM_BY_ID.get(id);
  if (!base) return null;
  const patch = balance.armaments[id];
  return { arm: patchArmament(base, patch), base, released: patch?.released !== false, edited: Boolean(patch) };
}

/** 패치를 덮은 괴물 @param {Balance} balance @returns {{ enemy: EnemyDef, base: EnemyDef }[]} */
export const enemyRows = (balance) =>
  BASE_ENEMIES.map((base) => {
    const hp = balance.enemies[base.id]?.hp;
    return { enemy: hp ? { ...base, hp } : base, base };
  });

/** 패치를 덮은 전장 @param {Balance} balance @returns {{ field: Battlefield, base: Battlefield, enabled: boolean }[]} */
export const fieldRows = (balance) =>
  BASE_BATTLEFIELDS.map((base) => {
    const patch = balance.battlefields[base.id];
    return {
      field: patch?.value === undefined ? base : { ...base, value: patch.value },
      base,
      enabled: patch?.enabled !== false,
    };
  });

/** 영역의 판에 나올 전장(모두 끄면 모두) @param {Balance} balance @returns {(realm: import("#entities/battlefield/index.js").Realm) => Battlefield[]} */
export const fieldPicker = (balance) => (realm) => {
  const rows = fieldRows(balance).filter((row) => row.field.realm === realm);
  const on = rows.filter((row) => row.enabled);
  return (on.length ? on : rows).map((row) => row.field);
};

/** 장의 보스 후보가 될 수 있는 괴물 @param {1 | 2 | 3} act */
export const bossChoices = (act) => BASE_ENEMIES.filter((e) => e.tier === "boss" && e.act === act);

/** @param {string} id @param {1 | 2 | 3} act */
export const isBossOfAct = (id, act) => ENEMY_BY_ID.get(id)?.tier === "boss" && ENEMY_BY_ID.get(id)?.act === act;

/** 장의 보스 후보 무리(패치 반영) @param {Balance} balance @param {1 | 2 | 3} act @returns {string[][]} */
export function bossPool(balance, act) {
  const picked = (balance.bosses[/** @type {"1" | "2" | "3"} */ (String(act))] ?? []).filter((id) =>
    isBossOfAct(id, act),
  );
  return picked.length ? picked.map((id) => [id]) : BASE_ENCOUNTERS[act].boss;
}

/** @param {string} id */
export const enemyName = (id) => ENEMY_BY_ID.get(id)?.name ?? id;
/** @param {string} id */
export const fieldName = (id) => FIELD_BY_ID.get(id)?.name ?? id;
/** @param {string | null} slug */
export const pantheonName = (slug) => (slug ? (getPantheon(slug)?.name ?? slug) : "—");

/** 카드가 있는 신화 계열(카드 순서대로) */
export const CARD_PANTHEONS = PANTHEONS.filter((p) => BASE_FIGURE_CARDS.some((c) => c.pantheonSlug === p.slug));

/** 가져오기 검사에 쓰는 아이디 목록 */
export const KNOWN_IDS = {
  cards: new Set(CARD_BY_ID.keys()),
  armaments: new Set(ARM_BY_ID.keys()),
  enemies: new Set(ENEMY_BY_ID.keys()),
  battlefields: new Set(FIELD_BY_ID.keys()),
  bossOf: isBossOfAct,
};

export { REALMS };
