/**
 * 카드·무구 편집 양식의 값. 입력 칸은 글로 들고 있다가 저장할 때 검사해 수치로 바꿉니다.
 *
 * @typedef {import("#shared/lib/balance/index.js").PatchEffect} PatchEffect
 * @typedef {{ op: string, value: string, times: string, all: boolean, pierce: boolean }} EffectInput
 * @typedef {{ cost: string, cooldown: string, rarity: string, released: boolean, effects: EffectInput[] }} EditForm
 */

// 양식의 값은 모두 "글자"로 들고 있다가(입력 중에는 "1a"처럼 틀린 값도 있을 수 있음) 저장할 때 검사해 숫자로 바꿉니다.
export const MAX_EFFECTS = 6;

/** 효과 종류 이름 */
export const OP_LABEL = {
  damage: "피해",
  block: "방어",
  draw: "카드 뽑기",
  heal: "체력 회복",
  energy: "에너지",
  strength: "힘",
  foundation: "매 턴 방어",
  erosion: "침식",
  vulnerable: "취약",
  weak: "약화",
  cleanse: "약화·취약·침식 씻기",
};

export const CARD_OPS = /** @type {(keyof typeof OP_LABEL)[]} */ ([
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
]);
export const ARM_OPS = /** @type {(keyof typeof OP_LABEL)[]} */ ([...CARD_OPS, "cleanse"]);

/**
 * 지금 값으로 양식을 채웁니다.
 * @param {{ cost: number, cooldown?: number, rarity?: string, released: boolean, effects: { op: string, value: number, times?: number, all?: boolean, pierce?: boolean }[] }} source
 * @returns {EditForm}
 */
export const formFrom = (source) => ({
  cost: String(source.cost),
  cooldown: String(source.cooldown ?? ""),
  rarity: source.rarity ?? "",
  released: source.released,
  effects: source.effects.map((e) => ({
    op: e.op,
    value: String(e.value),
    times: String(e.times ?? 1),
    all: Boolean(e.all),
    pierce: Boolean(e.pierce),
  })),
});

/** 글을 정수로. 정수가 아니면 null @param {string} text */
const toInt = (text) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

/**
 * 양식을 검사합니다. 오류는 입력 칸의 id를 열쇠로 둡니다(그 칸에 aria-invalid로 잇고 초점을 옮김).
 * @param {EditForm} form @param {{ cooldown?: boolean }} [options]
 * @returns {Record<string, string>}
 */
// 칸마다 검사해 { 칸 id: 오류 글 } 표를 돌려줍니다. 비어 있으면 통과입니다.
export function validateForm(form, { cooldown = false } = {}) {
  /** @type {Record<string, string>} */
  const errors = {};
  const cost = toInt(form.cost);
  if (cost === null || cost > 9) errors["f-cost"] = "비용은 0에서 9 사이의 정수로 적어 주세요.";
  if (cooldown) {
    const turns = toInt(form.cooldown);
    if (turns === null || turns < 1 || turns > 99)
      errors["f-cooldown"] = "쉬는 턴은 1에서 99 사이의 정수로 적어 주세요.";
  }
  if (!form.effects.length) errors["f-effects"] = "효과를 하나 이상 두어 주세요.";
  form.effects.forEach((effect, i) => {
    const value = toInt(effect.value);
    if (value === null || value > 999) errors[`f-effect-${i}-value`] = "수치는 0에서 999 사이의 정수로 적어 주세요.";
    const times = toInt(effect.times);
    if (times === null || times < 1 || times > 9)
      errors[`f-effect-${i}-times`] = "횟수는 1에서 9 사이의 정수로 적어 주세요.";
  });
  return errors;
}

/** 검사를 통과한 양식의 효과 @param {EditForm} form @returns {PatchEffect[]} */
export const effectsOf = (form) =>
  form.effects.map((e) => {
    /** @type {PatchEffect} */
    const effect = { op: /** @type {PatchEffect["op"]} */ (e.op), value: Number(e.value) };
    if (Number(e.times) > 1) effect.times = Number(e.times);
    if (e.all) effect.all = true;
    if (e.pierce) effect.pierce = true;
    return effect;
  });

/** 두 효과 목록이 같은지 @param {object[]} a @param {object[]} b */
// 두 목록을 JSON 글자로 바꿔 비교하는 간단한 방법(칸의 순서가 같을 때만 통함. normalizeEffects가 순서를 맞춰 줌)
export const sameEffects = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** 원래 효과를 비교할 수 있게 같은 모양으로 @param {{ op: string, value: number, times?: number, all?: boolean, pierce?: boolean }[]} effects */
export const normalizeEffects = (effects) =>
  effectsOf({
    cost: "",
    cooldown: "",
    rarity: "",
    released: true,
    effects: formFrom({ cost: 0, released: true, effects }).effects,
  });

/**
 * 입력 칸의 값을 양식에 옮깁니다. 입력 칸은 data-field(비용 등) 또는 data-effect·data-prop(효과 줄)을 답니다.
 * @param {EditForm} form @param {HTMLInputElement | HTMLSelectElement} el @returns {EditForm}
 */
export function withInput(form, el) {
  const value = el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : el.value;
  if (el.dataset.effect !== undefined) {
    const index = Number(el.dataset.effect);
    const prop = /** @type {keyof EffectInput} */ (el.dataset.prop);
    return {
      ...form,
      effects: form.effects.map((effect, i) => (i === index ? { ...effect, [prop]: value } : effect)),
    };
  }
  return { ...form, [/** @type {string} */ (el.dataset.field)]: value };
}
