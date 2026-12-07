import { cardFace, getCard } from "#entities/card/index.js";
import { getEnemy } from "#entities/enemy/index.js";
import { FIGURES, getPantheon } from "#entities/figure/index.js";
import { getRelic } from "#entities/relic/index.js";
import { dailyLabel, guideName, shareText, sortDeck } from "#features/run/index.js";
import { h } from "#shared/lib/index.js";

/** @typedef {import("#app/render/app.js").PageContext} Ctx */

// 결과를 나눌 글에 붙일 게임 주소
const SITE_URL = "https://zero-ryushin01.pages.dev/";

// 지난 판 한 줄
/** @param {import("#features/run/index.js").Records["history"][number]} past */
const pastLine = (past) =>
  [
    dailyLabel(past.at),
    getPantheon(past.guide)?.name ?? "",
    past.won ? "승리" : `${past.act}장에서 쓰러짐`,
    `${past.floors}칸`,
    past.oblivion ? `망각 ${past.oblivion}단계` : "",
    past.daily ? "오늘의 신화" : "",
  ]
    .filter(Boolean)
    .join(" · ");

// 판마다 다른 값. 복사 표시가 다음 판으로 넘어가지 않게 씁니다.
/** @param {NonNullable<Ctx["run"]>} run */
const runKey = (run) => `${run.seed}:${run.path.length}:${run.daily ?? ""}`;

// 판이 끝난 화면(승리·패배 공용)
/** @param {Ctx} ctx */
export function endView(ctx) {
  const run = /** @type {NonNullable<Ctx["run"]>} */ (ctx.run);
  const won = run.phase === "victory";
  const foes = run.stats.defeatedBy?.split(",").map((id) => getEnemy(id).name);
  const discovered = run.discovered ?? [];
  const level = run.oblivion ?? 0;

  // 이 판의 승리로 새로 열린 망각 단계 (이미 열려 있던 단계면 없음)
  const opened = run.unlocked ?? 0;

  return h(
    "section",
    { class: "end" },
    h(
      "header",
      { class: "page-head end__head" },
      h("p", { class: "display end__en", lang: "en" }, won ? "Remembered" : "Returned to zero"),
      h("h1", null, won ? "신화를 지켜 냈습니다" : "기록이 지워졌습니다"),
      run.daily ? h("p", { class: "label" }, `오늘의 신화 · ${dailyLabel(run.daily)}`) : null,
      opened
        ? h("p", { class: "notice" }, `망각 ${opened}단계가 열렸습니다. 새 기록을 시작할 때 고를 수 있습니다.`)
        : null,
      h(
        "p",
        null,
        won
          ? `공허는 다시 처음의 어둠으로 물러났습니다. 서가에 ${FIGURES.length}개의 이름이 그대로 남았습니다.`
          : `${run.act}장에서 ${foes?.join(", ") ?? "괴물"}에게 쓰러졌습니다. 기억은 다시 시작할 수 있습니다.`,
      ),
    ),
    h(
      "dl",
      { class: "end__stats" },
      [
        ["길잡이", guideName(run)],
        ["지나온 칸", `${run.stats.floors}칸`],
        ["물리친 괴물", `전투 ${run.stats.battles} · 정예 ${run.stats.elites} · 보스 ${run.stats.bosses}`],
        ["서가 복원", `${ctx.records.seen.length} / ${FIGURES.length}`],
        // 조건에 따라 항목을 끼워 넣는 요령: 조건이 참이면 [항목], 거짓이면 빈 배열을 펼칩니다.
        ...(level > 0 ? [["망각 단계", `${level}단계`]] : []),
        ["유물", run.relics.map((id) => getRelic(id).name).join(", ") || "없음"],
      ].map(([term, value]) => h("div", null, h("dt", { class: "label muted" }, term), h("dd", null, value))),
    ),
    h(
      "div",
      { class: "actions" },
      h(
        "button",
        {
          type: "button",
          class: "button button--solid",
          "data-action": "new-run",
          // 오늘의 신화였는지를 단추에 적어 두어, 누르면 같은 종류의 새 판 화면으로 갑니다.
          "data-daily": run.daily ? "" : null,
        },
        run.daily ? "오늘의 신화 다시 도전" : "새 기록 시작",
      ),
      h("button", { type: "button", class: "button", "data-action": "share" }, "결과 복사하기"),
      h("a", { href: "#/codex", class: "button" }, "도감 보기"),
      h("a", { href: "#/", class: "button button--quiet" }, "처음 화면"),
    ),
    h(
      "p",
      // 복사 결과 안내(바뀌면 낭독기가 읽음)
      { class: "end__copied label", role: "status" },
      ctx.ui.copiedRun === runKey(run) ? "결과를 복사했습니다." : "",
    ),
    ctx.records.history.length
      ? [
          h("h2", { class: "label muted end__deck-title", id: "end-history" }, `지난 판 ${ctx.records.history.length}`),
          h(
            "ol",
            { class: "end__history", "aria-labelledby": "end-history" },
            ctx.records.history.map((past, index) => h("li", { "data-key": `past-${index}` }, pastLine(past))),
          ),
        ]
      : null,
    discovered.length
      ? [
          h("h2", { class: "label muted end__deck-title" }, `이번 판에 새로 복원한 신 ${discovered.length}명`),
          h(
            "ul",
            { class: "end__deck" },
            discovered.map((id) => h("li", { "data-key": `new-${id}` }, cardFace(getCard(id), { size: "s" }))),
          ),
        ]
      : null,
    h("h2", { class: "label muted end__deck-title" }, "마지막 덱"),
    h(
      "ul",
      { class: "end__deck" },
      sortDeck(run.deck).map((c) => h("li", { "data-key": c.uid }, cardFace(getCard(c.id, c.up), { size: "s" }))),
    ),
  );
}

// 이 화면의 동작들
/** @type {Record<string, (ctx: Ctx, el: HTMLElement) => void>} */
export const endActions = {
  "new-run"(ctx, el) {
    const daily = el.hasAttribute("data-daily");
    ctx.setRun(null);
    ctx.navigate(daily ? "#/new/daily" : "#/new");
  },
  // 결과를 클립보드에 복사합니다. 클립보드 쓰기는 Promise라 await로 기다리고, 막힌 환경이면 알립니다.
  async share(ctx) {
    const run = /** @type {NonNullable<Ctx["run"]>} */ (ctx.run);
    try {
      await navigator.clipboard.writeText(shareText(run, SITE_URL));
      ctx.setUi({ copiedRun: runKey(run) });
    } catch {
      ctx.announce("이 브라우저에서는 복사할 수 없습니다.");
    }
  },
};
