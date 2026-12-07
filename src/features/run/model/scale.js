// 효과 수치 계산. 한 판의 전투(combat.js)와 2인 듀얼(pages/duel)이 같은 식을 씁니다.
// 두 전투는 상태의 모양이 달라(사서 한 명 대 여러 적 / 두 사람) 효과를 "적용"하는 코드는 따로 있지만,
// "카드·무구의 수치를 얼마로 볼지"는 여기 한 곳에서 정합니다. 그래서 힘·약화·주인 보너스가 두 곳에서 어긋나지 않습니다.

/**
 * 수치를 바꾸는 상태: 힘(피해에 더함)과 약화(남은 턴 수, 0보다 크면 피해 ×0.75)
 * @typedef {{ strength: number, weak: number }} Scaler
 * @typedef {{ op: string, value: number, [key: string]: any }} Effect
 */

/**
 * 효과 수치에 배율·힘·약화를 반영합니다. 카드와 무구가 함께 씁니다.
 * 원본 목록은 그대로 두고 새 목록을 돌려줍니다(카드 정의를 고치지 않으려고).
 * @param {Scaler} statuses 효과를 쓰는 쪽의 힘·약화
 * @param {Effect[]} list
 * @param {number} rate 배율(공명 1.5, 주인과 함께 1.5 등. 없으면 1)
 * @returns {Effect[]}
 */
export function scaleEffects(statuses, list, rate) {
  const weak = statuses.weak > 0;
  return list.map((effect) => {
    if (effect.op === "damage") {
      // 피해 = (수치 × 배율, 버림) + 힘 → 약화면 ×0.75(버림) → 0 미만이 되지 않게
      let value = Math.floor(effect.value * rate) + statuses.strength;
      if (weak) value = Math.floor(value * 0.75);
      return { ...effect, value: Math.max(0, value) };
    }
    // 방어·회복·침식은 배율만 받습니다. 그 밖의 효과(뽑기·에너지 등)는 그대로입니다.
    if (["block", "heal", "erosion"].includes(effect.op)) return { ...effect, value: Math.floor(effect.value * rate) };
    return effect;
  });
}

/** 주인과 함께일 때 절반(최소 1)을 더하는 작은 수의 효과. 피해·방어·회복·침식은 대신 50% 늘어납니다. */
const COUNT_OPS = new Set(["draw", "energy", "strength", "weak", "vulnerable"]);

/**
 * 무구 효과에 배율·힘·약화를 반영하고, 주인과 함께라면 더 강하게 합니다.
 * 카드에 끼운 무구, 사서가 직접 휘두르는 무구, 듀얼의 무구가 같은 규칙을 씁니다.
 * @param {Scaler} statuses @param {Effect[]} effects @param {boolean} withOwner
 * @returns {Effect[]}
 */
export function armEffects(statuses, effects, withOwner) {
  return scaleEffects(statuses, effects, withOwner ? 1.5 : 1).map((e) =>
    withOwner && COUNT_OPS.has(e.op) ? { ...e, value: e.value + Math.max(1, Math.floor(e.value / 2)) } : e,
  );
}
