import { cardRows } from "#bo/entities/catalog/index.js";
import { cardMetric, verdictOf } from "#bo/entities/metric/index.js";
import { count, percent } from "#bo/shared/lib/index.js";
import { meter, pageTitle, pager, selectField } from "#bo/shared/ui/index.js";
import { RARITY_LABEL } from "#entities/card/index.js";
import { h } from "#shared/lib/index.js";

const PAGE_SIZE = 30;

/** @type {Record<string, [string, (a: any, b: any) => number]>} */
// 정렬 기준 표: 이름 → [보이는 이름, 비교 함수]. 비교 함수는 a가 앞이면 음수, 뒤면 양수를 돌려줍니다.
const SORTS = {
  win: ["승률 높은 순", (a, b) => b.metric.winRate - a.metric.winRate],
  low: ["승률 낮은 순", (a, b) => a.metric.winRate - b.metric.winRate],
  pick: ["선택률 높은 순", (a, b) => b.metric.pickRate - a.metric.pickRate],
  power: ["비용당 몫 높은 순", (a, b) => b.metric.power - a.metric.power],
};

/**
 * 덱 밸런스 지표: 카드별 선택률·승률. 실제 기록이 없어 데모 시드로 만든 값이라는 것을 화면 첫머리에 밝힙니다.
 * @type {import("#bo/shared/lib/page.js").Page}
 */
// 지표 화면: 카드별 선택률·승률(데모 시드)과 강함·약함 표시
export const metricsPage = {
  title: () => "밸런스 지표",
  view(ctx) {
    const sort = ctx.ui.sort ?? "win";
    const verdict = ctx.ui.verdict ?? "all";
    const rarity = ctx.ui.rarity ?? "all";
    const all = cardRows(ctx.balance)
      .filter((row) => row.released)
      .map((row) => ({ ...row, metric: cardMetric(row.card) }));
    const rows = all
      .filter((row) => verdict === "all" || verdictOf(row.metric.winRate) === verdict)
      .filter((row) => rarity === "all" || row.card.rarity === rarity)
      .sort(SORTS[sort]?.[1] ?? SORTS.win[1]);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const page = Math.min(ctx.ui.page ?? 1, pages);
    const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const avgWin = all.reduce((sum, row) => sum + row.metric.winRate, 0) / Math.max(1, all.length);
    const strong = all.filter((row) => verdictOf(row.metric.winRate) === "강함").length;
    const weak = all.filter((row) => verdictOf(row.metric.winRate) === "약함").length;

    return [
      pageTitle({
        ko: "덱 밸런스 지표",
        en: "Balance",
        lead: "카드별 선택률(보상에 나왔을 때 고른 비율)과 그 카드를 넣은 판의 승률입니다.",
      }),
      h(
        "div",
        { class: "notice", style: { "margin-top": "0", "margin-bottom": "48px" } },
        h(
          "p",
          null,
          h("strong", null, "데모 시드 값입니다. "),
          "게임은 서버 없이 기록을 브라우저에만 두고, 판 기록에 고른 카드를 남기지 않습니다.",
        ),
        h(
          "p",
          null,
          "그래서 카드 아이디로 정한 시드와 카드의 지금 수치(비용당 효과의 몫)로 지표를 만듭니다. 카드를 고치면 지표도 따라 움직여, 편집의 방향을 가늠하는 데 씁니다.",
        ),
      ),
      h(
        "div",
        { class: "cards-grid" },
        h(
          "div",
          { class: "mini" },
          h("p", { class: "mini__title" }, percent(avgWin)),
          h("p", null, `출시 카드 ${count(all.length)}장의 평균 승률`),
        ),
        h(
          "div",
          { class: "mini" },
          h("p", { class: "mini__title" }, `${count(strong)}장`),
          h("p", null, "강함(승률 55% 이상)"),
        ),
        h(
          "div",
          { class: "mini" },
          h("p", { class: "mini__title" }, `${count(weak)}장`),
          h("p", null, "약함(승률 36% 이하)"),
        ),
      ),
      h(
        "section",
        { class: "section", "aria-labelledby": "metric-table-title" },
        h("h2", { class: "section__title", id: "metric-table-title" }, h("small", null, "카드별"), "Pick & Win"),
        h(
          "search",
          { class: "filters", "aria-label": "지표 거르기" },
          selectField({
            id: "metric-sort",
            label: "정렬",
            value: sort,
            input: "set",
            attrs: { "data-key-name": "sort" },
            options: /** @type {[string, string][]} */ (Object.entries(SORTS).map(([key, [label]]) => [key, label])),
          }),
          selectField({
            id: "metric-verdict",
            label: "판정",
            value: verdict,
            input: "set",
            attrs: { "data-key-name": "verdict" },
            options: [
              ["all", "모두"],
              ["강함", "강함"],
              ["보통", "보통"],
              ["약함", "약함"],
            ],
          }),
          selectField({
            id: "metric-rarity",
            label: "희귀도",
            value: rarity,
            input: "set",
            attrs: { "data-key-name": "rarity" },
            options: [
              ["all", "모두"],
              ["common", RARITY_LABEL.common],
              ["rare", RARITY_LABEL.rare],
              ["legend", RARITY_LABEL.legend],
            ],
          }),
        ),
        h(
          "p",
          { class: "count-line", role: "status", tabindex: "-1" },
          `${count(rows.length)}장 · ${page} / ${pages}쪽`,
        ),
        h(
          "div",
          { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "지표 표" },
          h(
            "table",
            { class: "table" },
            h("caption", { class: "sr-only" }, "카드별 선택률과 승률(데모 시드)"),
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", { scope: "col", class: "num" }, "순위"),
                h("th", { scope: "col" }, "카드"),
                h("th", { scope: "col" }, "희귀도"),
                h("th", { scope: "col", class: "num" }, "표본(판)"),
                h("th", { scope: "col" }, "선택률"),
                h("th", { scope: "col" }, "승률"),
                h("th", { scope: "col", class: "num" }, "비용당 몫"),
                h("th", { scope: "col" }, "판정"),
              ),
            ),
            h(
              "tbody",
              null,
              shown.map((row, i) =>
                h(
                  "tr",
                  { "data-key": row.card.id },
                  h("td", { class: "num" }, String((page - 1) * PAGE_SIZE + i + 1)),
                  h(
                    "th",
                    { scope: "row", class: "row-title" },
                    h("a", { href: `#/cards/${row.card.id}` }, row.card.name),
                    row.edited ? h("span", { class: "pill", style: { "margin-left": "8px" } }, "고침") : null,
                  ),
                  h("td", null, RARITY_LABEL[row.card.rarity]),
                  h("td", { class: "num" }, count(row.metric.offered)),
                  h("td", null, meter(row.metric.pickRate / 0.6, percent(row.metric.pickRate))),
                  h("td", null, meter(row.metric.winRate, percent(row.metric.winRate))),
                  h("td", { class: "num" }, row.metric.power.toFixed(2)),
                  h(
                    "td",
                    null,
                    h(
                      "span",
                      { class: ["pill", verdictOf(row.metric.winRate) === "강함" && "pill--dark"] },
                      verdictOf(row.metric.winRate),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        pager({ page, pages, action: "page", label: "지표 쪽" }),
      ),
    ];
  },
  inputs: {
    set(ctx, el) {
      ctx.setUi({ [/** @type {string} */ (el.dataset.keyName)]: el.value, page: 1 });
    },
  },
  actions: {
    page(ctx, el) {
      ctx.setUi({ page: Number(el.dataset.page) });
      ctx.focusAfterRender(".count-line");
    },
  },
};
