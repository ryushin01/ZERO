import { bossChoices, bossPool, enemyRows, fieldRows, REALMS } from "#bo/entities/catalog/index.js";
import { setBosses, setPatch } from "#bo/features/balance-draft/index.js";
import { button, pageTitle, statusNote } from "#bo/shared/ui/index.js";
import { describeField } from "#entities/battlefield/index.js";
import { h } from "#shared/lib/index.js";

/**
 * @typedef {import("#bo/shared/lib/page.js").PageContext} PageContext
 * @typedef {import("#shared/lib/balance/index.js").Balance} Balance
 */

// 괴물 등급의 한글 이름, 장 번호, 영역 이름 목록
const TIER_LABEL = { normal: "일반", elite: "정예", boss: "보스" };
const ACTS = /** @type {const} */ ([1, 2, 3]);
const REALM_KEYS = /** @type {const} */ (["sanctuary", "divine", "outer", "rift"]);

// 글자를 0 이상의 정수로. 정수가 아니면 null(정규식 ^\d+$ 는 "숫자만으로 된 글자")
const toInt = (/** @type {string} */ text) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

/**
 * 표 안의 작은 입력 칸(레이블은 화면 낭독기용으로 줄 이름까지 담음)
 * @param {{ id: string, label: string, value: string, error?: string, attrs?: Record<string, any> }} options
 */
const cellInput = ({ id, label, value, error, attrs = {} }) =>
  h(
    "div",
    { class: ["field", error && "field--error"] },
    h("label", { class: "sr-only", for: id }, label),
    h("input", {
      class: "field__input",
      id,
      value,
      inputmode: "numeric",
      autocomplete: "off",
      "aria-invalid": error ? "true" : null,
      "aria-describedby": error ? `${id}-error` : null,
      ...attrs,
    }),
    error ? h("p", { class: "field__error", id: `${id}-error` }, error) : null,
  );

/** @param {PageContext} ctx @param {string} key @param {string} fallback */
const draftValue = (ctx, key, fallback) => ctx.ui.values?.[key] ?? fallback;

/** @type {import("#bo/shared/lib/page.js").Page} */
// 세계 설정 화면: 전장의 효과 수치와 판에 나올지, 괴물의 체력, 장마다의 보스 후보를 고칩니다.
export const worldPage = {
  title: () => "전장·괴물·보스",
  view(ctx) {
    /** @type {Record<string, string>} */
    const errors = ctx.ui.errors ?? {};
    const fields = fieldRows(ctx.balance);
    const enemies = enemyRows(ctx.balance);
    return [
      pageTitle({
        ko: "전장·괴물·보스 설정",
        en: "World",
        lead: "성역·신역·아우터 유니버스의 전장 효과와 판에 나오는지, 괴물의 체력, 장마다 만날 보스 후보를 정합니다.",
      }),
      statusNote(ctx.ui.notice),

      h(
        "section",
        { class: "section", "aria-labelledby": "fields-title" },
        h("h2", { class: "section__title", id: "fields-title" }, h("small", null, "전장"), "Battlefields"),
        h(
          "form",
          { "data-form": "fields", novalidate: true },
          REALM_KEYS.map((realm) =>
            h(
              "div",
              {
                class: "table-wrap",
                style: { "margin-bottom": "32px" },
                "data-key": realm,
                tabindex: "0",
                role: "region",
                "aria-label": `${REALMS[realm].label} 전장 표`,
              },
              h(
                "table",
                { class: "table" },
                h("caption", null, `${REALMS[realm].label} · ${REALMS[realm].en}`),
                h(
                  "thead",
                  null,
                  h(
                    "tr",
                    null,
                    h("th", { scope: "col" }, "전장"),
                    h("th", { scope: "col" }, "효과"),
                    h("th", { scope: "col" }, "수치"),
                    h("th", { scope: "col" }, "판에 나옴"),
                  ),
                ),
                h(
                  "tbody",
                  null,
                  fields
                    .filter((row) => row.field.realm === realm)
                    .map(({ field, base, enabled }) => {
                      const valueKey = `field-${field.id}-value`;
                      const onKey = `field-${field.id}-on`;
                      const value = draftValue(ctx, valueKey, String(field.value));
                      const on = ctx.ui.values?.[onKey] ?? enabled;
                      const shown = toInt(value) ?? field.value;
                      return h(
                        "tr",
                        { "data-key": field.id },
                        h(
                          "th",
                          { scope: "row", class: "row-title" },
                          field.name,
                          h("span", { class: "row-sub", lang: "en" }, field.nameEn),
                        ),
                        h(
                          "td",
                          null,
                          describeField({ field: field.field, value: shown }),
                          shown !== base.value ? h("span", { class: "was" }, `원래 ${base.value}`) : null,
                        ),
                        h(
                          "td",
                          null,
                          cellInput({
                            id: valueKey,
                            label: `${field.name} 효과 수치`,
                            value,
                            error: errors[valueKey],
                            attrs: { "data-input": "value", "data-name": valueKey },
                          }),
                        ),
                        h(
                          "td",
                          null,
                          h(
                            "div",
                            { class: "check" },
                            h("input", {
                              class: "check__input",
                              type: "checkbox",
                              id: onKey,
                              checked: on,
                              "data-input": "value",
                              "data-name": onKey,
                            }),
                            h("label", { class: "sr-only", for: onKey }, `${field.name} ${"판에 나옴"}`),
                          ),
                        ),
                      );
                    }),
                ),
              ),
            ),
          ),
          h(
            "p",
            { class: "field__hint" },
            "한 영역의 전장을 모두 끄면 그 영역은 모든 전장을 씁니다(판을 만들 수 있게).",
          ),
          h("div", { class: "actions" }, button("전장 저장", { type: "submit" })),
        ),
      ),

      h(
        "section",
        { class: "section section--tint", "aria-labelledby": "enemies-title" },
        h("h2", { class: "section__title", id: "enemies-title" }, h("small", null, "괴물"), "Monsters"),
        h(
          "form",
          { "data-form": "enemies", novalidate: true },
          h(
            "div",
            { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "괴물 체력 표" },
            h(
              "table",
              { class: "table" },
              h("caption", { class: "sr-only" }, "괴물 체력"),
              h(
                "thead",
                null,
                h(
                  "tr",
                  null,
                  h("th", { scope: "col" }, "괴물"),
                  h("th", { scope: "col" }, "등급"),
                  h("th", { scope: "col", class: "num" }, "장"),
                  h("th", { scope: "col" }, "체력 최소"),
                  h("th", { scope: "col" }, "체력 최대"),
                ),
              ),
              h(
                "tbody",
                null,
                enemies.map(({ enemy, base }) => {
                  const minKey = `enemy-${enemy.id}-min`;
                  const maxKey = `enemy-${enemy.id}-max`;
                  return h(
                    "tr",
                    { "data-key": enemy.id },
                    h(
                      "th",
                      { scope: "row", class: "row-title" },
                      enemy.name,
                      h(
                        "span",
                        { class: "row-sub" },
                        `${enemy.origin}${enemy.hp[0] !== base.hp[0] || enemy.hp[1] !== base.hp[1] ? ` · 원래 ${base.hp[0]}~${base.hp[1]}` : ""}`,
                      ),
                    ),
                    h("td", null, TIER_LABEL[enemy.tier]),
                    h("td", { class: "num" }, String(enemy.act)),
                    h(
                      "td",
                      null,
                      cellInput({
                        id: minKey,
                        label: `${enemy.name} 체력 최소`,
                        value: draftValue(ctx, minKey, String(enemy.hp[0])),
                        error: errors[minKey],
                        attrs: { "data-input": "value", "data-name": minKey },
                      }),
                    ),
                    h(
                      "td",
                      null,
                      cellInput({
                        id: maxKey,
                        label: `${enemy.name} 체력 최대`,
                        value: draftValue(ctx, maxKey, String(enemy.hp[1])),
                        error: errors[maxKey],
                        attrs: { "data-input": "value", "data-name": maxKey },
                      }),
                    ),
                  );
                }),
              ),
            ),
          ),
          h("div", { class: "actions" }, button("괴물 체력 저장", { type: "submit" })),
        ),
      ),

      h(
        "section",
        { class: "section", "aria-labelledby": "bosses-title" },
        h("h2", { class: "section__title", id: "bosses-title" }, h("small", null, "장마다 만날 보스 후보"), "Bosses"),
        h(
          "form",
          { "data-form": "bosses", novalidate: true },
          h(
            "div",
            { class: "boss-picks" },
            ACTS.map((act) => {
              const pool = bossPool(ctx.balance, act).flat();
              const errorId = `boss-${act}-error`;
              return h(
                "fieldset",
                {
                  "data-key": `act-${act}`,
                  "aria-describedby": errors[errorId] ? errorId : null,
                },
                h("legend", null, `${act}장 보스`),
                bossChoices(act).map((enemy) => {
                  const key = `boss-${act}-${enemy.id}`;
                  return h(
                    "div",
                    { class: "check" },
                    h("input", {
                      class: "check__input",
                      type: "checkbox",
                      id: key,
                      checked: ctx.ui.values?.[key] ?? pool.includes(enemy.id),
                      "data-input": "value",
                      "data-name": key,
                      "aria-invalid": errors[errorId] ? "true" : null,
                    }),
                    h(
                      "label",
                      { class: "check__label", for: key },
                      `${enemy.name} (체력 ${enemy.hp[0]}~${enemy.hp[1]})`,
                    ),
                  );
                }),
                errors[errorId] ? h("p", { class: "field__error", id: errorId }, errors[errorId]) : null,
              );
            }),
          ),
          h(
            "p",
            { class: "field__hint" },
            "같은 오늘의 신화는 같은 보스를 만납니다(판의 시드로 후보 가운데 하나를 고름).",
          ),
          h("div", { class: "actions" }, button("보스 후보 저장", { type: "submit" })),
        ),
      ),
    ];
  },
  inputs: {
    value(ctx, el) {
      const value = el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : el.value;
      ctx.setUi({ values: { ...ctx.ui.values, [/** @type {string} */ (el.dataset.name)]: value }, notice: "" });
    },
  },
  forms: {
    fields(ctx) {
      /** @type {Record<string, string>} */
      const errors = {};
      let draft = ctx.draft;
      for (const { field, base, enabled } of fieldRows(ctx.balance)) {
        const valueKey = `field-${field.id}-value`;
        const value = toInt(draftValue(ctx, valueKey, String(field.value)));
        if (value === null || value > 99) {
          errors[valueKey] = "0~99 사이의 정수";
          continue;
        }
        const on = ctx.ui.values?.[`field-${field.id}-on`] ?? enabled;
        /** @type {import("#shared/lib/balance/index.js").BattlefieldPatch} */
        const patch = {};
        if (value !== base.value) patch.value = value;
        if (!on) patch.enabled = false;
        draft = setPatch(draft, "battlefields", field.id, patch);
      }
      finish(ctx, errors, draft, "전장 설정을 저장했습니다.");
    },
    enemies(ctx) {
      /** @type {Record<string, string>} */
      const errors = {};
      let draft = ctx.draft;
      for (const { enemy, base } of enemyRows(ctx.balance)) {
        const minKey = `enemy-${enemy.id}-min`;
        const maxKey = `enemy-${enemy.id}-max`;
        const min = toInt(draftValue(ctx, minKey, String(enemy.hp[0])));
        const max = toInt(draftValue(ctx, maxKey, String(enemy.hp[1])));
        if (min === null || min < 1 || min > 9999) errors[minKey] = "1~9999 사이의 정수";
        if (max === null || max < 1 || max > 9999) errors[maxKey] = "1~9999 사이의 정수";
        else if (min !== null && min > max) errors[maxKey] = "최소보다 크거나 같아야 합니다";
        if (errors[minKey] || errors[maxKey] || min === null || max === null) continue;
        const same = min === base.hp[0] && max === base.hp[1];
        draft = setPatch(draft, "enemies", enemy.id, same ? null : { hp: [min, max] });
      }
      finish(ctx, errors, draft, "괴물 체력을 저장했습니다.");
    },
    bosses(ctx) {
      /** @type {Record<string, string>} */
      const errors = {};
      let draft = ctx.draft;
      for (const act of ACTS) {
        const pool = bossPool(ctx.balance, act).flat();
        const choices = bossChoices(act);
        const picked = choices
          .filter((enemy) => ctx.ui.values?.[`boss-${act}-${enemy.id}`] ?? pool.includes(enemy.id))
          .map((enemy) => enemy.id);
        if (!picked.length) {
          errors[`boss-${act}-error`] = `${act}장 보스를 하나 이상 골라 주세요.`;
          continue;
        }
        const all = picked.length === choices.length;
        draft = setBosses(draft, act, all ? null : picked);
      }
      const first = Object.keys(errors)[0];
      if (first) {
        const act = first.split("-")[1];
        ctx.focusAfterRender(`#boss-${act}-${bossChoices(/** @type {1|2|3} */ (Number(act)))[0]?.id}`);
      }
      finish(ctx, errors, draft, "보스 후보를 저장했습니다.", Boolean(first));
    },
  },
};

/**
 * 저장을 마칩니다. 오류가 있으면 저장하지 않고 첫 오류 칸으로 초점을 옮깁니다.
 * @param {PageContext} ctx @param {Record<string, string>} errors @param {Balance} draft @param {string} message
 * @param {boolean} [focused] 이미 초점을 정했는지
 */
// 저장 마무리: 오류가 있으면 오류를 보이고 첫 오류 칸으로 초점을, 없으면 패치를 반영하고 안내합니다.
function finish(ctx, errors, draft, message, focused = false) {
  const keys = Object.keys(errors);
  if (keys.length) {
    if (!focused) ctx.focusAfterRender(`#${keys[0]}`);
    ctx.setUi({ errors, notice: `고칠 곳이 ${keys.length}군데 있습니다.` });
    return;
  }
  ctx.ui.errors = {};
  ctx.ui.values = {};
  ctx.ui.notice = `${message} 이 브라우저에서 게임을 새로 열면 반영됩니다.`;
  ctx.commit(draft, "");
}
