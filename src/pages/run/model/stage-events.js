import { stageEvent } from "#widgets/battle-stage/index.js";

/**
 * 전투 상태의 앞뒤를 비교해 3D 연출 이벤트를 만듭니다. 상태만 보므로 같은 변화는 늘 같은 연출이 됩니다.
 * 사서는 가까운 줄, 적은 먼 줄에 둡니다.
 *
 * @typedef {import("#features/run/index.js").CombatState} CombatState
 * @typedef {import("#widgets/battle-stage/index.js").StageEvent} StageEvent
 */

/**
 * @param {CombatState | null | undefined} prev @param {CombatState | null | undefined} next
 * @returns {StageEvent[]}
 */
export function combatStageEvents(prev, next) {
  if (!prev || !next || prev === next || prev.enemies.length !== next.enemies.length) return [];
  /** @type {StageEvent[]} */
  const events = [];
  const of = next.enemies.length;
  const sameTurn = prev.turn === next.turn;

  if (sameTurn) {
    const handNow = new Set(next.hand.map((c) => c.uid));
    if (prev.hand.some((c) => !handNow.has(c.uid))) events.push(stageEvent("card", "near"));
    next.armaments.forEach((slot) => {
      const before = prev.armaments.find((s) => s.id === slot.id);
      if (before && slot.cd > before.cd) events.push(stageEvent("armament", "far", { slot: hitSlot(prev, next), of }));
    });
  }

  next.enemies.forEach((enemy, slot) => {
    const lost = prev.enemies[slot].hp - enemy.hp;
    if (lost > 0) events.push(stageEvent("hit", "far", { slot, of, amount: lost }));
  });

  const lost = prev.player.hp - next.player.hp;
  if (lost > 0) events.push(stageEvent("hit", "near", { amount: lost }));
  else if (lost < 0) events.push(stageEvent("heal", "near", { amount: -lost }));
  if (next.player.block > prev.player.block)
    events.push(stageEvent("ward", "near", { amount: next.player.block - prev.player.block }));

  return events;
}

/** 무구 빛줄기가 내릴 자리: 가장 많이 맞은 적. 없으면 가운데. @param {CombatState} prev @param {CombatState} next */
function hitSlot(prev, next) {
  let best = -1;
  let most = 0;
  next.enemies.forEach((enemy, i) => {
    const lost = prev.enemies[i].hp - enemy.hp;
    if (lost > most) {
      most = lost;
      best = i;
    }
  });
  return best >= 0 ? best : Math.floor((next.enemies.length - 1) / 2);
}
