import { demoDuels } from "#bo/entities/metric/index.js";
import { today } from "#bo/features/daily-schedule/index.js";
import { CLASS_GROUPS, CLASSES, getClass, isDuelUsable } from "#bo/shared/game/index.js";
import { percent } from "#bo/shared/lib/index.js";
import { meter, pageTitle, tag } from "#bo/shared/ui/index.js";
import { h } from "#shared/lib/index.js";

// 듀얼 단계의 한글 이름
const PHASE_LABEL = { handoff: "차례 넘기는 중", play: "두는 중", over: "끝남" };

/** 클래스별 데모 승률(최근 200판) */
function classTable() {
  const matches = demoDuels(`${today()}:classes`, CLASSES, 200);
  /** @type {Map<string, { played: number, won: number }>} */
  const stats = new Map(CLASSES.map((c) => [c.id, { played: 0, won: 0 }]));
  for (const match of matches) {
    match.classes.forEach((id, side) => {
      const s = /** @type {{ played: number, won: number }} */ (stats.get(id));
      s.played += 1;
      if (match.winner === side) s.won += 1;
    });
  }
  return CLASSES.map((c) => ({ cls: c, .../** @type {{ played: number, won: number }} */ (stats.get(c.id)) }))
    .filter((row) => row.played > 0)
    .sort((a, b) => b.played - a.played)
    .slice(0, 12);
}

/**
 * 2인 듀얼 현황: 이 기기(같은 브라우저)에서 진행 중인 듀얼을 실시간으로 보고, 최근 듀얼과 클래스별 지표는 데모 시드로 보여 줍니다.
 * @type {import("#bo/shared/lib/page.js").Page}
 */
// 듀얼 현황 화면: 이 브라우저에서 진행 중인 듀얼(게임 탭이 저장한 것을 storage 이벤트로 따라감)과 데모 통계
export const duelsPage = {
  title: () => "2인 듀얼 현황",
  view(ctx) {
    const duel = isDuelUsable(ctx.duel) ? ctx.duel : null;
    const recent = demoDuels(today(), CLASSES);
    return [
      pageTitle({
        ko: "2인 듀얼 현황",
        en: "Duels",
        lead: "2인 듀얼은 한 기기에서 둘이 번갈아 두는 핫시트 대전입니다. 서버가 없어 다른 기기의 대전은 볼 수 없고, 이 브라우저에서 진행 중인 듀얼을 실시간으로 봅니다.",
      }),
      h(
        "section",
        { class: "section", style: { "margin-top": "0" }, "aria-labelledby": "live-title" },
        h("h2", { class: "section__title", id: "live-title" }, h("small", null, "이 기기"), "Live"),
        duel
          ? h(
              "div",
              { class: "cards-grid" },
              h(
                "div",
                { class: "mini" },
                h("p", { class: "mini__title" }, `${duel.turn}턴`),
                h("p", null, PHASE_LABEL[duel.phase]),
                duel.phase === "over" && duel.winner !== null
                  ? h("p", null, `${duel.players[duel.winner].name} 승리`)
                  : null,
              ),
              duel.players.map((p, side) =>
                h(
                  "div",
                  { class: "mini", "data-key": `p${side}` },
                  tag(p.name, getClass(p.classId).name),
                  h(
                    "div",
                    { class: "hp" },
                    h("span", { class: "field__label" }, "체력"),
                    meter(p.hp / Math.max(1, p.maxHp), `${p.hp} / ${p.maxHp}`),
                  ),
                  h(
                    "ul",
                    { class: "mini__list" },
                    h("li", null, `방어 ${p.block} · 에너지 ${p.energy}`),
                    h("li", null, `손 ${p.hand.length} · 뽑을 더미 ${p.draw.length} · 버린 더미 ${p.discard.length}`),
                    duel.active === side && duel.phase !== "over"
                      ? h("li", null, h("strong", null, "지금 차례"))
                      : null,
                  ),
                ),
              ),
            )
          : h(
              "div",
              { class: "notice", style: { "margin-top": "0" } },
              h("p", null, "이 브라우저에서 진행 중인 듀얼이 없습니다."),
              h("p", null, h("a", { class: "text-link", href: "/#/duel" }, "게임에서 듀얼 시작하기")),
            ),
        duel
          ? h(
              "ol",
              { class: "lead", "aria-label": "최근 듀얼 기록" },
              duel.log.slice(-5).map((entry) => h("li", null, entry.text)),
            )
          : null,
      ),
      h(
        "section",
        { class: "section section--tint", "aria-labelledby": "recent-title" },
        h("h2", { class: "section__title", id: "recent-title" }, h("small", null, "데모 시드"), "Recent"),
        h(
          "div",
          { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "최근 듀얼 표" },
          h(
            "table",
            { class: "table" },
            h("caption", null, "최근 듀얼(데모 시드, 날마다 바뀜)"),
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", { scope: "col" }, "대전"),
                h("th", { scope: "col" }, "승자"),
                h("th", { scope: "col", class: "num" }, "턴"),
                h("th", { scope: "col", class: "num" }, "끝난 때"),
              ),
            ),
            h(
              "tbody",
              null,
              recent.map((match) =>
                h(
                  "tr",
                  { "data-key": match.id },
                  h("th", { scope: "row" }, match.classes.map((id) => getClass(id).name).join(" 대 ")),
                  h("td", null, getClass(match.classes[match.winner]).name),
                  h("td", { class: "num" }, String(match.turns)),
                  h("td", { class: "num" }, `${match.minutesAgo}분 전`),
                ),
              ),
            ),
          ),
        ),
      ),
      h(
        "section",
        { class: "section", "aria-labelledby": "class-title" },
        h(
          "h2",
          { class: "section__title", id: "class-title" },
          h("small", null, "클래스별(데모 시드, 200판)"),
          "Classes",
        ),
        h(
          "div",
          { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "클래스별 표" },
          h(
            "table",
            { class: "table" },
            h("caption", { class: "sr-only" }, "클래스별 출전과 승률"),
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", { scope: "col" }, "클래스"),
                h("th", { scope: "col" }, "유형"),
                h("th", { scope: "col", class: "num" }, "출전"),
                h("th", { scope: "col" }, "승률"),
              ),
            ),
            h(
              "tbody",
              null,
              classTable().map((row) =>
                h(
                  "tr",
                  { "data-key": row.cls.id },
                  h("th", { scope: "row" }, row.cls.name, h("span", { class: "row-sub", lang: "en" }, row.cls.en)),
                  h("td", null, CLASS_GROUPS[row.cls.group].label),
                  h("td", { class: "num" }, String(row.played)),
                  h("td", null, meter(row.won / row.played, percent(row.won / row.played))),
                ),
              ),
            ),
          ),
        ),
      ),
    ];
  },
};
