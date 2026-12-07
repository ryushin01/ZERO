import { ARMAMENT_TOTAL, armamentRows, pantheonName } from "#bo/entities/catalog/index.js";
import { setPatch } from "#bo/features/balance-draft/index.js";
import { count } from "#bo/shared/lib/index.js";
import { field, pageTitle, pager, picture, selectField } from "#bo/shared/ui/index.js";
import { armamentArt, describeArmament } from "#entities/armament/index.js";
import { FILE_BALANCE } from "#shared/lib/balance/index.js";
import { h } from "#shared/lib/index.js";

// 한 쪽에 보일 줄 수
const PAGE_SIZE = 30;

/** 쉬는 턴을 글로 (99는 전투마다 한 번) @param {number} turns */
export const cooldownText = (turns) => (turns >= 99 ? "전투마다 한 번" : `${turns}턴`);

/**
 * @param {import("#bo/entities/catalog/index.js").ArmamentRow[]} rows
 * @param {{ q: string, status: string }} filter
 */
export function filterArmaments(rows, { q, status }) {
  const query = q.trim().toLowerCase();
  return rows.filter(({ arm, released, edited }) => {
    if (status === "released" && !released) return false;
    if (status === "hidden" && released) return false;
    if (status === "edited" && !edited) return false;
    if (!query) return true;
    return [arm.name, arm.nameEn ?? "", arm.id, arm.owner].some((text) => text.toLowerCase().includes(query));
  });
}

/** @type {import("#bo/shared/lib/page.js").Page} */
// 무구 목록 화면(카드 목록과 같은 구성)
export const armamentsPage = {
  title: () => "무구",
  view(ctx) {
    const filter = { q: ctx.ui.q ?? "", status: ctx.ui.status ?? "all" };
    const rows = filterArmaments(armamentRows(ctx.balance), filter);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const page = Math.min(ctx.ui.page ?? 1, pages);
    const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    return [
      pageTitle({
        ko: "무구 관리",
        en: "Armaments",
        lead: `신화 무구 ${count(ARMAMENT_TOTAL)}점의 에너지·쉬는 턴·효과를 고칩니다. 숨긴 무구는 보상과 길잡이 무구로 나오지 않습니다.`,
      }),
      h(
        "search",
        { class: "filters", "aria-label": "무구 찾기" },
        field({
          id: "arm-q",
          label: "이름·주인·아이디로 찾기",
          value: filter.q,
          type: "search",
          input: "filter",
          attrs: { "data-filter": "q", autocomplete: "off" },
        }),
        selectField({
          id: "arm-status",
          label: "상태",
          value: filter.status,
          input: "filter",
          attrs: { "data-filter": "status" },
          options: [
            ["all", "모두"],
            ["released", "출시"],
            ["hidden", "숨김"],
            ["edited", "고친 무구"],
          ],
        }),
      ),
      h("p", { class: "count-line", role: "status", tabindex: "-1" }, `${count(rows.length)}점 · ${page} / ${pages}쪽`),
      h(
        "div",
        { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "무구 목록 표" },
        h(
          "table",
          { class: "table" },
          h("caption", { class: "sr-only" }, "무구 목록"),
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", { scope: "col" }, h("span", { class: "sr-only" }, "그림")),
              h("th", { scope: "col" }, "이름"),
              h("th", { scope: "col" }, "주인·신화"),
              h("th", { scope: "col", class: "num" }, "에너지"),
              h("th", { scope: "col", class: "num" }, "쉬는 턴"),
              h("th", { scope: "col" }, "효과"),
              h("th", { scope: "col" }, "상태"),
            ),
          ),
          h(
            "tbody",
            null,
            shown.map(({ arm, base, released, edited }) =>
              h(
                "tr",
                { "data-key": arm.id },
                h("td", null, picture(armamentArt(arm, { sizes: "48px" }), "", "thumb")),
                h(
                  "th",
                  { scope: "row", class: "row-title" },
                  h("a", { href: `#/armaments/${arm.id}` }, arm.name),
                  edited ? h("span", { class: "pill", style: { "margin-left": "8px" } }, "고침") : null,
                  arm.nameEn ? h("span", { class: "row-sub", lang: "en" }, arm.nameEn) : null,
                ),
                h("td", null, `${arm.owner} · ${pantheonName(arm.pantheon)}`),
                h("td", { class: ["num", arm.cost !== base.cost && "changed"] }, String(arm.cost)),
                h("td", { class: ["num", arm.cooldown !== base.cooldown && "changed"] }, cooldownText(arm.cooldown)),
                h("td", null, describeArmament(arm).join(", ")),
                h(
                  "td",
                  null,
                  h(
                    "button",
                    {
                      type: "button",
                      class: ["pill", released ? "pill--dark" : null],
                      "data-action": "toggle",
                      "data-id": arm.id,
                      "aria-pressed": released ? "true" : "false",
                      "aria-label": `${arm.name} 출시`,
                      style: { "min-height": "28px", cursor: "pointer" },
                    },
                    released ? "출시" : "숨김",
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
      pager({ page, pages, action: "page", label: "무구 목록 쪽" }),
    ];
  },
  inputs: {
    filter(ctx, el) {
      ctx.setUi({ [/** @type {string} */ (el.dataset.filter)]: el.value, page: 1 });
    },
  },
  actions: {
    page(ctx, el) {
      ctx.setUi({ page: Number(el.dataset.page) });
      ctx.focusAfterRender(".count-line");
    },
    toggle(ctx, el) {
      const id = /** @type {string} */ (el.dataset.id);
      const released = ctx.balance.armaments[id]?.released === false;
      const patch = { ...ctx.draft.armaments[id], released };
      if (released && FILE_BALANCE.armaments[id]?.released !== false) delete patch.released;
      ctx.commit(setPatch(ctx.draft, "armaments", id, patch), released ? "무구를 출시했습니다." : "무구를 숨겼습니다.");
    },
  },
};
