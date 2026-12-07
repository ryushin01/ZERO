import { describeEffect } from "#entities/card/@x/armament.js";

/**
 * 무구 효과를 문장으로 풉니다. 카드와 같은 효과는 카드의 문장을 그대로 씁니다(같은 효과가 다른 말로 적히지 않게).
 * 타입의 `ArmamentDef["effects"][number]`는 "무구 정의의 effects 배열에 든 항목 하나"라는 뜻입니다.
 * @param {import("./armaments.js").ArmamentDef["effects"][number]} effect
 */
export function describeArmEffect(effect) {
  // 무구에만 있는 효과
  if (effect.op === "cleanse") return "약화·취약·침식 씻어 내기";
  const text = describeEffect(/** @type {any} */ (effect));
  // 방어를 무시하는 공격이면 꼬리말을 붙입니다.
  return "pierce" in effect && effect.pierce ? `${text} (방어 무시)` : text;
}

// 무구의 효과 문장들
/** @param {import("./armaments.js").ArmamentDef} arm */
export const describeArmament = (arm) => arm.effects.map(describeArmEffect);

/** 짧은 효과 이름. 전투의 무구 버튼처럼 좁은 자리에 씁니다. */
const SHORT_LABEL = {
  damage: "피해",
  block: "방어",
  draw: "뽑기",
  heal: "회복",
  energy: "에너지",
  strength: "힘",
  erosion: "침식",
  vulnerable: "취약",
  weak: "약화",
};

/**
 * 무구 효과를 짧게 씁니다. (예: 전체 피해 8, 피해 3×2 관통, 정화)
 * @param {{ op: string, value?: number, times?: number, all?: boolean, pierce?: boolean }} effect
 */
export function describeArmEffectShort(effect) {
  if (effect.op === "cleanse") return "정화";
  const times = (effect.times ?? 1) > 1 ? `×${effect.times}` : "";
  const label = SHORT_LABEL[/** @type {keyof typeof SHORT_LABEL} */ (effect.op)] ?? effect.op;
  return `${effect.all ? "전체 " : ""}${label} ${effect.value}${times}${effect.pierce ? " 관통" : ""}`;
}

// 주인 신의 카드를 낸 턴에 붙는 덤 효과의 설명
/** @param {import("./armaments.js").ArmamentDef} arm */
export const bonusText = (arm) =>
  arm.bonus === "return"
    ? `이번 턴에 ${arm.owner}의 카드를 냈다면 쓰고 나서 바로 돌아옵니다.`
    : `이번 턴에 ${arm.owner}의 카드를 냈다면 효과가 50% 늘어납니다.`;
