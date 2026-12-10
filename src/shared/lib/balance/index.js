import baseFile from "../../config/balance.json" with { type: "json" };
import { STORAGE_KEYS } from "../../config/index.js";

import { renameLegacyIds } from "../legacy-id.js";
import { storage } from "../storage.js";

/**
 * 게임 수치 덮어쓰기(밸런스 패치).
 *
 * 카드·무구 수치는 Ark의 기록에서 계산하고 괴물·전장은 코드에 있으므로, 운영에서 고친 값은 그 위에 덮는 패치로 둡니다.
 * 1) 저장소 파일 `src/shared/config/balance.json`: 저장소에 넣어 모두에게 반영하는 패치(운영 반영)
 * 2) 브라우저 저장소 `zero:balance`: 백오피스 데모에서 고친 패치. 같은 출처라 게임 데모도 바로 읽습니다.
 * 백오피스가 내보내는 JSON은 1)과 같은 모양이라 그대로 파일에 넣으면 됩니다.
 *
 * 이 모듈은 shared/lib의 index.js로 다시 내보내지 않고 바로 가져옵니다(`#shared/lib/balance/index.js`).
 * 처음 읽을 때 저장소를 읽는 모듈이 공용 index에 들어가면 묶음 순서를 지키려고 첫 화면 묶음이 잘게 나뉘어 커집니다.
 *
 * 이 파일의 대부분은 "바깥에서 온 값 검사"입니다. 패치는 사용자가 고칠 수 있는 브라우저 저장소나 가져온 파일에서
 * 오므로 믿지 않고, 모양이 맞는 값만 골라 씁니다(타입스크립트 프로젝트에서 Zod가 하는 일을 손으로 한 것).
 *
 * @typedef {"damage" | "block" | "draw" | "heal" | "energy" | "strength" | "foundation" | "erosion" | "vulnerable" | "weak" | "cleanse"} PatchOp
 * @typedef {{ op: PatchOp, value: number, times?: number, all?: boolean, pierce?: boolean }} PatchEffect
 * @typedef {{ cost?: number, rarity?: "common" | "rare" | "legend", effects?: PatchEffect[], released?: boolean }} CardPatch
 * @typedef {{ cost?: number, cooldown?: number, effects?: PatchEffect[], released?: boolean }} ArmamentPatch
 * @typedef {{ hp?: [number, number] }} EnemyPatch
 * @typedef {{ value?: number, enabled?: boolean }} BattlefieldPatch
 * @typedef {{ hp?: number, atk?: number, def?: number, move?: number, rally?: number, power?: number, points?: number }} SkirmishPatch
 *   피규어 게임: 종류(god·hero·monster·other)와 유신(ryushin)·불사조의 군주(phoenix)마다 기본 능력치, faith에 독려(rally)·권능(power)의 신앙, army에 군단 신위(points)
 * @typedef {{
 *   kind: "zero-balance", version: 1, updatedAt?: string,
 *   cards: Record<string, CardPatch>, armaments: Record<string, ArmamentPatch>,
 *   enemies: Record<string, EnemyPatch>, battlefields: Record<string, BattlefieldPatch>,
 *   bosses: Partial<Record<"1" | "2" | "3", string[]>>, daily: Record<string, { seed: number }>,
 *   skirmish: Record<string, SkirmishPatch>,
 * }} Balance
 */

// 파일 종류 표시. 다른 JSON을 실수로 가져오지 않게 맨 먼저 확인합니다.
export const BALANCE_KIND = "zero-balance";

// 카드에 쓸 수 있는 효과 종류
const CARD_OPS = [
  "damage",
  "block",
  "draw",
  "heal",
  "energy",
  "strength",
  "foundation",
  "erosion",
  "vulnerable",
  "weak",
];
// 무구는 카드의 효과에 "정화(cleanse)"가 더 있습니다.
const ARM_OPS = [...CARD_OPS, "cleanse"];
const RARITIES = ["common", "rare", "legend"];
// 날짜(2026-12-07)와 아이디(소문자·숫자·하이픈, 64자 이하)의 모양을 검사하는 정규식
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

// 빈 패치. 함수로 둔 까닭: 부를 때마다 새 객체를 만들어야, 한곳에서 고친 것이 다른 곳에 새지 않습니다.
/** @returns {Balance} */
export const emptyBalance = () => ({
  kind: BALANCE_KIND,
  version: 1,
  cards: {},
  armaments: {},
  enemies: {},
  battlefields: {},
  bosses: {},
  daily: {},
  skirmish: {},
});

// 배열이 아닌 보통 객체인지. `v is ...`는 "true면 v를 그 타입으로 봐도 된다"고 타입 검사에 알려 주는 타입 가드입니다.
/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

// min 이상 max 이하의 정수인지
/** @param {unknown} v @param {number} min @param {number} max @returns {v is number} */
const isInt = (v, min, max) =>
  Number.isInteger(v) && /** @type {number} */ (v) >= min && /** @type {number} */ (v) <= max;

/**
 * 효과 목록을 검사해 읽습니다. 하나라도 틀리면 errors에 이유를 적고 null을 돌려줍니다.
 * path는 오류 문장에 적을 위치("cards.zeus.effects")입니다.
 * @param {unknown} list @param {string[]} ops @param {string} path @param {string[]} errors
 * @returns {PatchEffect[] | null}
 */
function readEffects(list, ops, path, errors) {
  if (!Array.isArray(list) || list.length > 6) {
    errors.push(`${path}: 효과는 6개 이하의 목록이어야 합니다.`);
    return null;
  }
  /** @type {PatchEffect[]} */
  const effects = [];
  // entries()는 [순서 번호, 항목] 쌍을 줍니다.
  for (const [i, e] of list.entries()) {
    const at = `${path}[${i}]`;
    if (!isObject(e) || !ops.includes(e.op) || !isInt(e.value, 0, 999)) {
      errors.push(`${at}: 효과 종류(op)와 0~999 사이의 수치(value)가 필요합니다.`);
      return null;
    }
    if (e.times !== undefined && !isInt(e.times, 1, 9)) {
      errors.push(`${at}.times: 1~9 사이의 정수여야 합니다.`);
      return null;
    }
    // 검사를 통과한 칸만 새 객체에 옮겨 담습니다(모르는 칸이 섞여 들어오지 않게).
    /** @type {PatchEffect} */
    const effect = { op: e.op, value: e.value };
    if (e.times !== undefined && e.times > 1) effect.times = e.times;
    if (e.all === true) effect.all = true;
    if (e.pierce === true) effect.pierce = true;
    effects.push(effect);
  }
  return effects;
}

/**
 * 한 묶음(카드·무구 등)의 항목을 읽습니다. 잘못된 항목은 버리고 오류에 적습니다.
 * read는 항목 하나를 검사해 읽는 함수로, 묶음마다 다른 것을 넘깁니다(검사 뼈대는 함께 쓰고 세부만 바꿈).
 * @template T
 * @param {unknown} section @param {string} name @param {string[]} errors
 * @param {(entry: Record<string, any>, path: string) => T | null} read
 * @returns {Record<string, T>}
 */
function readSection(section, name, errors, read) {
  /** @type {Record<string, T>} */
  const out = {};
  // 묶음이 아예 없는 것은 오류가 아닙니다(고친 것이 없는 패치).
  if (section === undefined) return out;
  if (!isObject(section)) {
    errors.push(`${name}: 객체여야 합니다.`);
    return out;
  }
  for (const [id, entry] of Object.entries(section)) {
    const path = `${name}.${id}`;
    if (!ID.test(id) || !isObject(entry)) {
      errors.push(`${path}: 아이디와 값의 모양이 맞지 않습니다.`);
      continue;
    }
    const value = read(entry, path);
    if (value !== null) out[id] = value;
  }
  return out;
}

/**
 * 밸런스 패치를 검사합니다. 모양이 맞는 값만 남긴 패치와, 버린 값의 이유를 돌려줍니다.
 * 백오피스는 오류가 하나라도 있으면 가져오지 않고, 게임은 맞는 값만 씁니다.
 * @param {unknown} input
 * @returns {{ value: Balance, errors: string[] }}
 */
export function parseBalance(input) {
  const errors = [];
  const value = emptyBalance();
  // 종류와 버전이 맞지 않으면 아무것도 읽지 않습니다.
  if (!isObject(input) || input.kind !== BALANCE_KIND || input.version !== 1) {
    return { value, errors: [`kind가 "${BALANCE_KIND}"이고 version이 1인 ZERO 밸런스 파일이 아닙니다.`] };
  }
  // 고친 시각은 날짜로 읽을 수 있을 때만 남깁니다(Date.parse가 NaN이면 날짜가 아님).
  if (typeof input.updatedAt === "string" && !Number.isNaN(Date.parse(input.updatedAt))) {
    value.updatedAt = input.updatedAt;
  }

  // 카드: 비용 0~9, 희귀도, 효과, 출시 여부
  value.cards = readSection(input.cards, "cards", errors, (e, path) => {
    /** @type {CardPatch} */
    const patch = {};
    if (e.cost !== undefined) {
      // `return (A, B)`: 쉼표 연산자로 A(오류 적기)를 실행한 뒤 B(null)를 돌려줍니다. 두 줄을 한 줄로 줄인 표현입니다.
      if (!isInt(e.cost, 0, 9)) return (errors.push(`${path}.cost: 0~9 사이의 정수여야 합니다.`), null);
      patch.cost = e.cost;
    }
    if (e.rarity !== undefined) {
      if (!RARITIES.includes(e.rarity))
        return (errors.push(`${path}.rarity: common·rare·legend 가운데 하나여야 합니다.`), null);
      patch.rarity = e.rarity;
    }
    if (e.effects !== undefined) {
      const effects = readEffects(e.effects, CARD_OPS, `${path}.effects`, errors);
      if (!effects) return null;
      patch.effects = effects;
    }
    if (e.released !== undefined) {
      if (typeof e.released !== "boolean") return (errors.push(`${path}.released: true·false여야 합니다.`), null);
      patch.released = e.released;
    }
    return patch;
  });

  // 무구: 비용, 쉬는 턴 1~99, 효과, 출시 여부
  value.armaments = readSection(input.armaments, "armaments", errors, (e, path) => {
    /** @type {ArmamentPatch} */
    const patch = {};
    if (e.cost !== undefined) {
      if (!isInt(e.cost, 0, 9)) return (errors.push(`${path}.cost: 0~9 사이의 정수여야 합니다.`), null);
      patch.cost = e.cost;
    }
    if (e.cooldown !== undefined) {
      if (!isInt(e.cooldown, 1, 99)) return (errors.push(`${path}.cooldown: 1~99 사이의 정수여야 합니다.`), null);
      patch.cooldown = e.cooldown;
    }
    if (e.effects !== undefined) {
      const effects = readEffects(e.effects, ARM_OPS, `${path}.effects`, errors);
      if (!effects) return null;
      patch.effects = effects;
    }
    if (e.released !== undefined) {
      if (typeof e.released !== "boolean") return (errors.push(`${path}.released: true·false여야 합니다.`), null);
      patch.released = e.released;
    }
    return patch;
  });

  // 괴물: 체력 [최소, 최대]
  value.enemies = readSection(input.enemies, "enemies", errors, (e, path) => {
    if (e.hp === undefined) return {};
    const [min, max] = Array.isArray(e.hp) ? e.hp : [];
    if (!isInt(min, 1, 9999) || !isInt(max, 1, 9999) || min > max) {
      return (errors.push(`${path}.hp: [최소, 최대] 체력(1~9999, 최소는 최대 이하)이어야 합니다.`), null);
    }
    return { hp: /** @type {[number, number]} */ ([min, max]) };
  });

  // 전장: 효과 수치와 판에 나올지
  value.battlefields = readSection(input.battlefields, "battlefields", errors, (e, path) => {
    /** @type {BattlefieldPatch} */
    const patch = {};
    if (e.value !== undefined) {
      if (!isInt(e.value, 0, 99)) return (errors.push(`${path}.value: 0~99 사이의 정수여야 합니다.`), null);
      patch.value = e.value;
    }
    if (e.enabled !== undefined) {
      if (typeof e.enabled !== "boolean") return (errors.push(`${path}.enabled: true·false여야 합니다.`), null);
      patch.enabled = e.enabled;
    }
    return patch;
  });

  // 장마다의 보스 후보
  if (input.bosses !== undefined) {
    if (!isObject(input.bosses)) errors.push("bosses: 객체여야 합니다.");
    else
      for (const [act, ids] of Object.entries(input.bosses)) {
        if (!["1", "2", "3"].includes(act) || !Array.isArray(ids) || !ids.length || !ids.every((id) => ID.test(id))) {
          errors.push(`bosses.${act}: 장(1~3)마다 보스 아이디 하나 이상의 목록이어야 합니다.`);
          continue;
        }
        // new Set으로 겹친 아이디를 없앤 뒤 다시 배열로
        value.bosses[/** @type {"1" | "2" | "3"} */ (act)] = [...new Set(/** @type {string[]} */ (ids))];
      }
  }

  // 날짜마다 고정한 오늘의 신화 시드
  if (input.daily !== undefined) {
    if (!isObject(input.daily)) errors.push("daily: 객체여야 합니다.");
    else
      for (const [day, entry] of Object.entries(input.daily)) {
        if (!DATE.test(day) || !isObject(entry) || !isInt(entry.seed, 0, 2 ** 31 - 1)) {
          errors.push(`daily.${day}: 날짜(YYYY-MM-DD)마다 0~2147483647 사이의 시드가 필요합니다.`);
          continue;
        }
        value.daily[day] = { seed: entry.seed };
      }
  }

  value.skirmish = readSkirmish(input.skirmish, errors);

  return { value, errors };
}

/** 피규어 게임의 항목마다 고칠 수 있는 칸과 범위 */
const SKIRMISH_FIELDS = /** @type {Record<string, Record<string, [number, number]>>} */ ({
  god: { hp: [1, 30], atk: [0, 9], def: [0, 9], move: [1, 6] },
  hero: { hp: [1, 30], atk: [0, 9], def: [0, 9], move: [1, 6] },
  monster: { hp: [1, 30], atk: [0, 9], def: [0, 9], move: [1, 6] },
  other: { hp: [1, 30], atk: [0, 9], def: [0, 9], move: [1, 6] },
  ryushin: { hp: [1, 60], atk: [0, 9], def: [0, 9], move: [1, 6] },
  phoenix: { hp: [1, 60], atk: [0, 9], def: [0, 9], move: [1, 6] },
  faith: { rally: [0, 6], power: [0, 6] },
  army: { points: [10, 60] },
});

/**
 * 피규어 게임 묶음을 읽습니다(항목과 칸이 정해져 있음).
 * @param {unknown} section @param {string[]} errors @returns {Record<string, SkirmishPatch>}
 */
function readSkirmish(section, errors) {
  return readSection(section, "skirmish", errors, (e, path) => {
    const id = path.slice("skirmish.".length);
    const fields = SKIRMISH_FIELDS[id];
    if (!fields) return (errors.push(`${path}: 피규어 게임에 없는 항목입니다.`), null);
    /** @type {Record<string, number>} */
    const patch = {};
    for (const [key, value] of Object.entries(e)) {
      const range = fields[key];
      if (!range || !isInt(value, range[0], range[1]))
        return (
          errors.push(`${path}.${key}: ${range ? `${range[0]}~${range[1]} 사이의 정수` : "없는 칸"}입니다.`),
          null
        );
      patch[key] = value;
    }
    return /** @type {SkirmishPatch} */ (patch);
  });
}

/**
 * 아래 패치 위에 위 패치를 덮습니다. 항목마다 필드 단위로 덮습니다.
 * (예: 파일이 제우스의 비용만, 브라우저가 제우스의 효과만 고쳤다면 둘 다 살아남습니다)
 * @param {Balance} below @param {Balance} above @returns {Balance}
 */
export function mergeBalance(below, above) {
  // 묶음 하나를 합칩니다: 같은 id의 항목은 칸 단위로 펼쳐 덮습니다.
  /** @template T @param {Record<string, T>} a @param {Record<string, T>} b */
  const each = (a, b) => {
    const out = { ...a };
    for (const [id, patch] of Object.entries(b)) out[id] = { ...out[id], ...patch };
    return out;
  };
  return {
    ...emptyBalance(),
    updatedAt: above.updatedAt ?? below.updatedAt,
    cards: each(below.cards, above.cards),
    armaments: each(below.armaments, above.armaments),
    enemies: each(below.enemies, above.enemies),
    battlefields: each(below.battlefields, above.battlefields),
    bosses: { ...below.bosses, ...above.bosses },
    daily: { ...below.daily, ...above.daily },
    skirmish: each(below.skirmish ?? {}, above.skirmish ?? {}),
  };
}

/** 저장소 파일의 패치 */
export const FILE_BALANCE = parseBalance(baseFile).value;

// 브라우저에 저장된 백오피스 패치. 없거나 망가졌으면 빈 패치
/** @returns {Balance} */
export function readStoredBalance() {
  // 옛 패치의 skirmish.yushin 칸은 없는 칸으로 버려지므로 새 이름(ryushin)으로 옮겨 읽습니다.
  const saved = renameLegacyIds(storage.read(STORAGE_KEYS.balance, null));
  return saved === null ? emptyBalance() : parseBalance(saved).value;
}

/**
 * 게임이 쓰는 패치: 저장소 파일 위에 브라우저 패치를 덮은 것. 모듈을 처음 읽을 때 한 번 정합니다
 * (백오피스에서 고친 값은 게임을 새로 열 때 반영).
 */
export const BALANCE = mergeBalance(FILE_BALANCE, readStoredBalance());
