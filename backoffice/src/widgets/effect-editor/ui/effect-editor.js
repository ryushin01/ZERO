import { button, checkField, field, selectField } from "#bo/shared/ui/index.js";
import { h } from "#shared/lib/index.js";

import { MAX_EFFECTS, OP_LABEL } from "../model/form.js";

/**
 * 효과 줄 편집기. 줄마다 종류·수치·횟수·모든 적(·방어 무시)과 지우기 단추가 있습니다.
 * @param {{
 *   form: import("../model/form.js").EditForm, errors: Record<string, string>,
 *   ops: (keyof typeof OP_LABEL)[], pierce?: boolean, input: string, add: string, remove: string,
 * }} options
 */
// 효과 줄마다 종류·수치·횟수·대상 칸을 그립니다. 오류가 난 칸은 aria-invalid와 오류 글로 잇습니다.
export function effectEditor({ form, errors, ops, pierce = false, input, add, remove }) {
  const options = /** @type {[string, string][]} */ (ops.map((op) => [op, OP_LABEL[op]]));
  return h(
    "fieldset",
    { class: "effects-box", "aria-describedby": errors["f-effects"] ? "f-effects" : null },
    h("legend", null, "효과"),
    errors["f-effects"]
      ? h("p", { class: "field__error", id: "f-effects", tabindex: "-1" }, errors["f-effects"])
      : null,
    h(
      "ol",
      { class: "effects" },
      form.effects.map((effect, i) =>
        h(
          "li",
          { class: "effect", "data-key": `effect-${i}` },
          selectField({
            id: `f-effect-${i}-op`,
            label: `${i + 1}번 효과 종류`,
            value: effect.op,
            options,
            input,
            attrs: { "data-effect": i, "data-prop": "op" },
          }),
          field({
            id: `f-effect-${i}-value`,
            label: `${i + 1}번 효과 수치`,
            value: effect.value,
            type: "text",
            input,
            error: errors[`f-effect-${i}-value`],
            attrs: { inputmode: "numeric", "data-effect": i, "data-prop": "value", autocomplete: "off" },
          }),
          field({
            id: `f-effect-${i}-times`,
            label: `${i + 1}번 효과 횟수`,
            value: effect.times,
            type: "text",
            input,
            error: errors[`f-effect-${i}-times`],
            attrs: { inputmode: "numeric", "data-effect": i, "data-prop": "times", autocomplete: "off" },
          }),
          checkField({
            id: `f-effect-${i}-all`,
            label: "모든 적",
            checked: effect.all,
            input,
            attrs: { "data-effect": i, "data-prop": "all" },
          }),
          pierce
            ? checkField({
                id: `f-effect-${i}-pierce`,
                label: "방어 무시",
                checked: effect.pierce,
                input,
                attrs: { "data-effect": i, "data-prop": "pierce" },
              })
            : h("span"),
          button("지우기", {
            action: remove,
            kind: "line",
            attrs: { "data-index": i, "aria-label": `${i + 1}번 효과 지우기` },
          }),
        ),
      ),
    ),
    form.effects.length < MAX_EFFECTS
      ? h("div", { class: "actions" }, button("효과 더하기", { action: add, kind: "line" }))
      : h("p", { class: "field__hint" }, `효과는 ${MAX_EFFECTS}개까지 둘 수 있습니다.`),
  );
}
