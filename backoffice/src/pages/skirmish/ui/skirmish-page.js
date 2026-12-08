import { setPatch } from "#bo/features/balance-draft/index.js";
import { percent } from "#bo/shared/lib/index.js";
import { button, field, pageTitle, statusNote } from "#bo/shared/ui/index.js";
import { SKIRMISH_DEFAULTS, STORAGE_KEYS } from "#shared/config/index.js";
import { h, storage } from "#shared/lib/index.js";

/**
 * 피규어 게임 설정: 종류별 기본 능력치, 독려·권능의 신앙, 군단의 신위 한도를 고치고(밸런스 패치의 skirmish 묶음),
 * 이 기기에서 끝낸 피규어 게임의 판 수와 이긴 비율을 봅니다(게임이 zero:skirmish-stats에 쌓음).
 * 고친 값은 게임이 처음 읽힐 때 적용되므로, 게임 탭은 새로 고쳐야 바뀝니다.
 */

/** 고칠 수 있는 항목: [항목, 칸, 이름, 최소, 최대] */
const ROWS = /** @type {[string, string, string, number, number][]} */ ([
  ...["god", "hero", "monster", "other", "ryushin", "phoenix"].flatMap((kind) =>
    /** @type {[string, string, number, number][]} */ ([
      ["hp", "체력", 1, kind === "ryushin" || kind === "phoenix" ? 60 : 30],
      ["atk", "공격 주사위", 0, 9],
      ["def", "방어 주사위", 0, 9],
      ["move", "이동", 1, 6],
    ]).map(
      ([key, label, min, max]) =>
        /** @type {[string, string, string, number, number]} */ ([kind, key, label, min, max]),
    ),
  ),
  ["faith", "rally", "독려에 드는 신앙", 0, 6],
  ["faith", "power", "권능에 드는 신앙", 0, 6],
  ["army", "points", "군단의 신위 한도", 10, 60],
]);
const GROUP_LABEL = /** @type {Record<string, string>} */ ({
  god: "신",
  hero: "영웅",
  monster: "괴물(우리 편)",
  other: "정령 등",
  ryushin: "유신(혼자 싸우는 절대자)",
  phoenix: "불사조의 군주(유신의 소환수)",
  faith: "신앙",
  army: "군단",
});
const RESULT_LABEL = /** @type {Record<string, string>} */ ({
  "expedition:hunt": "원정 · 괴물 사냥",
  "expedition:hold": "원정 · 서가 지키기",
  "expedition:recover": "원정 · 기록 회수",
  "versus:duel": "2인 대전(플레이어 1의 승리)",
});

/** 기본값 @param {string} group @param {string} key @returns {number} */
const baseOf = (group, key) =>
  /** @type {any} */ (group in SKIRMISH_DEFAULTS.kinds ? SKIRMISH_DEFAULTS.kinds : SKIRMISH_DEFAULTS)[group][key];
/** 지금 값(패치가 있으면 패치) @param {import("#bo/shared/lib/page.js").PageContext} ctx @param {string} group @param {string} key */
const valueOf = (ctx, group, key) =>
  ctx.balance.skirmish?.[group]?.[/** @type {keyof import("#shared/lib/balance/index.js").SkirmishPatch} */ (key)] ??
  baseOf(group, key);
const idOf = (/** @type {string} */ group, /** @type {string} */ key) => `sk-${group}-${key}`;

/** 이 기기의 판 결과 */
function readResults() {
  const saved = storage.read(STORAGE_KEYS.skirmishStats, {});
  return saved && typeof saved === "object"
    ? /** @type {Record<string, { played: number, won: number }>} */ (saved)
    : {};
}

/** @type {import("#bo/shared/lib/page.js").Page} */
export const skirmishPage = {
  title: () => "피규어 게임 설정",
  view(ctx) {
    /** @type {Record<string, string>} */
    const texts = ctx.ui.texts ?? {};
    /** @type {Record<string, string>} */
    const errors = ctx.ui.errors ?? {};
    const results = Object.entries(readResults()).filter(([key]) => RESULT_LABEL[key]);
    const groups = [...new Set(ROWS.map(([group]) => group))];
    return [
      pageTitle({
        ko: "피규어 게임 설정",
        en: "Skirmish",
        lead: "피규어 게임의 종류별 기본 능력치와 신앙·군단 수치를 고칩니다. 저장하면 이 브라우저의 게임에 바로 쓰이고(게임 탭을 새로 고침), 데이터 화면에서 내보내 저장소에 반영합니다.",
      }),
      statusNote(ctx.ui.notice),
      h(
        "section",
        { class: "section", "aria-labelledby": "sk-results-title" },
        h(
          "h2",
          { class: "section__title", id: "sk-results-title" },
          h("small", null, "이 기기의 실제 기록"),
          "Results",
        ),
        results.length
          ? h(
              "ul",
              { class: "mini__list" },
              results.map(([key, r]) =>
                h(
                  "li",
                  null,
                  `${RESULT_LABEL[key]}: ${r.played}판 · 승리 ${r.won} (${percent(r.won / Math.max(1, r.played))})`,
                ),
              ),
            )
          : h("p", { class: "row-sub" }, "이 기기에서 끝낸 피규어 게임이 아직 없습니다."),
      ),
      h(
        "form",
        { "data-form": "save", novalidate: true },
        groups.map((group) =>
          h(
            "fieldset",
            { class: "mini", "data-key": group, style: { "margin-bottom": "16px" } },
            h("legend", { class: "mini__title" }, GROUP_LABEL[group]),
            ROWS.filter(([g]) => g === group).map(([, key, label, min, max]) => {
              const id = idOf(group, key);
              const base = baseOf(group, key);
              return field({
                id,
                label: `${GROUP_LABEL[group]} ${label}`,
                value: texts[id] ?? String(valueOf(ctx, group, key)),
                input: "num",
                error: errors[id],
                hint: `${min}~${max}, 기본 ${base}`,
                attrs: { inputmode: "numeric", autocomplete: "off" },
              });
            }),
          ),
        ),
        h(
          "div",
          { class: "actions" },
          button("저장", { type: "submit" }),
          button("기본값으로", { action: "reset", kind: "line" }),
        ),
      ),
    ];
  },
  inputs: {
    num(ctx, el) {
      ctx.setUi({ texts: { ...ctx.ui.texts, [el.id]: el.value } });
    },
  },
  actions: {
    reset(ctx) {
      let draft = ctx.draft;
      for (const group of new Set(ROWS.map(([g]) => g))) draft = setPatch(draft, "skirmish", group, null);
      ctx.ui.texts = {};
      ctx.ui.errors = {};
      ctx.ui.notice = "피규어 게임 수치를 기본값으로 되돌렸습니다.";
      ctx.commit(draft, "");
    },
  },
  forms: {
    save(ctx) {
      /** @type {Record<string, string>} */
      const errors = {};
      /** @type {Record<string, Record<string, number>>} */
      const patches = {};
      for (const [group, key, label, min, max] of ROWS) {
        const id = idOf(group, key);
        const text = (ctx.ui.texts?.[id] ?? String(valueOf(ctx, group, key))).trim();
        const value = /^\d+$/.test(text) ? Number(text) : NaN;
        if (!Number.isInteger(value) || value < min || value > max) {
          errors[id] = `${GROUP_LABEL[group]} ${label}은 ${min}에서 ${max} 사이의 정수로 적어 주세요.`;
          continue;
        }
        // 기본값과 다른 칸만 패치에 남깁니다.
        if (value !== baseOf(group, key)) patches[group] = { ...patches[group], [key]: value };
      }
      const first = Object.keys(errors)[0];
      if (first) {
        ctx.focusAfterRender(`#${first}`);
        ctx.setUi({ errors, notice: "" });
        return;
      }
      let draft = ctx.draft;
      for (const group of new Set(ROWS.map(([g]) => g)))
        draft = setPatch(draft, "skirmish", group, patches[group] ?? null);
      ctx.ui.errors = {};
      ctx.ui.notice = "피규어 게임 수치를 저장했습니다. 게임 탭을 새로 고치면 바뀝니다.";
      ctx.commit(draft, "");
    },
  },
};
