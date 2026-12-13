// 피규어 게임(스커미시)의 규칙 엔진. 카드 게임의 전투 엔진(features/run의 combat.js)·듀얼 엔진과 같은 방식의 순수 함수들입니다:
// 상태를 받아 복사하고, 복사본을 고쳐 새 상태를 돌려줍니다. 화면은 그 상태를 그리기만 합니다.
//
// 한 판의 흐름(docs/skirmish-rules.md):
// - 육각 판 위에 두 군단이 섭니다. 차례가 오면 명령 3개(지혜의 인물이 있으면 4개)로 유닛을 움직입니다.
//   명령 하나 = 유닛 하나를 깨우기. 깨운 유닛은 이동 한 번과 행동 한 번(공격·회복)을 할 수 있습니다.
// - 공격은 주사위입니다. 공격 수치만큼 굴려 4 이상이 명중(6은 막을 수 없는 치명타), 막는 쪽은 방어 수치만큼 굴려 5 이상마다 명중 하나를 막습니다.
// - 원정(혼자): 괴물 군단은 내 차례가 끝나면 스스로 움직입니다. 우두머리를 쓰러뜨리면 이기고, 내 지휘관이 쓰러지거나 라운드가 다하면 집니다.
// - 2인 대전(한 기기): 상대 지휘관을 쓰러뜨리거나 신전 셋을 먼저 차지하면 이깁니다. 차례가 바뀔 때 넘기기 화면을 거칩니다.
import { ENCOUNTERS, hasEnemy } from "#entities/enemy/index.js";
import { createRng, elementRate, rateNote, rollWith, withJosa } from "#shared/lib/index.js";

import { cellsOf, getBoard, hasBoard, sizeOf, startCells, terrainAt } from "./boards.js";
import {
  buildPile,
  canWakeAny,
  cardFor,
  cardName,
  drawCards,
  playCard,
  returnCard,
  TACTIC,
  usesCards,
} from "./cards.js";
import { isHostile, swingOf } from "./swing.js";
import { cellName, distance, keyOf, lineBetween, neighbors, sameCell } from "./hex.js";
import { armsOf, enemyUnit, figureUnit, isNemesisOf, isRecruit, PHOENIX_LORD, phoenixUnit, RYUSHIN } from "./units.js";
import { BALANCE } from "#shared/lib/balance/index.js";
import { SKIRMISH_DEFAULTS } from "#shared/config/index.js";

/**
 * @typedef {import("./hex.js").Cell} Cell
 * @typedef {import("./units.js").Unit} Unit
 * @typedef {{ slug: string, leader?: boolean, gear?: import("./units.js").Gear }} Recruit 군단에 넣을 인물 하나
 * @typedef {{ text: string, side: 0 | 1 | null }} LogEntry
 * @typedef {"hunt" | "hold" | "recover" | "duel"} Scenario 시나리오: 괴물 사냥·서가 지키기·기록 회수(원정), 신위 대결(2인 대전)
 * @typedef {{
 *   version: 1, seed: number, rng: number, mode: "expedition" | "versus", boardId: string,
 *   round: number, maxRounds: number, active: 0 | 1, phase: "handoff" | "play" | "over", winner: 0 | 1 | null,
 *   commands: number, units: Unit[], shrines: Record<string, 0 | 1>, serial: number, log: LogEntry[],
 *   faith?: [number, number], cards?: [import("./cards.js").Pile | null, import("./cards.js").Pile | null] | null,
 *   waiting?: number, acting?: string | null, bot?: boolean, scenario?: Scenario,
 *   undo?: { uid: string, pos: Cell, acting: string | null, text: string, card?: string | null },
 * }} SkirmishState
 * - cards: 명령 카드 덱(선택 규칙, cards.js). 편마다 더미, 괴물 편은 null
 * - undo: 바로 앞의 이동을 되돌릴 때 쓸 이전 자리(이동한 뒤 다른 일이 없을 때만 씀)
 * - commands: 이번 차례에 남은 명령 / shrines: 신전 칸(열쇠 "열,줄")을 차지한 쪽 / serial: 새 유닛에 붙일 번호
 */

/** 차례마다 받는 명령 수, 라운드 제한, 이기는 데 필요한 신전 수, 판 위 괴물의 상한 */
export const COMMANDS = 3;
export const MAX_ROUNDS = 8;
export const SHRINES_TO_WIN = 3;
const MINION_CAP = 6;
/** 원정의 시나리오(2인 대전은 늘 신위 대결) */
export const SCENARIOS = /** @type {{ id: Scenario, name: string, goal: string }[]} */ ([
  { id: "hunt", name: "괴물 사냥", goal: "우두머리 괴물을 쓰러뜨리면 승리" },
  {
    id: "hold",
    name: "서가 지키기",
    goal: "처음 맡은 신전 셋을 8라운드 끝까지 모두 지키면 승리(라운드마다 괴물이 나옴)",
  },
  { id: "recover", name: "기록 회수", goal: "괴물이 쥔 신전 가운데 넷을 되찾으면 승리" },
]);
/** 그 판의 시나리오(예전 저장에는 없으므로 놀이 방식으로 정함) @param {SkirmishState} state @returns {Scenario} */
export const scenarioOf = (state) => state.scenario ?? (state.mode === "versus" ? "duel" : "hunt");
/** 신앙: 모을 수 있는 한도와, 독려·권능에 드는 값 */
export const FAITH_CAP = 6;
// 백오피스의 밸런스 패치(skirmish.faith)가 있으면 그 값을 씁니다.
export const RALLY_COST = BALANCE.skirmish?.faith?.rally ?? SKIRMISH_DEFAULTS.faith.rally;
export const POWER_COST = BALANCE.skirmish?.faith?.power ?? SKIRMISH_DEFAULTS.faith.power;

export const clone = (/** @type {SkirmishState} */ state) => structuredClone(state);
const other = (/** @type {0 | 1} */ side) => /** @type {0 | 1} */ (side === 0 ? 1 : 0);

/** @param {SkirmishState} state @param {string} text @param {0 | 1 | null} [side] */
export const log = (state, text, side = null) => {
  // 기록은 최근 40줄만 둡니다(저장하는 값이 끝없이 커지지 않게).
  state.log = [...state.log, { text, side }].slice(-40);
};

/** 살아 있는 유닛 @param {SkirmishState} state @param {0 | 1} [side] 주면 그쪽만 */
export const living = (state, side) => state.units.filter((u) => u.hp > 0 && (side === undefined || u.side === side));

/** 그 칸에 서 있는 유닛(없으면 undefined) @param {SkirmishState} state @param {Cell} cell */
export const unitAt = (state, cell) => state.units.find((u) => u.hp > 0 && sameCell(u.pos, cell));

/** uid로 살아 있는 유닛 찾기 @param {SkirmishState} state @param {string} uid */
export const unitOf = (state, uid) => state.units.find((u) => u.uid === uid && u.hp > 0);

/** 그쪽이 차지한 신전 수 @param {SkirmishState} state @param {0 | 1} side */
export const shrinesOf = (state, side) => Object.values(state.shrines).filter((owner) => owner === side).length;

/** 그쪽이 모은 신앙(예전에 저장한 판에는 없으므로 0으로 봄) @param {SkirmishState} state @param {0 | 1} side */
export const faithOf = (state, side) => state.faith?.[side] ?? 0;

/** 신앙을 더하거나 뺍니다(0~한도). @param {SkirmishState} state @param {0 | 1} side @param {number} delta */
export function addFaith(state, side, delta) {
  const faith = /** @type {[number, number]} */ ([faithOf(state, 0), faithOf(state, 1)]);
  faith[side] = Math.max(0, Math.min(FAITH_CAP, faith[side] + delta));
  state.faith = faith;
}

/** 교전 중인지: 바로 옆 칸에 적이 있으면 발이 묶입니다. @param {SkirmishState} state @param {Unit} unit */
export const isEngaged = (state, unit) =>
  living(state, other(unit.side)).some((foe) => distance(foe.pos, unit.pos) === 1);

/** 이번에 걸을 수 있는 걸음: 교전 중이면 1 줄어듭니다(비행은 그대로, 적어도 1). @param {SkirmishState} state @param {Unit} unit */
export const stepsOf = (state, unit) => {
  // 판 전체의 이동 보정(낮은 중력·트인 길)
  const move = unit.move + (getBoard(state.boardId).mods?.move ?? 0);
  return !unit.flying && isEngaged(state, unit) ? Math.max(1, move - 1) : move;
};

/** 이번 차례에 받는 명령 수: 지혜(智)의 인물이 살아 있으면 하나 더 @param {SkirmishState} state @param {0 | 1} side */
const commandsFor = (state, side) => COMMANDS + (living(state, side).some((u) => u.aspect === "wisdom") ? 1 : 0);

/**
 * 원정의 괴물 군단: 그 판의 장(act)에서 우두머리 하나와 괴물 셋을 시드로 고릅니다.
 * @param {import("./boards.js").BoardDef} board @param {ReturnType<typeof createRng>} rng @returns {string[]} 괴물 id(우두머리가 맨 앞)
 */
function enemyArmy(board, rng) {
  const act = ENCOUNTERS[board.act];
  const boss = rng.shuffle(act.boss.map((group) => group[0]))[0];
  // flat(): 무리(배열의 배열)를 한 겹으로 폅니다. Set으로 겹치는 괴물을 뺍니다.
  const pool = [...new Set([...act.easy, ...act.normal].flat())];
  return [boss, ...rng.shuffle(pool).slice(0, 3)];
}

/**
 * 판을 시작합니다. 원정이면 armies[0]만 쓰고 괴물 군단을 자동으로 세웁니다.
 * @param {{ seed: number, mode: "expedition" | "versus", boardId: string, armies: Recruit[][], bot?: boolean, scenario?: Scenario, cards?: boolean }} options
 * - cards: 명령 카드 덱을 씁니다(유닛을 깨울 때 그 유닛의 카드나 전술을 냄)
 * - scenario: 원정의 시나리오(기본 괴물 사냥)
 * - bot: 2인 대전에서 플레이어 2 자리에 봇을 앉힙니다(넘기기 화면 없이 바로 시작)
 * @returns {SkirmishState}
 */
export function createSkirmish({ seed, mode, boardId, armies, bot = false, scenario = "hunt", cards = false }) {
  const board = getBoard(boardId);
  const rng = createRng(seed);
  /** @type {Unit[]} */
  const units = [];
  let serial = 0;
  /** 군단을 시작 구역에 세웁니다(지휘관이 가운데 줄). */
  const deploy = (/** @type {Unit[]} */ army, /** @type {0 | 1} */ side) => {
    const cells = startCells(board, side);
    // 지휘관을 맨 앞으로 보내 가운데 칸을 받게 합니다.
    army
      .toSorted((a, b) => Number(b.leader) - Number(a.leader))
      .forEach((unit, i) => {
        unit.pos = cells[i % cells.length];
        units.push(unit);
      });
  };
  const figures = (/** @type {Recruit[]} */ list, /** @type {0 | 1} */ side) =>
    list.flatMap((recruit) => {
      const unit = figureUnit(recruit.slug, {
        uid: `u${(serial += 1)}`,
        side,
        leader: Boolean(recruit.leader),
        gear: recruit.gear,
      });
      // 유신은 전용 소환수 불사조의 군주와 함께 섭니다.
      return recruit.slug === RYUSHIN ? [unit, phoenixUnit({ uid: `u${(serial += 1)}`, side })] : [unit];
    });

  deploy(figures(armies[0], 0), 0);
  if (mode === "versus") deploy(figures(armies[1], 1), 1);
  else
    deploy(
      enemyArmy(board, rng).map((id) => enemyUnit(id, { uid: `u${(serial += 1)}` })),
      1,
    );

  /** @type {SkirmishState} */
  const state = {
    version: 1,
    seed,
    rng: rng.state,
    mode,
    boardId,
    round: 1,
    maxRounds: MAX_ROUNDS,
    active: 0,
    // 2인 대전은 누가 화면을 보고 있는지 모르므로 넘기기 화면부터 시작합니다.
    phase: mode === "versus" && !bot ? "handoff" : "play",
    winner: null,
    commands: 0,
    units,
    shrines: {},
    serial,
    log: [],
    faith: mode === "versus" ? [1, 1] : [1, 0],
    acting: null,
    bot: mode === "versus" && bot,
    scenario: mode === "versus" ? "duel" : scenario,
  };
  // 서가 지키기: 내 시작 구역에서 가까운 신전 셋을 처음부터 맡깁니다.
  if (state.scenario === "hold")
    for (const cell of cellsOf(board, "shrine")
      .toSorted(
        (a, b) =>
          a.c - b.c || Math.abs(a.r - (sizeOf(board).rows - 1) / 2) - Math.abs(b.r - (sizeOf(board).rows - 1) / 2),
      )
      .slice(0, 3))
      state.shrines[keyOf(cell)] = 0;
  // 기록 회수: 괴물이 모든 신전(기록 조각)을 지키고 있습니다.
  if (state.scenario === "recover") for (const cell of cellsOf(board, "shrine")) state.shrines[keyOf(cell)] = 1;
  // 명령 카드 덱: 편마다 유닛 카드와 전술로 덱을 만들고 첫 손을 채웁니다(원정의 괴물은 카드를 쓰지 않음).
  if (cards) {
    state.cards = [buildPile(state, living(state, 0)), mode === "versus" ? buildPile(state, living(state, 1)) : null];
    drawCards(state, 0);
    if (mode === "versus") drawCards(state, 1);
  }
  state.commands = commandsFor(state, 0);
  // 2인 대전은 유닛 하나씩 번갈아 움직입니다. 기다리는 쪽이 이번 라운드에 쓸 명령을 따로 적어 둡니다.
  if (mode === "versus") state.waiting = commandsFor(state, 1);
  log(state, `${board.name}에서 ${mode === "versus" ? "신위 대결" : "괴물 사냥"}을 시작합니다.`);
  return state;
}

/** 넘기기 화면에서 판을 펼칩니다(2인 대전). @param {SkirmishState} prev */
export function revealSkirmish(prev) {
  if (prev.phase !== "handoff") return prev;
  const state = clone(prev);
  state.phase = "play";
  return state;
}

/** 그 칸에 들어가는 데 드는 이동(들어갈 수 없으면 Infinity) @param {SkirmishState} state @param {Unit} unit @param {Cell} cell */
function stepCost(state, unit, cell) {
  const terrain = terrainAt(getBoard(state.boardId), cell);
  if (!terrain || terrain === "wall") return Infinity;
  // 빈 공간은 날 수 있어야 지납니다.
  if (terrain === "void" && !unit.flying) return Infinity;
  // 적이 선 칸은 지나갈 수 없습니다. 아군이 선 칸은 지나갈 수는 있습니다(멈출 수는 없음: reachable이 걸러 냄).
  const standing = unitAt(state, cell);
  if (standing && standing.side !== unit.side) return Infinity;
  return (terrain === "water" || terrain === "swamp") && !unit.flying ? 2 : 1;
}

/**
 * 유닛이 이번에 갈 수 있는 칸과 거기까지 드는 이동. 가까운 칸부터 넓혀 가며 가장 싼 길을 찾습니다(다익스트라).
 * @param {SkirmishState} state @param {Unit} unit @returns {Map<string, { cell: Cell, cost: number }>} 열쇠는 "열,줄"
 */
export function reachable(state, unit) {
  /** @type {Map<string, { cell: Cell, cost: number }>} */
  const found = new Map();
  /** 아직 살펴볼 칸. 칸 수가 적어(백여 칸) 정렬해서 가장 싼 것부터 꺼내도 충분히 빠릅니다. */
  let frontier = [{ cell: unit.pos, cost: 0 }];
  /** @type {Map<string, number>} */
  const best = new Map([[keyOf(unit.pos), 0]]);
  const steps = stepsOf(state, unit);
  const board = getBoard(state.boardId);
  while (frontier.length) {
    frontier = frontier.toSorted((a, b) => a.cost - b.cost);
    const current = /** @type {{ cell: Cell, cost: number }} */ (frontier.shift());
    for (const next of neighbors(current.cell)) {
      const cost = current.cost + stepCost(state, unit, next);
      const key = keyOf(next);
      if (cost > steps || cost >= (best.get(key) ?? Infinity)) continue;
      best.set(key, cost);
      // 아군이 서 있는 칸은 지나가기만 하고, 멈출 수 있는 칸 목록에는 넣지 않습니다.
      if (unitAt(state, next)) found.delete(key);
      else found.set(key, { cell: next, cost });
      // 얽힘(얼음·유사·덩굴)에 들어가면 그 차례 이동이 끝나므로 거기서 더 나아가지 않습니다(비행은 그대로).
      if (terrainAt(board, next) === "snare" && !unit.flying) continue;
      frontier.push({ cell: next, cost });
    }
  }
  return found;
}

/** 유닛의 실제 사거리: 원거리 유닛이 높은 곳에 서 있으면 +1 @param {SkirmishState} state @param {Unit} unit */
function rangeOf(state, unit) {
  const board = getBoard(state.boardId);
  if (unit.range <= 1) return unit.range;
  // 원거리 유닛만: 높은 곳 +1, 판 전체의 보정(별빛 +1, 모래바람·어둠·깊은 물 −1). 줄어도 2는 남깁니다.
  const high = terrainAt(board, unit.pos) === "high" ? 1 : 0;
  return Math.max(2, unit.range + high + (board.mods?.range ?? 0));
}

/** 두 칸 사이의 시야가 트였는지: 사이의 칸에 벽이나 유닛이 없어야 합니다. @param {SkirmishState} state @param {Cell} a @param {Cell} b */
function clearSight(state, a, b) {
  const board = getBoard(state.boardId);
  // slice(1, -1): 양 끝(쏘는 칸과 맞는 칸)을 뺀 사이의 칸
  return lineBetween(a, b)
    .slice(1, -1)
    .every((cell) => terrainAt(board, cell) !== "wall" && !unitAt(state, cell));
}

/**
 * 유닛이 지금 자리에서 칠 수 있는 적. 이웃은 늘 칠 수 있고, 그보다 멀면 사거리 안이고 시야가 트여야 합니다.
 * @param {SkirmishState} state @param {Unit} unit @returns {Unit[]}
 */
export function targetsOf(state, unit) {
  const reach = rangeOf(state, unit);
  // 교전 중이면(옆에 적이 있으면) 멀리 쏘지 못하고 붙은 적만 칠 수 있습니다.
  const engaged = isEngaged(state, unit);
  return living(state, other(unit.side)).filter((foe) => {
    const d = distance(unit.pos, foe.pos);
    return d === 1 || (!engaged && d <= reach && clearSight(state, unit.pos, foe.pos));
  });
}

/** 회복(生)할 수 있는 아군: 자신과 이웃 가운데 다친 유닛 @param {SkirmishState} state @param {Unit} unit @returns {Unit[]} */
export function healTargetsOf(state, unit) {
  if (unit.aspect !== "life") return [];
  return living(state, unit.side).filter((ally) => ally.hp < ally.maxHp && distance(unit.pos, ally.pos) <= 1);
}

/**
 * 그 유닛을 지금 움직일 수 있는지와, 안 된다면 그 이유
 * @param {SkirmishState} state @param {string} uid
 */
export function canCommand(state, uid) {
  if (state.phase !== "play") return { ok: false, reason: "지금은 움직일 수 없습니다." };
  const unit = unitOf(state, uid);
  if (!unit || unit.side !== state.active) return { ok: false, reason: "내 유닛이 아닙니다." };
  if (unit.moved && unit.acted)
    return { ok: false, reason: `${withJosa(unit.name, "은/는")} 이번 차례에 할 일을 마쳤습니다.` };
  // 아직 깨우지 않은 유닛을 움직이려면 명령이 남아 있어야 합니다.
  // 2인 대전: 한 번에 유닛 하나만 움직입니다. 이미 깨운 유닛이 있으면 다른 유닛은 다음 차례에.
  if (state.mode === "versus" && state.acting && state.acting !== uid)
    return { ok: false, reason: "한 번에 한 유닛만 움직입니다. 차례를 넘겨 주세요." };
  if (!unit.moved && !unit.acted && state.commands < 1)
    return { ok: false, reason: "명령을 다 썼습니다. 차례를 끝내 주세요." };
  // 명령 카드 덱: 깨우려면 그 유닛의 카드나 전술 카드가 손에 있어야 합니다.
  if (!unit.moved && !unit.acted && !cardFor(state, unit))
    return { ok: false, reason: `${unit.name}의 명령 카드나 전술 카드가 손에 없습니다.` };
  return { ok: true, reason: "" };
}

/**
 * 유닛을 처음 깨울 때 명령 하나를 씁니다(카드 덱이면 카드도 한 장 냄). 낸 카드를 돌려줍니다.
 * @param {SkirmishState} state @param {Unit} unit @returns {string | null}
 */
function spendCommand(state, unit) {
  let card = null;
  if (!unit.moved && !unit.acted) {
    state.commands -= 1;
    if (usesCards(state)) card = playCard(state, unit);
  }
  state.acting = unit.uid;
  return card;
}

/** 기록에 덧붙일 "(○○ 카드)" @param {SkirmishState} state @param {string | null} card */
const cardNote = (state, card) => (card ? ` (${card === TACTIC ? "전술" : cardName(state, card)} 카드)` : "");

/**
 * 유닛을 옮깁니다. 갈 수 없는 칸이거나 이미 움직였으면 상태를 그대로 돌려줍니다.
 * @param {SkirmishState} prev @param {string} uid @param {Cell} cell
 */
export function moveUnit(prev, uid, cell) {
  if (!canCommand(prev, uid).ok) return prev;
  const before = /** @type {Unit} */ (unitOf(prev, uid));
  // 공격한 뒤에는 움직일 수 없습니다(치고 빠지기 없음).
  if (before.moved || before.acted || !reachable(prev, before).has(keyOf(cell))) return prev;
  const state = clone(prev);
  const unit = /** @type {Unit} */ (unitOf(state, uid));
  const acting = state.acting ?? null;
  const card = spendCommand(state, unit);
  // 걸은 거리(직선)를 적어 둡니다. 두 칸 넘게 달려와 치면 돌격이 됩니다.
  unit.ran = distance(unit.pos, cell);
  const from = unit.pos;
  unit.pos = cell;
  unit.moved = true;
  const text = `${unit.name}: ${cellName(cell)}${terrainNote(state, cell)}로 이동${cardNote(state, card)}`;
  log(state, text, unit.side);
  // 되돌리기: 이동에는 주사위가 없으므로, 이동한 뒤 다른 일이 없으면 이전 자리로 돌아갈 수 있습니다(낸 카드도 돌려받음).
  state.undo = { uid, pos: from, acting, text, card };
  return state;
}

/**
 * 바로 앞의 이동을 되돌릴 수 있는지. 그 뒤로 기록이 한 줄도 늘지 않았을 때만 됩니다
 * (공격·회복·독려·권능·차례 넘기기는 모두 기록을 남기므로, 그 뒤에는 되돌릴 수 없음).
 * @param {SkirmishState} state
 */
export function canUndoMove(state) {
  const undo = state.undo;
  if (!undo || state.phase !== "play" || state.log.at(-1)?.text !== undo.text) return false;
  const unit = unitOf(state, undo.uid);
  return Boolean(unit && unit.side === state.active && unit.moved && !unit.acted);
}

/** 바로 앞의 이동을 되돌립니다(쓴 명령도 돌려받음). 되돌릴 수 없으면 상태를 그대로 돌려줍니다. @param {SkirmishState} prev */
export function undoMove(prev) {
  if (!canUndoMove(prev)) return prev;
  const state = clone(prev);
  const undo = /** @type {NonNullable<SkirmishState["undo"]>} */ (state.undo);
  const unit = /** @type {Unit} */ (unitOf(state, undo.uid));
  unit.pos = undo.pos;
  unit.ran = 0;
  unit.moved = false;
  state.commands += 1;
  if (undo.card) returnCard(state, unit.side, undo.card);
  state.acting = undo.acting;
  state.log = state.log.slice(0, -1);
  delete state.undo;
  return state;
}

/** 기록에 덧붙일 지형 이름(평지는 적지 않음) @param {SkirmishState} state @param {Cell} cell */
function terrainNote(state, cell) {
  const terrain = terrainAt(getBoard(state.boardId), cell);
  return terrain === "forest" ? "(숲)" : terrain === "high" ? "(높은 곳)" : terrain === "lava" ? "(용암)" : "";
}

/** 주사위 n개를 굴립니다(상태 안의 난수로). @param {SkirmishState} state @param {number} n @returns {number[]} */
const rollDice = (state, n) => rollWith(state, (rng) => Array.from({ length: Math.max(0, n) }, () => rng.int(1, 6)));

/**
 * 공격 한 번에 굴릴 주사위 수와 붙는 효과(굴리기 전). 실제 공격과 공격 미리보기가 함께 씁니다(상태를 고치지 않음).
 * @param {SkirmishState} state @param {Unit} attacker @param {Unit} target
 */
function attackDiceOf(state, attacker, target) {
  const board = getBoard(state.boardId);
  const ranged = distance(attacker.pos, target.pos) > 1;
  // 공격 주사위: 기본 + 천(天)의 아군이 이웃에 있으면 +1 + 천적이면 +2 − 약화
  const aura = living(state, attacker.side).some(
    (ally) => ally !== attacker && ally.aspect === "sky" && distance(ally.pos, attacker.pos) === 1,
  );
  const nemesis = isNemesisOf(attacker, target);
  // 협공: 다른 아군도 그 적에게 붙어 있으면 / 돌격: 이번 차례에 두 칸 넘게 달려와 붙어서 치면 / 돌파: 권능으로 받은 축복
  const flank =
    !ranged && living(state, attacker.side).some((ally) => ally !== attacker && distance(ally.pos, target.pos) === 1);
  const charge = !ranged && (attacker.ran ?? 0) >= 2;
  const smite = Boolean(attacker.blessed);
  const attackDice =
    attacker.atk +
    (aura ? 1 : 0) +
    (nemesis ? 2 : 0) +
    (flank ? 1 : 0) +
    (charge ? 1 : 0) +
    (smite ? 2 : 0) -
    (attacker.statuses.weak > 0 ? 1 : 0);
  // 상성: 속성이 유리하면 공격 주사위를 배율만큼 늘리고(올림), 불리하면 줄입니다(적어도 1개).
  const rate = elementRate(attacker.element, target.element);
  const rolled = rate === 1 ? attackDice : Math.max(1, Math.ceil(attackDice * rate));
  // 방어 주사위: 기본 + 숲에서 원거리 공격을 받으면 +1 − 취약 − 관통
  const cover = ranged && terrainAt(board, target.pos) === "forest";
  const defenseDice = Math.max(
    0,
    target.def + (cover ? 1 : 0) + (target.warded ? 1 : 0) - (target.statuses.vulnerable > 0 ? 1 : 0) - attacker.pierce,
  );
  return { rolled: Math.max(0, rolled), defenseDice, rate, notes: { nemesis, aura, flank, charge, smite, cover } };
}

/** n개 가운데 k개가 나올 확률(이항 분포) @param {number} n @param {number} k @param {number} p */
const binomial = (n, k, p) => {
  let ways = 1;
  for (let i = 0; i < k; i += 1) ways = (ways * (n - i)) / (i + 1);
  return ways * p ** k * (1 - p) ** (n - k);
};

/**
 * 공격 미리보기: 굴릴 주사위 수, 붙는 효과, 기대 피해와 쓰러뜨릴 확률. 주사위를 굴리지 않고 계산만 합니다.
 * 공격 주사위 하나는 6이 1/6(치명타, 막을 수 없음), 4·5가 2/6(명중), 방어 주사위 하나는 5·6이 2/6(막기)입니다.
 * @param {SkirmishState} state @param {Unit} attacker @param {Unit} target
 */
export function attackPreview(state, attacker, target) {
  const { rolled, defenseDice, rate, notes } = attackDiceOf(state, attacker, target);
  let expected = 0;
  let kill = 0;
  // 치명타 수(c)·명중 수(m)·막기 수(b)의 모든 경우를 더합니다. 주사위가 많아야 열 몇 개라 바로 끝납니다.
  for (let c = 0; c <= rolled; c += 1)
    for (let m = 0; m <= rolled - c; m += 1) {
      const pAttack = binomial(rolled, c, 1 / 6) * binomial(rolled - c, m, 2 / 5);
      for (let b = 0; b <= defenseDice; b += 1) {
        const p = pAttack * binomial(defenseDice, b, 1 / 3);
        const damage = c + Math.max(0, m - b);
        expected += p * damage;
        if (damage >= target.hp) kill += p;
      }
    }
  const tags = [
    notes.nemesis ? "천적" : "",
    notes.aura ? "하늘의 가호" : "",
    notes.flank ? "협공" : "",
    notes.charge ? "돌격" : "",
    notes.smite ? "돌파" : "",
    rateNote(rate),
    notes.cover ? "숲의 엄폐" : "",
    target.warded ? "방패의 벽" : "",
  ].filter(Boolean);
  return { attack: rolled, defense: defenseDice, expected, kill, tags };
}

/**
 * 공격을 판정하고 결과를 상태에 적용합니다(상태를 직접 고침: 복사는 부르는 쪽이 합니다).
 * 사람의 공격과 괴물의 공격이 같은 함수를 씁니다.
 * @param {SkirmishState} state @param {Unit} attacker @param {Unit} target
 */
function resolveAttack(state, attacker, target) {
  const { rolled, defenseDice, rate, notes: flags } = attackDiceOf(state, attacker, target);
  const { nemesis, aura, flank, charge, smite, cover } = flags;
  attacker.blessed = false;
  const attack = rollDice(state, rolled);
  const defense = rollDice(state, defenseDice);
  const crits = attack.filter((d) => d === 6).length;
  const hits = attack.filter((d) => d === 4 || d === 5).length;
  const blocks = defense.filter((d) => d >= 5).length;
  // 치명타는 막을 수 없고, 보통 명중만 막힙니다. 무구의 수호가 있으면 남은 피해를 그만큼 막습니다.
  const raw = crits + Math.max(0, hits - blocks);
  const guarded = Math.min(raw, target.guard ?? 0);
  if (guarded) target.guard = (target.guard ?? 0) - guarded;
  const damage = raw - guarded;
  target.hp = Math.max(0, target.hp - damage);
  // 사(死)의 공격이 들어가면 침식 1
  if (damage > 0 && attacker.aspect === "doom" && target.hp > 0) target.statuses.erosion += 1;
  // 적을 쓰러뜨리면 신앙을 하나 얻습니다.
  if (target.hp === 0) addFaith(state, attacker.side, 1);

  const notes = [
    nemesis ? "천적" : "",
    aura ? "하늘의 가호" : "",
    flank ? "협공" : "",
    charge ? "돌격" : "",
    smite ? "돌파" : "",
    rateNote(rate),
    cover ? "숲의 엄폐" : "",
    target.warded ? "방패의 벽" : "",
    guarded ? `수호로 ${guarded} 막음` : "",
  ].filter(Boolean);
  const result = damage > 0 ? `피해 ${damage}` : "막힘";
  log(
    state,
    `${attacker.name} → ${target.name}: 공격 [${attack.join(" ")}] 방어 [${defense.join(" ")}] — ${result}${
      target.hp === 0 ? `, ${withJosa(target.name, "이/가")} 쓰러짐` : ""
    }${notes.length ? ` (${notes.join(", ")})` : ""}`,
    attacker.side,
  );
}

/**
 * 공격합니다. 칠 수 없는 대상이거나 이미 행동했으면 상태를 그대로 돌려줍니다.
 * @param {SkirmishState} prev @param {string} uid @param {string} targetUid
 */
export function attackUnit(prev, uid, targetUid) {
  if (!canCommand(prev, uid).ok) return prev;
  const before = /** @type {Unit} */ (unitOf(prev, uid));
  if (before.acted || !targetsOf(prev, before).some((foe) => foe.uid === targetUid)) return prev;
  const state = clone(prev);
  const unit = /** @type {Unit} */ (unitOf(state, uid));
  spendCommand(state, unit);
  resolveAttack(state, unit, /** @type {Unit} */ (unitOf(state, targetUid)));
  // 공격하면 이번 차례의 이동도 끝납니다.
  unit.acted = true;
  unit.moved = true;
  checkOver(state);
  return state;
}

/**
 * 회복합니다(生의 인물만). 자신이나 이웃 아군의 체력을 2 되찾습니다.
 * @param {SkirmishState} prev @param {string} uid @param {string} targetUid
 */
export function healUnit(prev, uid, targetUid) {
  if (!canCommand(prev, uid).ok) return prev;
  const before = /** @type {Unit} */ (unitOf(prev, uid));
  if (before.acted || !healTargetsOf(prev, before).some((ally) => ally.uid === targetUid)) return prev;
  const state = clone(prev);
  const unit = /** @type {Unit} */ (unitOf(state, uid));
  const target = /** @type {Unit} */ (unitOf(state, targetUid));
  spendCommand(state, unit);
  target.hp = Math.min(target.maxHp, target.hp + 2);
  unit.acted = true;
  unit.moved = true;
  log(state, `${unit.name}: ${target.name}의 체력 2 회복`, unit.side);
  return state;
}

/**
 * 그 무구를 다시 휘두를 수 있는 라운드. 예전 저장은 무구 하나라 숫자 하나로 적혀 있습니다.
 * @param {Unit} unit @param {string} armId
 */
export const armReadyOf = (unit, armId) =>
  typeof unit.armReady === "number" ? unit.armReady : (unit.armReady?.[armId] ?? 0);

/**
 * 무구 휘두르기를 할 수 있는지와 그 효과·대상. 그 무구를 든 유닛이, 아직 행동하지 않았고, 신앙이 무구의 에너지 비용만큼 있고,
 * 그 무구의 쉬는 라운드가 끝났어야 합니다(무구마다 따로 셈). 적에게 쓰는 효과는 칠 수 있는 적이 있어야 하며, 대상은 지휘관을 먼저, 그다음 체력이 적은 적입니다.
 * @param {SkirmishState} state @param {string} uid @param {string} [armId] 휘두를 무구(빼면 든 무구의 첫째)
 */
export function canSwing(state, uid, armId) {
  const unit = unitOf(state, uid);
  const arms = unit && unit.source === "figure" ? armsOf(unit.gear) : [];
  const arm = armId ?? arms[0];
  const swing = arm && arms.includes(arm) && unit ? swingOf(arm, unit.ref) : null;
  /** @param {string} reason */
  const no = (reason) => ({ ok: false, reason, swing, targets: /** @type {Unit[]} */ ([]) });
  if (!unit || !swing) return no("휘두를 무구가 없습니다.");
  const command = canCommand(state, uid);
  if (!command.ok) return no(command.reason);
  if (unit.acted) return no(`${withJosa(unit.name, "은/는")} 이번 차례에 이미 행동했습니다.`);
  const ready = armReadyOf(unit, arm);
  if (ready > state.round) return no(`무구가 쉬는 중입니다(${ready}라운드부터).`);
  if (faithOf(state, unit.side) < swing.cost) return no(`신앙이 ${swing.cost} 있어야 합니다.`);
  const foes = targetsOf(state, unit).toSorted((a, b) => Number(b.leader) - Number(a.leader) || a.hp - b.hp);
  const targets = isHostile(swing.kind) ? (swing.all ? foes : foes.slice(0, 1)) : [];
  if (isHostile(swing.kind) && !targets.length) return no("무구가 닿는 적이 없습니다.");
  return { ok: true, reason: "", swing, targets };
}

/**
 * 무구를 휘두릅니다(행동 하나). 할 수 없으면 상태를 그대로 돌려줍니다.
 * @param {SkirmishState} prev @param {string} uid @param {string} [armId] 휘두를 무구(빼면 든 무구의 첫째)
 */
export function swingArmament(prev, uid, armId) {
  const check = canSwing(prev, uid, armId);
  if (!check.ok || !check.swing) return prev;
  const { swing } = check;
  const state = clone(prev);
  const unit = /** @type {Unit} */ (unitOf(state, uid));
  const card = spendCommand(state, unit);
  addFaith(state, unit.side, -swing.cost);
  // 쉬는 턴을 라운드로 셉니다: 쉬는 턴이 2면 두 라운드 뒤부터 다시 휘두릅니다.
  // 쉬는 라운드는 그 무구에만 걸립니다. 예전 저장의 숫자 하나는 든 무구 모두에 나눠 적어 이어 갑니다.
  const old = typeof unit.armReady === "number" ? unit.armReady : null;
  const readiness = old === null ? { .../** @type {Record<string, number>} */ (unit.armReady ?? {}) } : {};
  if (old !== null) for (const id of armsOf(unit.gear)) readiness[id] = old;
  readiness[/** @type {string} */ (armId ?? armsOf(unit.gear)[0])] = state.round + Math.max(1, swing.cooldown);
  unit.armReady = readiness;
  const targets = check.targets.map((t) => /** @type {Unit} */ (unitOf(state, t.uid)));
  /** @type {string[]} */
  const results = [];
  if (swing.kind === "strike")
    for (const target of targets) {
      // 막을 수 있는 명중: 대상이 방어 주사위를 굴려 5 이상마다 하나 막습니다(관통 무구는 방어 주사위 −1).
      const defense = rollDice(
        state,
        Math.max(
          0,
          target.def + (target.warded ? 1 : 0) - (target.statuses.vulnerable > 0 ? 1 : 0) - (swing.pierce ? 1 : 0),
        ),
      );
      const raw = Math.max(0, swing.amount - defense.filter((d) => d >= 5).length);
      const guarded = Math.min(raw, target.guard ?? 0);
      if (guarded) target.guard = (target.guard ?? 0) - guarded;
      const damage = raw - guarded;
      target.hp = Math.max(0, target.hp - damage);
      if (target.hp === 0) addFaith(state, unit.side, 1);
      results.push(
        `${target.name} 방어 [${defense.join(" ")}] — ${damage ? `피해 ${damage}` : "막힘"}${target.hp === 0 ? ", 쓰러짐" : ""}`,
      );
    }
  if (swing.kind === "weak" || swing.kind === "vulnerable" || swing.kind === "erosion")
    for (const target of targets) {
      target.statuses[swing.kind] += swing.amount;
      results.push(target.name);
    }
  if (swing.kind === "guard") unit.guard = (unit.guard ?? 0) + swing.amount;
  if (swing.kind === "mend")
    for (const ally of living(state, unit.side).filter((a) => distance(a.pos, unit.pos) <= 1))
      ally.hp = Math.min(ally.maxHp, ally.hp + swing.amount);
  if (swing.kind === "might") unit.blessed = true;
  if (swing.kind === "faith") addFaith(state, unit.side, swing.amount);
  // 명령: 카드 덱이면 카드를 뽑고, 아니면 이번 차례의 명령을 더 받습니다.
  if (swing.kind === "order") {
    if (usesCards(state)) drawCards(state, unit.side, swing.amount);
    else state.commands += swing.amount;
  }
  unit.acted = true;
  unit.moved = true;
  log(
    state,
    `${unit.name}: 무구 휘두르기 — ${swing.label}${results.length ? ` → ${results.join(", ")}` : ""}${cardNote(state, card)}`,
    unit.side,
  );
  checkOver(state);
  return state;
}

/** 차례가 시작될 때: 침식으로 체력을 잃고, 움직임 표시를 지우고, 명령을 받습니다. @param {SkirmishState} state @param {0 | 1} side */
function beginTurn(state, side) {
  for (const unit of living(state, side)) {
    unit.moved = false;
    unit.acted = false;
    unit.ran = 0;
    unit.warded = false;
    unit.guard = 0;
    if (unit.statuses.erosion > 0) {
      unit.hp = Math.max(0, unit.hp - 1);
      unit.statuses.erosion -= 1;
      log(state, `${unit.name}: 침식으로 체력 1 잃음${unit.hp === 0 ? ", 쓰러짐" : ""}`, side);
    }
  }
  state.active = side;
  state.commands = commandsFor(state, side);
  // 명령 카드 덱: 손을 5장까지 채웁니다.
  drawCards(state, side);
  // 차례마다 신앙 1, 차지한 신전마다 1을 더 얻습니다.
  addFaith(state, side, 1 + shrinesOf(state, side));
}

/** 차례가 끝날 때: 용암, 치유, 신전 차지, 약화·취약 줄이기 @param {SkirmishState} state @param {0 | 1} side */
function finishTurn(state, side) {
  const board = getBoard(state.boardId);
  for (const unit of living(state, side)) {
    const terrain = terrainAt(board, unit.pos);
    if (terrain === "lava") {
      unit.hp = Math.max(0, unit.hp - 2);
      log(state, `${unit.name}: 용암에서 체력 2 잃음${unit.hp === 0 ? ", 쓰러짐" : ""}`, side);
    }
    if (unit.hp > 0 && unit.mend && unit.hp < unit.maxHp) unit.hp += 1;
    // 샘: 체력 1 회복 / 늪: 침식 1(비행은 받지 않음)
    if (unit.hp > 0 && terrain === "spring" && unit.hp < unit.maxHp) unit.hp += 1;
    if (unit.hp > 0 && terrain === "swamp" && !unit.flying) unit.statuses.erosion += 1;
    if (unit.hp > 0 && terrain === "shrine" && state.shrines[keyOf(unit.pos)] !== side) {
      state.shrines[keyOf(unit.pos)] = side;
      log(state, `${unit.name}: ${cellName(unit.pos)}의 신전을 차지함`, side);
    }
    if (unit.statuses.weak > 0) unit.statuses.weak -= 1;
    if (unit.statuses.vulnerable > 0) unit.statuses.vulnerable -= 1;
  }
}

/** 유닛에서 가장 가까운 적(거리가 같으면 체력이 적은 쪽) @param {SkirmishState} state @param {Unit} unit */
function nearestFoe(state, unit) {
  return living(state, other(unit.side)).toSorted(
    (a, b) => distance(unit.pos, a.pos) - distance(unit.pos, b.pos) || a.hp - b.hp,
  )[0];
}

/**
 * 스스로 움직이는 유닛의 한 번: 칠 수 있으면 치고, 아니면 가장 가까운 적 쪽으로 다가간 뒤 칠 수 있으면 칩니다.
 * 원정의 괴물과, 자동 플레이 봇(lib/autoplay.js)이 함께 씁니다(상태를 직접 고침).
 * @param {SkirmishState} state @param {Unit} unit
 */
export function actAlone(state, unit) {
  const strike = () => {
    // 칠 수 있는 적 가운데 지휘관을 먼저, 그다음 체력이 적은 쪽을 고릅니다.
    const target = targetsOf(state, unit).toSorted((a, b) => Number(b.leader) - Number(a.leader) || a.hp - b.hp)[0];
    if (!target) return false;
    resolveAttack(state, unit, target);
    unit.acted = true;
    unit.moved = true;
    return true;
  };
  if (strike()) return;
  // 갈 곳: 가장 가까운 적. 서가 지키기·기록 회수에서는 내 것이 아닌 신전도 갈 곳이 됩니다.
  const foe = nearestFoe(state, unit);
  const goals = [
    ...(foe ? [foe.pos] : []),
    ...(["hold", "recover"].includes(scenarioOf(state))
      ? cellsOf(getBoard(state.boardId), "shrine").filter((cell) => state.shrines[keyOf(cell)] !== unit.side)
      : []),
  ];
  const goal = goals.toSorted((a, b) => distance(unit.pos, a) - distance(unit.pos, b))[0];
  if (!goal) return;
  // 갈 수 있는 칸 가운데 적과 가장 가까워지는 칸(같으면 덜 걷는 칸)으로 갑니다. 지금보다 가까워지지 않으면 서 있습니다.
  const options = [...reachable(state, unit).values()].toSorted(
    (a, b) => distance(a.cell, goal) - distance(b.cell, goal) || a.cost - b.cost,
  );
  const best = options[0];
  if (best && distance(best.cell, goal) < distance(unit.pos, goal)) {
    unit.ran = distance(unit.pos, best.cell);
    unit.pos = best.cell;
    unit.moved = true;
  }
  strike();
}

/**
 * 독려: 신앙을 써서 이번 차례의 명령을 하나 더 받습니다.
 * @param {SkirmishState} state
 */
export function canRally(state) {
  if (state.phase !== "play") return { ok: false, reason: "지금은 쓸 수 없습니다." };
  if (faithOf(state, state.active) < RALLY_COST) return { ok: false, reason: `신앙이 ${RALLY_COST} 있어야 합니다.` };
  return { ok: true, reason: "" };
}

/** @param {SkirmishState} prev */
export function rally(prev) {
  if (!canRally(prev).ok) return prev;
  const state = clone(prev);
  addFaith(state, state.active, -RALLY_COST);
  state.commands += 1;
  log(state, "독려: 명령을 하나 더 받음", state.active);
  return state;
}

/**
 * 명령 카드 한 장을 버리고 신앙 1을 얻습니다(카드 덱). 버릴 카드가 없거나 판이 진행 중이 아니면 그대로 돌려줍니다.
 * @param {SkirmishState} prev @param {number} index 손에서의 순서
 */
export function discardCard(prev, index) {
  const pile = prev.cards?.[prev.active];
  if (prev.phase !== "play" || !pile || !pile.hand[index]) return prev;
  const state = clone(prev);
  const mine = /** @type {import("./cards.js").Pile} */ (state.cards?.[state.active]);
  const [card] = mine.hand.splice(index, 1);
  mine.discard.push(card);
  addFaith(state, state.active, 1);
  log(state, `${cardName(state, card)} 카드를 버리고 신앙 1을 얻음`, state.active);
  return state;
}

/** 균열에서 괴물이 나옵니다(원정). 균열 칸이 막혀 있으면 그 이웃의 빈 칸에 나옵니다. @param {SkirmishState} state */
function spawnFromRift(state) {
  const board = getBoard(state.boardId);
  // 서가 지키기는 괴물이 라운드마다 몰려옵니다.
  if (state.round % (scenarioOf(state) === "hold" ? 1 : board.spawnEvery) !== 0) return;
  if (living(state, 1).filter((u) => !u.leader).length >= MINION_CAP) return;
  const rift = cellsOf(board, "rift")[0];
  const free = [rift, ...neighbors(rift)].find((cell) => {
    const terrain = terrainAt(board, cell);
    return terrain && terrain !== "wall" && terrain !== "void" && !unitAt(state, cell);
  });
  if (!free) return;
  const pool = [...new Set(ENCOUNTERS[board.act].easy.flat())].filter((id) => hasEnemy(id));
  const id = rollWith(state, (rng) => rng.shuffle(pool)[0]);
  state.serial += 1;
  const unit = enemyUnit(id, { uid: `u${state.serial}` });
  unit.pos = free;
  state.units.push(unit);
  log(state, `공허의 균열에서 ${withJosa(unit.name, "이/가")} 나타났습니다.`, 1);
}

/** 판이 끝났는지 보고 승자를 정합니다. 끝났으면 true @param {SkirmishState} state */
export function checkOver(state) {
  if (state.phase === "over") return true;
  /** @param {0 | 1} winner @param {string} why */
  const finish = (winner, why) => {
    state.phase = "over";
    state.winner = winner;
    log(state, why);
    return true;
  };
  const leaderDown = (/** @type {0 | 1} */ side) => !living(state, side).some((u) => u.leader);
  if (state.mode === "expedition") {
    const scenario = scenarioOf(state);
    if (leaderDown(1)) return finish(0, "우두머리를 쓰러뜨렸습니다. 원정 성공!");
    if (leaderDown(0)) return finish(1, "지휘관이 쓰러졌습니다. 원정 실패.");
    if (scenario === "recover" && shrinesOf(state, 0) >= 4) return finish(0, "기록 조각 넷을 되찾았습니다. 원정 성공!");
    if (state.round > state.maxRounds) {
      if (scenario === "hold" && shrinesOf(state, 0) >= 3) return finish(0, "끝까지 서가를 지켰습니다. 원정 성공!");
      return finish(
        1,
        scenario === "hunt" ? "라운드가 다했습니다. 우두머리가 달아났습니다." : "라운드가 다했습니다. 원정 실패.",
      );
    }
    return false;
  }
  for (const side of /** @type {const} */ ([0, 1])) {
    const name = `플레이어 ${side + 1}`;
    if (leaderDown(other(side))) return finish(side, `${name}의 승리: 상대 지휘관을 쓰러뜨렸습니다.`);
    if (shrinesOf(state, side) >= SHRINES_TO_WIN) return finish(side, `${name}의 승리: 신전 셋을 차지했습니다.`);
  }
  if (state.round > state.maxRounds) {
    // 라운드가 다하면 신전이 많은 쪽, 같으면 남은 체력이 많은 쪽, 그래도 같으면 나중에 둔 쪽이 이깁니다.
    const score = (/** @type {0 | 1} */ side) =>
      shrinesOf(state, side) * 1000 + living(state, side).reduce((sum, u) => sum + u.hp, 0);
    const winner = score(0) > score(1) ? 0 : 1;
    return finish(winner, `라운드가 다했습니다. 플레이어 ${winner + 1}의 판정승.`);
  }
  return false;
}

/**
 * 차례를 끝냅니다. 원정이면 괴물이 모두 움직인 뒤 다음 라운드가 되고, 2인 대전이면 상대에게 넘깁니다.
 * @param {SkirmishState} prev
 */
export function endSkirmishTurn(prev) {
  if (prev.phase !== "play") return prev;
  const state = clone(prev);
  const side = state.active;
  finishTurn(state, side);
  if (checkOver(state)) return state;

  if (state.mode === "expedition") {
    // 괴물의 차례: 침식 → 저마다 스스로 움직임(우두머리가 마지막) → 차례 끝 효과
    beginTurn(state, 1);
    for (const unit of living(state, 1).toSorted((a, b) => Number(a.leader) - Number(b.leader))) {
      if (unit.hp > 0) actAlone(state, unit);
      if (checkOver(state)) return state;
    }
    finishTurn(state, 1);
    if (checkOver(state)) return state;
    spawnFromRift(state);
    state.round += 1;
    if (checkOver(state)) return state;
    beginTurn(state, 0);
    checkOver(state);
    return state;
  }

  // 2인 대전: 플레이어 2까지 두면 한 라운드가 끝납니다.
  // ── 2인 대전: 유닛 하나씩 번갈아 움직입니다 ──
  if (checkOver(state)) return state;
  // 방금 깨운 유닛은 이번 라운드의 일을 마친 것으로 칩니다. 아무도 깨우지 않고 넘겼으면 이번 라운드의 남은 명령을 버립니다.
  const acted = state.acting ? unitOf(state, state.acting) : undefined;
  if (acted) acted.moved = acted.acted = true;
  if (!state.acting) state.commands = 0;
  state.acting = null;
  /** 그쪽이 더 움직일 수 있는지: 명령이 남았고 아직 쉬는 유닛이 있어야 합니다. */
  const canGo = (/** @type {0 | 1} */ who, /** @type {number} */ left) =>
    left > 0 && living(state, who).some((unit) => !unit.moved && !unit.acted) && canWakeAny(state, who);
  const theirs = state.waiting ?? 0;
  if (canGo(other(side), theirs)) {
    state.waiting = state.commands;
    state.commands = theirs;
    state.active = other(side);
    return state;
  }
  // 상대가 다 움직였으면 내가 남은 유닛을 이어서 움직입니다.
  if (canGo(side, state.commands)) return state;

  // 둘 다 다 움직였으면 라운드를 마무리합니다(용암·치유·신전은 두 편 모두 이때 셈).
  finishTurn(state, 0);
  finishTurn(state, 1);
  if (checkOver(state)) return state;
  state.round += 1;
  if (checkOver(state)) return state;
  // 먼저 두는 쪽은 라운드마다 바뀝니다(홀수 라운드는 플레이어 1).
  const first = /** @type {0 | 1} */ (state.round % 2 === 1 ? 0 : 1);
  beginTurn(state, other(first));
  state.waiting = state.commands;
  beginTurn(state, first);
  checkOver(state);
  return state;
}

const STATUS_KEYS = /** @type {const} */ (["weak", "vulnerable", "erosion"]);
const NUMBER_KEYS = /** @type {const} */ (["hp", "maxHp", "atk", "def", "move", "range", "pierce"]);

/**
 * 저장해 둔 판을 이어 할 수 있는지 확인합니다. 저장된 값은 바깥에서 온 값이라, 모양이 다르거나
 * 지금은 없는 인물·괴물·판을 가리키면 버립니다(그대로 열면 화면이 깨짐).
 * @param {any} saved @returns {saved is SkirmishState}
 */
export function isSkirmishUsable(saved) {
  if (!saved || typeof saved !== "object" || saved.version !== 1 || !hasBoard(saved.boardId)) return false;
  if (!["expedition", "versus"].includes(saved.mode) || !["handoff", "play", "over"].includes(saved.phase))
    return false;
  if (![0, 1].includes(saved.active) || (saved.phase === "over" && ![0, 1].includes(saved.winner))) return false;
  if (![saved.round, saved.maxRounds, saved.commands, saved.rng, saved.serial].every(Number.isFinite)) return false;
  if (!Array.isArray(saved.units) || !Array.isArray(saved.log) || typeof saved.shrines !== "object" || !saved.shrines)
    return false;
  // 명령 카드 덱(있을 때만): 편마다 뽑을 더미·손·버린 더미가 글자 배열이어야 합니다.
  const pileOk = (/** @type {any} */ pile) =>
    pile === null ||
    (pile &&
      ["deck", "hand", "discard"].every((k) => Array.isArray(pile[k]) && pile[k].every((c) => typeof c === "string")));
  if (
    saved.cards !== undefined &&
    saved.cards !== null &&
    !(Array.isArray(saved.cards) && saved.cards.length === 2 && saved.cards.every(pileOk))
  )
    return false;
  const board = getBoard(saved.boardId);
  return saved.units.every(
    (/** @type {any} */ u) =>
      u &&
      typeof u.uid === "string" &&
      [0, 1].includes(u.side) &&
      (u.source === "figure"
        ? isRecruit(u.ref)
        : u.source === "summon"
          ? u.ref === PHOENIX_LORD
          : u.source === "enemy" && hasEnemy(u.ref)) &&
      NUMBER_KEYS.every((key) => Number.isFinite(u[key])) &&
      u.statuses &&
      STATUS_KEYS.every((key) => Number.isFinite(u.statuses[key])) &&
      u.pos &&
      terrainAt(board, u.pos) !== null &&
      typeof u.gear === "object" &&
      u.gear !== null,
  );
}
