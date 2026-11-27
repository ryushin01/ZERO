import { stageEvent } from "#widgets/battle-stage/index.js";

/**
 * 2인 듀얼의 상태 앞뒤를 비교해 3D 연출 이벤트를 만듭니다.
 * 한 기기에서 번갈아 보므로, 누구의 차례든 같은 장면이 되도록 자리를 고정합니다.
 * (플레이어 1은 가까운 줄, 플레이어 2는 먼 줄) 이벤트는 상태에서만 나오므로 두 사람이 같은 변화를 보면 같은 연출을 봅니다.
 *
 * @typedef {import("./duel.js").DuelState} DuelState
 * @typedef {import("#widgets/battle-stage/index.js").StageEvent} StageEvent
 * @typedef {import("#widgets/battle-stage/index.js").StageRealm} StageRealm
 */

/** @param {0 | 1} side @returns {StageEvent["lane"]} */
export const laneOf = (side) => (side === 0 ? "near" : "far");

/** 듀얼의 전장 영역. 시드로 정해 두 사람이 같은 하늘을 봅니다. @param {number} seed @returns {StageRealm} */
export const duelRealm = (seed) =>
  /** @type {const} */ (["sanctuary", "divine", "outer"])[(((seed >>> 0) % 3) + 3) % 3];

/**
 * @param {DuelState | null | undefined} prev @param {DuelState | null | undefined} next
 * @returns {StageEvent[]}
 */
export function duelStageEvents(prev, next) {
  if (!prev || !next || prev === next || prev.seed !== next.seed) return [];
  /** @type {StageEvent[]} */
  const events = [];
  if (prev.turn === next.turn && prev.active === next.active) {
    const before = prev.players[prev.active].hand;
    const now = new Set(next.players[next.active].hand.map((c) => c.uid));
    if (before.some((c) => !now.has(c.uid))) events.push(stageEvent("card", laneOf(next.active)));
  }
  /** @type {const} */ ([0, 1]).forEach((side) => {
    const a = prev.players[side];
    const b = next.players[side];
    const lane = laneOf(side);
    const lost = a.hp - b.hp;
    if (lost > 0) events.push(stageEvent("hit", lane, { amount: lost }));
    else if (lost < 0) events.push(stageEvent("heal", lane, { amount: -lost }));
    if (b.block > a.block) events.push(stageEvent("ward", lane, { amount: b.block - a.block }));
  });
  return events;
}
