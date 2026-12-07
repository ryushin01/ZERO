import { cardRow, pantheonName } from "#bo/entities/catalog/index.js";
import { setPatch } from "#bo/features/balance-draft/index.js";
import { button, checkField, field, pageTitle, picture, selectField, statusNote, tag } from "#bo/shared/ui/index.js";
import {
  CARD_OPS,
  effectEditor,
  effectsOf,
  formFrom,
  normalizeEffects,
  sameEffects,
  validateForm,
  withInput,
} from "#bo/widgets/effect-editor/index.js";
import { ASPECTS, cardArt, describeCard, patchCard, RARITY_LABEL, TYPE_LABEL } from "#entities/card/index.js";
import { FILE_BALANCE } from "#shared/lib/balance/index.js";
import { h } from "#shared/lib/index.js";

/**
 * @typedef {import("#bo/widgets/effect-editor/model/form.js").EditForm} EditForm
 * @typedef {import("#bo/shared/lib/page.js").PageContext} PageContext
 */

const rowOf = (/** @type {PageContext} */ ctx) => cardRow(ctx.balance, ctx.route.params[0] ?? "");

/** @param {PageContext} ctx @returns {EditForm | null} */
// 편집 중인 양식. 아직 손대지 않았으면 카드의 지금 값으로 양식을 만듭니다.
function formOf(ctx) {
  const row = rowOf(ctx);
  if (!row) return null;
  ctx.ui.form ??= formFrom({ ...row.card, released: row.released });
  return ctx.ui.form;
}

/** @type {import("#bo/shared/lib/page.js").Page} */
// 카드 편집 화면: 입력(inputs)은 양식만 바꾸고, 저장(forms의 submit)에서 검사해 통과하면 패치에 반영합니다.
// 검사에 걸리면 저장하지 않고 첫 오류 칸으로 초점을 옮깁니다(ctx.focusAfterRender).
export const cardEditorPage = {
  title: (ctx) => {
    const row = rowOf(ctx);
    return row ? `${row.card.name} 카드 편집` : "찾을 수 없는 카드";
  },
  view(ctx) {
    const row = rowOf(ctx);
    if (!row) {
      return [
        pageTitle({ ko: "찾을 수 없는 카드", en: "Ø", lead: "아이디가 바뀌었거나 없는 카드입니다." }),
        h("a", { class: "btn btn--solid", href: "#/cards" }, "카드 목록으로"),
      ];
    }
    const { card, base } = row;
    const form = /** @type {EditForm} */ (formOf(ctx));
    /** @type {Record<string, string>} */
    const errors = ctx.ui.errors ?? {};
    const valid = Object.keys(validateForm(form)).length === 0;
    const preview = valid ? patchCard(base, { cost: Number(form.cost), effects: effectsOf(form) }) : null;
    const aspect = ASPECTS[card.aspect];

    return [
      h("p", null, h("a", { class: "text-link", href: "#/cards" }, "← 카드 목록")),
      pageTitle({ ko: `${card.name} 카드 편집`, en: card.nameEn || card.name }),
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
                cardArt(card, { sizes: "(max-width: 992px) 90vw, 420px", eager: true }),
                `${card.name}을(를) 그린 옛 그림`,
              ),
            ),
            tag(card.name, card.epithet),
          ),
          h(
            "dl",
            { class: "editor__facts" },
            h("dt", null, "아이디"),
            h("dd", null, h("code", null, card.id)),
            h("dt", null, "신화"),
            h("dd", null, pantheonName(card.pantheonSlug)),
            h("dt", null, "영역"),
            h("dd", null, card.domains.join(", ") || "—"),
            h("dt", null, "계열·종류"),
            h("dd", null, `${aspect ? `${aspect.mark} ${aspect.label}` : "—"} · ${TYPE_LABEL[card.type]}`),
            h("dt", null, "원래 값"),
            h("dd", null, `비용 ${base.cost} · ${RARITY_LABEL[base.rarity]} · ${describeCard(base).join(", ")}`),
          ),
        ),
        h(
          "form",
          { class: "editor__form", "data-form": "save", novalidate: true, "aria-labelledby": "card-form-title" },
          h(
            "section",
            { class: "panel" },
            h("h2", { class: "panel__title", id: "card-form-title" }, "수치와 출시"),
            h(
              "div",
              { class: "fields" },
              field({
                id: "f-cost",
                label: "비용(에너지)",
                value: form.cost,
                input: "form",
                error: errors["f-cost"],
                hint: "0~9",
                attrs: { inputmode: "numeric", "data-field": "cost", autocomplete: "off" },
              }),
              selectField({
                id: "f-rarity",
                label: "희귀도",
                value: form.rarity,
                input: "form",
                hint: "보상에 나오는 비율이 바뀝니다.",
                attrs: { "data-field": "rarity" },
                options: [
                  ["common", RARITY_LABEL.common],
                  ["rare", RARITY_LABEL.rare],
                  ["legend", RARITY_LABEL.legend],
                ],
              }),
              checkField({
                id: "f-released",
                label: "출시(게임에 나옴)",
                checked: form.released,
                input: "form",
                hint: "끄면 보상·도감·듀얼 덱에서 빠집니다. 이미 덱에 든 판은 그대로 이어 합니다.",
                attrs: { "data-field": "released" },
              }),
            ),
          ),
          h(
            "section",
            { class: "panel" },
            effectEditor({ form, errors, ops: CARD_OPS, input: "form", add: "add-effect", remove: "remove-effect" }),
            h(
              "div",
              { class: "preview", "aria-live": "off" },
              h("strong", null, "카드 앞면 미리 보기"),
              preview
                ? `비용 ${preview.cost} · ${describeCard(preview).join(", ")}`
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
      const draft = setPatch(ctx.draft, "cards", row.card.id, null);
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
      const errors = validateForm(form);
      const first = Object.keys(errors)[0];
      if (first) {
        ctx.focusAfterRender(`#${first}`);
        ctx.setUi({ errors, notice: `고칠 곳이 ${Object.keys(errors).length}군데 있습니다.` });
        return;
      }
      const { base } = row;
      const effects = effectsOf(form);
      /** @type {import("#shared/lib/balance/index.js").CardPatch} */
      const patch = {};
      // 원래 값과 다른 것만 남깁니다. 저장소 파일이 이미 고친 값은 덮어쓸 수 있게 늘 적습니다.
      const fromFile = FILE_BALANCE.cards[base.id] ?? {};
      if (Number(form.cost) !== base.cost || fromFile.cost !== undefined) patch.cost = Number(form.cost);
      if (form.rarity !== base.rarity || fromFile.rarity !== undefined)
        patch.rarity = /** @type {"common" | "rare" | "legend"} */ (form.rarity);
      if (!sameEffects(effects, normalizeEffects(base.effects)) || fromFile.effects !== undefined)
        patch.effects = effects;
      if (!form.released || fromFile.released === false) patch.released = form.released;
      ctx.ui.errors = {};
      ctx.ui.notice = "저장했습니다. 이 브라우저에서 게임을 새로 열면 반영됩니다.";
      ctx.commit(setPatch(ctx.draft, "cards", base.id, patch), "");
    },
  },
};
