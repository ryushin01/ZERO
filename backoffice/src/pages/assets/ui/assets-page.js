import { count } from "#bo/shared/lib/index.js";
import { field, pageTitle, pager, picture, selectField } from "#bo/shared/ui/index.js";
import { h } from "#shared/lib/index.js";

import { ART_KINDS, artRows, artSummary, modelStatus, thumbOf } from "../model/status.js";

/** @typedef {import("../model/status.js").ArtRow} ArtRow */

/** 대상 찾기 표의 한 쪽 줄 수 */
const PAGE_SIZE = 30;

/** 그림 출처의 화면 글 */
const SOURCE_LABEL = { custom: "교체 그림", default: "기본 그림", none: "그림 없음" };

/** 대상 키 → art/custom에 넣을 파일 이름(확장자는 png·jpg·webp 가운데 하나) @param {string} key */
const fileNameOf = (key) => `${key.replace(":", "-")}.png`;

/**
 * 표 하나. 머리글과 줄을 받아, 좁은 화면에서는 가로로 밀어 볼 수 있는 영역에 넣습니다.
 * @param {string} label 표의 이름(화면 낭독기) @param {string[]} heads @param {Node[]} rows
 */
const table = (label, heads, rows) =>
  h(
    "div",
    { class: "table-wrap", tabindex: "0", role: "region", "aria-label": `${label} 표` },
    h(
      "table",
      { class: "table" },
      h("caption", { class: "sr-only" }, label),
      h(
        "thead",
        null,
        h(
          "tr",
          null,
          heads.map((text) => h("th", { scope: "col" }, text)),
        ),
      ),
      h("tbody", null, rows),
    ),
  );

/** 그림 종류별 요약 표 @param {ReturnType<typeof artSummary>} summary */
const summaryTable = (summary) =>
  table(
    "그림 종류별 현황",
    ["종류", "대상", "교체 그림", "기본 그림", "그림 없음"],
    summary.map((s) =>
      h(
        "tr",
        { "data-key": s.kind },
        h("th", { scope: "row" }, s.label),
        h("td", { class: "num" }, count(s.total)),
        h("td", { class: "num" }, count(s.custom)),
        h("td", { class: "num" }, count(s.fallback)),
        h("td", { class: "num" }, count(s.missing)),
      ),
    ),
  );

/**
 * 대상 찾기: 종류·이름으로 걸러 art/custom에 넣을 파일 이름을 보여 줍니다.
 * @param {Record<string, any>} ui @param {ArtRow[]} rows
 */
function finder(ui, rows) {
  const kind = ui.artKind ?? "figure";
  const q = String(ui.artQ ?? "").trim();
  const found = rows.filter(
    (row) => (kind === "all" || row.kind === kind) && (!q || row.name.includes(q) || row.key.includes(q)),
  );
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const page = Math.min(ui.artPage ?? 1, pages);
  const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return [
    h(
      "search",
      { class: "filters", "aria-label": "그림 대상 찾기" },
      field({
        id: "art-q",
        label: "이름·아이디로 찾기",
        value: q,
        type: "search",
        input: "filter",
        attrs: { "data-filter": "artQ", autocomplete: "off" },
      }),
      selectField({
        id: "art-kind",
        label: "종류",
        value: kind,
        input: "filter",
        attrs: { "data-filter": "artKind" },
        options: [
          ["all", "모두"],
          ...ART_KINDS.map(([value, label]) => /** @type {[string, string]} */ ([value, label])),
        ],
      }),
    ),
    h("p", { class: "count-line", role: "status", tabindex: "-1" }, `${count(found.length)}개 · ${page} / ${pages}쪽`),
    table(
      "그림 대상",
      ["그림", "대상", "넣을 파일 이름", "지금 그림"],
      shown.map((row) => {
        const thumb = thumbOf(row);
        return h(
          "tr",
          { "data-key": row.key },
          // 장식 그림(alt="")이라 이름은 다음 칸이 읽힙니다. 그림이 없으면 빈 칸입니다.
          h("td", null, thumb ? picture(thumb, "", "thumb") : null),
          h("th", { scope: "row", class: "row-title" }, row.name),
          h("td", null, h("code", null, `art/custom/${fileNameOf(row.key)}`)),
          h(
            "td",
            null,
            h("span", { class: ["pill", row.source === "custom" && "pill--dark"] }, SOURCE_LABEL[row.source ?? "none"]),
          ),
        );
      }),
    ),
    pager({ page, pages, action: "page", label: "그림 대상 쪽" }),
  ];
}

/**
 * 모델이 있는 것만 보이는 표(인물·괴물). 하나도 없으면 안내 글.
 * @param {string} label @param {{ id: string, name: string, file: string }[]} list @param {string} folder
 */
const modelTable = (label, list, folder) =>
  list.length
    ? table(
        label,
        ["대상", "아이디", "파일"],
        list.map((item) =>
          h(
            "tr",
            { "data-key": item.id },
            h("th", { scope: "row" }, item.name),
            h("td", null, h("code", null, item.id)),
            h("td", null, h("code", null, `${folder}/${item.file}`)),
          ),
        ),
      )
    : h("p", null, `아직 없습니다. ${folder}/<아이디>/ 폴더에 glTF(.glb)를 넣으면 여기에 나옵니다.`);

/** @type {import("#bo/shared/lib/page.js").Page} */
// 교체 현황 화면: 지금 배포본이 쓰는 교체 그림·3D 모델과, 그림을 바꿀 때 넣을 파일 이름(읽기 전용)
export const assetsPage = {
  title: () => "교체 현황",
  view(ctx) {
    const rows = artRows();
    const summary = artSummary(rows);
    const replaced = rows.filter((row) => row.source === "custom");
    const missing = rows.filter((row) => row.source === null);
    const models = modelStatus();
    return [
      pageTitle({
        ko: "그림·모델 교체 현황",
        en: "Assets",
        lead: "리소스 파일을 정해진 폴더에 넣고 배포하면 코드를 고치지 않아도 게임에 반영됩니다. 이 화면은 지금 배포본이 쓰는 교체 그림·모델을 보여 주며, 여기서 바꾸지는 않습니다. 자세한 규칙은 저장소의 docs/assets.md에 있습니다.",
      }),
      h(
        "section",
        { class: "section", "aria-labelledby": "art-title" },
        h("h2", { class: "section__title", id: "art-title" }, h("small", null, "덱빌딩 그림"), "Illustrations"),
        summaryTable(summary),
        h("h3", { class: "panel__title" }, `교체한 그림 ${count(replaced.length)}점`),
        replaced.length
          ? table(
              "교체한 그림",
              ["대상", "원본 파일"],
              replaced.map((row) =>
                h(
                  "tr",
                  { "data-key": row.key },
                  h("th", { scope: "row" }, row.name),
                  h("td", null, h("code", null, `art/custom/${row.key.replace(":", "-")}.*`)),
                ),
              ),
            )
          : h(
              "p",
              null,
              "아직 없습니다. 아래 「대상 찾기」에서 파일 이름을 확인해 art/custom/에 넣으면 여기에 나옵니다.",
            ),
        missing.length
          ? [
              h("h3", { class: "panel__title" }, `그림이 없는 대상 ${count(missing.length)}개`),
              h("p", null, "그림이 없는 카드는 서가 그림으로 대신 보입니다. 교체 그림을 넣으면 바로 채워집니다."),
              h(
                "ul",
                { class: "lead" },
                missing.map((row) => h("li", { "data-key": row.key }, `${row.name} (${row.key})`)),
              ),
            ]
          : null,
        h("h3", { class: "panel__title" }, "대상 찾기"),
        finder(ctx.ui, rows),
      ),
      h(
        "section",
        { class: "section", "aria-labelledby": "model-title" },
        h("h2", { class: "section__title", id: "model-title" }, h("small", null, "3D 모델"), "Models"),
        h("h3", { class: "panel__title" }, "피규어 게임 육각 칸"),
        table(
          "육각 칸 모델",
          ["지형", "모델"],
          models.tiles.map((tile) =>
            h(
              "tr",
              { "data-key": tile.terrain },
              h("th", { scope: "row" }, tile.label),
              h("td", null, tile.file ? h("code", null, `public/tiles/${tile.file}`) : "모델 없음(육각기둥)"),
            ),
          ),
        ),
        h(
          "h3",
          { class: "panel__title" },
          `피규어 게임 인물 ${count(models.figures.length)} / ${count(models.figureTotal)}명`,
        ),
        modelTable("인물 모델", models.figures, "public/models"),
        h(
          "h3",
          { class: "panel__title" },
          `괴물(카드 전투 배경·피규어 원정) ${count(models.enemies.length)} / ${count(models.enemyTotal)}종`,
        ),
        modelTable("괴물 모델", models.enemies, "public/enemies"),
        h("h3", { class: "panel__title" }, `무구 ${count(models.arms.length)} / ${count(models.armTotal)}점`),
        modelTable("무구 모델", models.arms, "public/arms"),
      ),
    ];
  },
  inputs: {
    filter(ctx, el) {
      ctx.setUi({ [/** @type {string} */ (el.dataset.filter)]: el.value, artPage: 1 });
    },
  },
  actions: {
    page(ctx, el) {
      ctx.setUi({ artPage: Number(el.dataset.page) });
      ctx.focusAfterRender(".count-line");
    },
  },
};
