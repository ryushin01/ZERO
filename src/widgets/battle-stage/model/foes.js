/**
 * 카드 전투 배경의 괴물 모델: 전투 상태가 바뀔 때 어느 자리의 모델을 치우고 어느 자리에 새로 세울지 정합니다.
 * (그리기는 ui/scene.js가 맡고, 여기서는 Babylon 없이 판단만 합니다)
 *
 * @typedef {{ id: string, down: boolean, boss: boolean }} Foe 전투의 괴물 하나: id, 쓰러졌는지, 우두머리인지
 * @typedef {{ id: string, of: number }} Placed 지금 세워 둔 모델: 괴물 id, 그때 줄의 괴물 수
 */

/**
 * @param {(Placed | undefined)[]} current 자리마다 지금 세워 둔 모델(없으면 undefined)
 * @param {Foe[]} list 새 전투 상태의 괴물들(쓰러져도 자리에 남음)
 * @param {(id: string) => boolean} hasModel 그 괴물의 모델이 있는지
 * @returns {{ remove: number[], place: number[] }} 치울 자리와 새로 세울 자리
 */
export function planFoes(current, list, hasModel) {
  /** @type {number[]} */
  const remove = [];
  /** @type {number[]} */
  const place = [];
  // 줄이 줄었으면(다른 전투) 남는 자리를 치웁니다.
  current.forEach((now, slot) => {
    if (now && slot >= list.length) remove.push(slot);
  });
  list.forEach((foe, slot) => {
    const now = current[slot];
    const want = !foe.down && hasModel(foe.id);
    // 같은 괴물이 같은 자리(줄의 괴물 수도 같음)에 서 있으면 그대로 둡니다.
    if (now && want && now.id === foe.id && now.of === list.length) return;
    if (now) remove.push(slot);
    if (want) place.push(slot);
  });
  return { remove, place };
}
