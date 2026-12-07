import { CARD_PANTHEONS, CARD_TOTAL, cardRows, pantheonName } from "#bo/entities/catalog/index.js";
import { setPatch } from "#bo/features/balance-draft/index.js";
import { count } from "#bo/shared/lib/index.js";
import { field, pageTitle, pager, picture, selectField } from "#bo/shared/ui/index.js";
import { ASPECTS, cardArt, describeCard, RARITY_LABEL } from "#entities/card/index.js";
import { FILE_BALANCE } from "#shared/lib/balance/index.js";
import { h } from "#shared/lib/index.js";

// 한 쪽에 보일 줄 수. 475장을 한꺼번에 그리지 않고 쪽으로 나눕니다.
const PAGE_SIZE = 30;

/**
 * @typedef {import("#bo/entities/catalog/index.js").CardRow} CardRow
 * @typedef {{ q: string, rarity: string, aspect: string, pantheon: string, status: string }} CardFilter
 */

/** @param {Record<string, any>} ui @returns {CardFilter} */
const filterOf = (ui) => ({
  q: ui.q ?? "",
  rarity: ui.rarity ?? "all",
  aspect: ui.aspect ?? "all",
  pantheon: ui.pantheon ?? "all",
  status: ui.status ?? "all",
});

/**
 * 이름(한·영)·아이디·영역으로 찾고, 희귀도·속성·계열·상태로 거릅니다.
 * @param {CardRow[]} rows @param {CardFilter} filter
 */
// 거르기는 순수 함수로 떼어 단위 테스트합니다.
export function filterCards(rows, { q, rarity, aspect, pantheon, status }) {
  const query = q.trim().toLowerCase();
  return rows.filter(({ card, released, edited }) => {
    if (rarity !== "all" && card.rarity !== rarity) return false;
    if (aspect !== "all" && card.aspect !== aspect) return false;
    if (pantheon !== "all" && card.pantheonSlug !== pantheon) return false;
    if (status === "released" && !released) return false;
    if (status === "hidden" && released) return false;
    if (status === "edited" && !edited) return false;
    if (!query) return true;
    return [card.name, card.nameEn, card.id, card.epithet, ...card.domains].some((text) =>
      text.toLowerCase().includes(query),
    );
  });
}

/** @type {import("#bo/shared/lib/page.js").Page} */
// 카드 목록 화면: 거르기 칸, 결과 수 안내(role="status"), 표, 쪽 넘기기
export const cardsPage = {
  title: () => "카드",
  view(ctx) {
    const filter = filterOf(ctx.ui);
    const all = cardRows(ctx.balance);
    const rows = filterCards(all, filter);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const page = Math.min(ctx.ui.page ?? 1, pages);
    const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    return [
      pageTitle({
        ko: "카드 관리",
        en: "Cards",
        lead: `Ark의 신·영웅·괴물 ${count(CARD_TOTAL)}명이 카드입니다. 비용·희귀도·효과를 고치고, 숨긴 카드는 보상·도감·듀얼 덱에 나오지 않습니다.`,
      }),
      h(
        "search",
        { class: "filters", "aria-label": "카드 찾기" },
        field({
          id: "card-q",
          label: "이름·아이디·영역으로 찾기",
          value: filter.q,
          type: "search",
          input: "filter",
          attrs: { "data-filter": "q", autocomplete: "off" },
        }),
        selectField({
          id: "card-rarity",
          label: "희귀도",
          value: filter.rarity,
          input: "filter",
          attrs: { "data-filter": "rarity" },
          options: [
            ["all", "모두"],
            ["common", RARITY_LABEL.common],
            ["rare", RARITY_LABEL.rare],
            ["legend", RARITY_LABEL.legend],
          ],
        }),
        selectField({
          id: "card-aspect",
          label: "속성",
          value: filter.aspect,
          input: "filter",
          attrs: { "data-filter": "aspect" },
          options: [
            ["all", "모두"],
            .../** @type {[string, string][]} */ (
              Object.entries(ASPECTS).map(([key, a]) => [key, `${a.mark} ${a.label}`])
            ),
          ],
        }),
        selectField({
          id: "card-pantheon",
          label: "신화 계열",
          value: filter.pantheon,
          input: "filter",
          attrs: { "data-filter": "pantheon" },
          options: [
            ["all", "모두"],
            .../** @type {[string, string][]} */ (CARD_PANTHEONS.map((p) => [p.slug, p.name])),
          ],
        }),
        selectField({
          id: "card-status",
          label: "상태",
          value: filter.status,
          input: "filter",
          attrs: { "data-filter": "status" },
          options: [
            ["all", "모두"],
            ["released", "출시"],
            ["hidden", "숨김"],
            ["edited", "고친 카드"],
          ],
        }),
      ),
      h("p", { class: "count-line", role: "status", tabindex: "-1" }, `${count(rows.length)}장 · ${page} / ${pages}쪽`),
      h(
        "div",
        { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "카드 목록 표" },
        h(
          "table",
          { class: "table" },
          h("caption", { class: "sr-only" }, "카드 목록"),
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", { scope: "col" }, h("span", { class: "sr-only" }, "그림")),
              h("th", { scope: "col" }, "이름"),
              h("th", { scope: "col" }, "계열"),
              h("th", { scope: "col" }, "희귀도"),
              h("th", { scope: "col", class: "num" }, "비용"),
              h("th", { scope: "col" }, "효과"),
              h("th", { scope: "col" }, "상태"),
            ),
          ),
          h(
            "tbody",
            null,
            shown.map(({ card, base, released, edited }) =>
              h(
                "tr",
                { "data-key": card.id },
                h("td", null, picture(cardArt(card, { sizes: "48px" }), "", "thumb")),
                h(
                  "th",
                  { scope: "row", class: "row-title" },
                  h("a", { href: `#/cards/${card.id}` }, card.name),
                  edited ? h("span", { class: "pill", style: { "margin-left": "8px" } }, "고침") : null,
                  h("span", { class: "row-sub", lang: "en" }, card.nameEn),
                ),
                h("td", null, pantheonName(card.pantheonSlug)),
                h("td", { class: card.rarity !== base.rarity ? "changed" : null }, RARITY_LABEL[card.rarity]),
                h("td", { class: ["num", card.cost !== base.cost && "changed"] }, String(card.cost)),
                h("td", null, describeCard(card).join(", ")),
                h(
                  "td",
                  null,
                  h(
                    "button",
                    {
                      type: "button",
                      class: ["pill", released ? "pill--dark" : null],
                      "data-action": "toggle",
                      "data-id": card.id,
                      "aria-pressed": released ? "true" : "false",
                      "aria-label": `${card.name} 출시`,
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
      pager({ page, pages, action: "page", label: "카드 목록 쪽" }),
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
      const released = ctx.balance.cards[id]?.released === false;
      const patch = { ...ctx.draft.cards[id], released };
      // 저장소 파일이 숨기지 않은 카드를 다시 출시하면 패치에서 지웁니다(원래 값).
      if (released && FILE_BALANCE.cards[id]?.released !== false) delete patch.released;
      ctx.commit(setPatch(ctx.draft, "cards", id, patch), released ? "카드를 출시했습니다." : "카드를 숨겼습니다.");
    },
  },
};
