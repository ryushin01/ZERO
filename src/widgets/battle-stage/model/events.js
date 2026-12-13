/**
 * 3D 연출이 받는 게임 이벤트. 화면(전투·듀얼)이 상태의 앞뒤를 비교해 만들고, 장면은 이것만 보고 그립니다.
 * 버튼을 누른 쪽이 아니라 상태에서 만들므로, 같은 상태 변화는 누가 보든 같은 연출이 됩니다. (2인 듀얼 양쪽 화면)
 *
 * @typedef {"card" | "hit" | "ward" | "heal" | "armament"} StageEventKind
 * @typedef {{ kind: StageEventKind, lane: "near" | "far", slot: number, of: number, amount: number, ref?: string }} StageEvent
 * lane: 가까운 쪽(사서·플레이어 1) / 먼 쪽(적·플레이어 2), slot·of: 그 줄의 몇 번째(0부터)·모두 몇
 * ref: 무구 연출이면 그 무구 id(무구 모델을 띄울 때 씀)
 */

/**
 * 이벤트 하나를 만듭니다. 생략한 칸은 기본값으로 채웁니다.
 * @param {StageEventKind} kind @param {StageEvent["lane"]} lane
 * @param {{ slot?: number, of?: number, amount?: number, ref?: string }} [more]
 * @returns {StageEvent}
 */
export const stageEvent = (kind, lane, { slot = 0, of = 1, amount = 0, ref } = {}) => ({
  kind,
  lane,
  slot,
  of,
  amount,
  // ref는 있을 때만 넣습니다(다른 연출의 모양은 그대로).
  ...(ref ? { ref } : {}),
});

/**
 * 이벤트가 일어나는 자리(장면 좌표). 가까운 줄은 카메라 앞 아래, 먼 줄은 안쪽에 가로로 늘어섭니다.
 * @param {Pick<StageEvent, "lane" | "slot" | "of">} event
 * @returns {[number, number, number]}
 */
export function positionOf({ lane, slot, of }) {
  const count = Math.max(1, of);
  const spread = lane === "far" ? 2.6 : 1.6;
  // 그 줄에 하나뿐이면 가운데, 여럿이면 -spread ~ +spread 사이에 고르게 놓습니다.
  const x = count === 1 ? 0 : (slot / (count - 1) - 0.5) * 2 * spread;
  return lane === "far" ? [x, 1.8, 4] : [x, 0.6, -5];
}

// 카메라를 흔들 세기(0~0.3). 맞은 피해가 클수록, 내가 맞으면 더 흔들립니다.
/** @param {StageEvent} event */
export function shakeOf(event) {
  if (event.kind !== "hit") return event.kind === "armament" ? 0.06 : 0;
  const base = event.lane === "near" ? 0.08 : 0.04;
  return Math.min(0.3, base + event.amount * 0.012);
}
