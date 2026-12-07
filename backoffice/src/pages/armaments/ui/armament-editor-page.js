import { armamentRow, pantheonName } from "#bo/entities/catalog/index.js";
import { setPatch } from "#bo/features/balance-draft/index.js";
import { button, checkField, field, pageTitle, picture, statusNote, tag } from "#bo/shared/ui/index.js";
import {
  ARM_OPS,
  effectEditor,
  effectsOf,
  formFrom,
  normalizeEffects,
  sameEffects,
  validateForm,
  withInput,
} from "#bo/widgets/effect-editor/index.js";
import { armamentArt, bonusText, describeArmament, patchArmament } from "#entities/armament/index.js";
import { FILE_BALANCE } from "#shared/lib/balance/index.js";
import { h } from "#shared/lib/index.js";

import { cooldownText } from "./armaments-page.js";

/**
 * @typedef {import("#bo/widgets/effect-editor/model/form.js").EditForm} EditForm
 * @typedef {import("#bo/shared/lib/page.js").PageContext} PageContext
 */

const rowOf = (/** @type {PageContext} */ ctx) => armamentRow(ctx.balance, ctx.route.params[0] ?? "");

/** @param {PageContext} ctx @returns {EditForm | null} */
// 편집 중인 양식. 아직 손대지 않았으면 무구의 지금 값으로 만듭니다.
function formOf(ctx) {
  const row = rowOf(ctx);
  if (!row) return null;
  ctx.ui.form ??= formFrom({ ...row.arm, released: row.released });
  return ctx.ui.form;
}

/** @type {import("#bo/shared/lib/page.js").Page} */
// 무구 편집 화면(카드 편집과 같은 흐름. 쉬는 턴 칸이 더 있습니다)
export const armamentEditorPage = {
  title: (ctx) => {
    const row = rowOf(ctx);
    return row ? `${row.arm.name} 무구 편집` : "찾을 수 없는 무구";
  },
  view(ctx) {
    const row = rowOf(ctx);
    if (!row) {
      return [
        pageTitle({ ko: "찾을 수 없는 무구", en: "Ø", lead: "아이디가 바뀌었거나 없는 무구입니다." }),
        h("a", { class: "btn btn--solid", href: "#/armaments" }, "무구 목록으로"),
      ];
    }
    const { arm, base } = row;
    const form = /** @type {EditForm} */ (formOf(ctx));
    /** @type {Record<string, string>} */
    const errors = ctx.ui.errors ?? {};
    const valid = Object.keys(validateForm(form, { cooldown: true })).length === 0;
    const preview = valid
      ? patchArmament(base, { cost: Number(form.cost), cooldown: Number(form.cooldown), effects: effectsOf(form) })
      : null;

    return [
      h("p", null, h("a", { class: "text-link", href: "#/armaments" }, "← 무구 목록")),
      pageTitle({ ko: `${arm.name} 무구 편집`, en: arm.nameEn || arm.name }),
      h(
        "div",
        { class: "editor" },
        h(
          "div",
          { class: "editor__media" },
          // 그림과 이름표를 한 상자로 묶어, 이름표가 (아래 자료 목록이 아니라) 그림의 왼쪽 아래에 겹치게 합니다.
          h(
            "div",
            { class: "editor__figure" },
            h(
              "div",
              { class: "reveal reveal--soft" },
              picture(
                armamentArt(arm, { sizes: "(max-width: 992px) 90vw, 420px", eager: true }),
                `${arm.name}과(와) 관련된 옛 그림`,
              ),
            ),
            tag(arm.name, arm.owner),
          ),
          h(
            "dl",
            { class: "editor__facts" },
            h("dt", null, "아이디"),
            h("dd", null, h("code", null, arm.id)),
            h("dt", null, "주인·계열"),
            h("dd", null, `${arm.owner} · ${pantheonName(arm.pantheon)}`),
            h("dt", null, "주인과 함께"),
            h("dd", null, bonusText(arm)),
            h("dt", null, "원래 값"),
            h(
              "dd",
              null,
              `에너지 ${base.cost} · ${cooldownText(base.cooldown)} · ${describeArmament(base).join(", ")}`,
            ),
          ),
        ),
        h(
          "form",
          { class: "editor__form", "data-form": "save", novalidate: true, "aria-labelledby": "arm-form-title" },
          h(
            "section",
            { class: "panel" },
            h("h2", { class: "panel__title", id: "arm-form-title" }, "수치와 출시"),
            h(
              "div",
              { class: "fields" },
              field({
                id: "f-cost",
                label: "에너지",
                value: form.cost,
                input: "form",
                error: errors["f-cost"],
                hint: "0~9",
                attrs: { inputmode: "numeric", "data-field": "cost", autocomplete: "off" },
              }),
              field({
                id: "f-cooldown",
                label: "쉬는 턴",
                value: form.cooldown,
                input: "form",
                error: errors["f-cooldown"],
                hint: "1~99 (99는 전투마다 한 번)",
                attrs: { inputmode: "numeric", "data-field": "cooldown", autocomplete: "off" },
              }),
              checkField({
                id: "f-released",
                label: "출시(게임에 나옴)",
                checked: form.released,
                input: "form",
                hint: "끄면 보상과 길잡이 무구로 나오지 않습니다.",
                attrs: { "data-field": "released" },
              }),
            ),
          ),
          h(
            "section",
            { class: "panel" },
            effectEditor({
              form,
              errors,
              ops: ARM_OPS,
              pierce: true,
              input: "form",
              add: "add-effect",
              remove: "remove-effect",
            }),
            h(
              "div",
              { class: "preview", "aria-live": "off" },
              h("strong", null, "무구 미리 보기"),
              preview
                ? `에너지 ${preview.cost} · ${cooldownText(preview.cooldown)} · ${describeArmament(preview).join(", ")}`
                : "입력을 고치면 미리 보기가 나옵니다.",
            ),
          ),
          h(
            "div",
            { class: "actions" },
            button("저장", { type: "submit" }),
            button("원래 값으로", { action: "reset", kind: "line" }),
            h("a", { class: "text-link", href: "/#/codex" }, "게임 도감에서 확인"),
          ),
          statusNote(ctx.ui.notice),
        ),
      ),
    ];
  },
  inputs: {
    form(ctx, el) {
      const form = formOf(ctx);
      if (form) ctx.setUi({ form: withInput(form, el), notice: "" });
    },
  },
  actions: {
    "add-effect"(ctx) {
      const form = formOf(ctx);
      if (!form) return;
      const index = form.effects.length;
      ctx.ui.form = {
        ...form,
        effects: [...form.effects, { op: "damage", value: "6", times: "1", all: false, pierce: false }],
      };
      ctx.focusAfterRender(`#f-effect-${index}-op`);
      ctx.setUi({ notice: "" });
    },
    "remove-effect"(ctx, el) {
      const form = formOf(ctx);
      if (!form) return;
      const index = Number(el.dataset.index);
      ctx.ui.form = { ...form, effects: form.effects.filter((_, i) => i !== index) };
      ctx.focusAfterRender('[data-action="add-effect"]');
      ctx.setUi({ errors: {}, notice: `${index + 1}번 효과를 지웠습니다.` });
    },
    reset(ctx) {
      const row = rowOf(ctx);
      if (!row) return;
      const draft = setPatch(ctx.draft, "armaments", row.arm.id, null);
      ctx.ui.form = undefined;
      ctx.ui.errors = {};
      ctx.ui.notice = "원래 값으로 되돌렸습니다.";
      ctx.commit(draft, "");
    },
  },
  forms: {
    save(ctx) {
      const row = rowOf(ctx);
      const form = formOf(ctx);
      if (!row || !form) return;
      const errors = validateForm(form, { cooldown: true });
      const first = Object.keys(errors)[0];
      if (first) {
        ctx.focusAfterRender(`#${first}`);
        ctx.setUi({ errors, notice: `고칠 곳이 ${Object.keys(errors).length}군데 있습니다.` });
        return;
      }
      const { base } = row;
      const effects = effectsOf(form);
      const fromFile = FILE_BALANCE.armaments[base.id] ?? {};
      /** @type {import("#shared/lib/balance/index.js").ArmamentPatch} */
      const patch = {};
      if (Number(form.cost) !== base.cost || fromFile.cost !== undefined) patch.cost = Number(form.cost);
      if (Number(form.cooldown) !== base.cooldown || fromFile.cooldown !== undefined)
        patch.cooldown = Number(form.cooldown);
      if (!sameEffects(effects, normalizeEffects(base.effects)) || fromFile.effects !== undefined)
        patch.effects = effects;
      if (!form.released || fromFile.released === false) patch.released = form.released;
      ctx.ui.errors = {};
      ctx.ui.notice = "저장했습니다. 이 브라우저에서 게임을 새로 열면 반영됩니다.";
      ctx.commit(setPatch(ctx.draft, "armaments", base.id, patch), "");
    },
  },
};
