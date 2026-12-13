import { stageEvent } from "#widgets/battle-stage/index.js";

/**
 * 전투 상태의 앞뒤를 비교해 3D 연출 이벤트를 만듭니다. 상태만 보므로 같은 변화는 늘 같은 연출이 됩니다.
 * 사서는 가까운 줄, 적은 먼 줄에 둡니다.
 * (게임 규칙이 연출을 직접 부르지 않고, 화면이 "무엇이 달라졌나"를 보고 연출을 정하는 방식. 규칙과 장식이 서로 모릅니다)
 *
 * @typedef {import("#features/run/index.js").CombatState} CombatState
 * @typedef {import("#widgets/battle-stage/index.js").StageEvent} StageEvent
 */

/**
 * 앞 상태와 뒤 상태의 차이에서 이벤트 목록을 만듭니다.
 * @param {CombatState | null | undefined} prev @param {CombatState | null | undefined} next
 * @returns {StageEvent[]}
 */
export function combatStageEvents(prev, next) {
  // 비교할 수 없으면(첫 그리기, 같은 상태, 다른 전투) 연출이 없습니다.
  if (!prev || !next || prev === next || prev.enemies.length !== next.enemies.length) return [];
  /** @type {StageEvent[]} */
  const events = [];
  const of = next.enemies.length;
  const sameTurn = prev.turn === next.turn;

  // 같은 턴 안의 변화: 손에서 카드가 빠졌으면 "카드 냄", 무구의 쉬는 턴이 늘었으면 "무구 씀"
  if (sameTurn) {
    const handNow = new Set(next.hand.map((c) => c.uid));
    if (prev.hand.some((c) => !handNow.has(c.uid))) events.push(stageEvent("card", "near"));
    next.armaments.forEach((slot) => {
      const before = prev.armaments.find((s) => s.id === slot.id);
      if (before && slot.cd > before.cd)
        events.push(stageEvent("armament", "far", { slot: hitSlot(prev, next), of, ref: slot.id }));
    });
  }

  // 적마다 체력이 줄었으면 "맞음"
  next.enemies.forEach((enemy, slot) => {
    const lost = prev.enemies[slot].hp - enemy.hp;
    if (lost > 0) events.push(stageEvent("hit", "far", { slot, of, amount: lost }));
  });

  // 사서의 체력이 줄었으면 "맞음", 늘었으면 "회복", 방어가 늘었으면 "방어"
  const lost = prev.player.hp - next.player.hp;
  if (lost > 0) events.push(stageEvent("hit", "near", { amount: lost }));
  else if (lost < 0) events.push(stageEvent("heal", "near", { amount: -lost }));
  if (next.player.block > prev.player.block)
    events.push(stageEvent("ward", "near", { amount: next.player.block - prev.player.block }));

  return events;
}

// 무구 빛줄기가 내릴 자리: 가장 많이 맞은 적. 없으면 가운데.
/** @param {CombatState} prev @param {CombatState} next */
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
