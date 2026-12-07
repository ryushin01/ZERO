import {
  ARMAMENT_TOTAL,
  armamentRows,
  bossPool,
  CARD_TOTAL,
  cardRows,
  enemyName,
  fieldRows,
} from "#bo/entities/catalog/index.js";
import { cardMetric } from "#bo/entities/metric/index.js";
import { editCount } from "#bo/features/balance-draft/index.js";
import { dayPlan, today } from "#bo/features/daily-schedule/index.js";
import { getClass, isDuelUsable } from "#bo/shared/game/index.js";
import { count, dayLabel, percent } from "#bo/shared/lib/index.js";
import { picture, scrollCue, work } from "#bo/shared/ui/index.js";
import { cardArt } from "#entities/card/index.js";
import { normalizeRecords } from "#features/run/index.js";
import { h } from "#shared/lib/index.js";

/** @param {string[]} rows */
const rows = (rows) =>
  h(
    "ul",
    { class: "stat__rows" },
    rows.map((text) => h("li", null, text)),
  );

/** @param {string} number @param {string[]} lines */
const stat = (number, lines) => h("div", { class: "stat" }, h("span", { class: "stat__number" }, number), rows(lines));

/**
 * 대시보드: 레퍼런스의 첫 화면(큰 이름)과 작품(Works) 구역을 그대로 옮겨, 운영 영역마다 작품 블록 하나를 둡니다.
 * @type {import("#bo/shared/lib/page.js").Page}
 */
// 대시보드: 카드·무구 수, 고친 항목 수, 오늘의 신화 등 요약과 각 화면으로 가는 블록
export const dashboardPage = {
  title: () => "대시보드",
  view(ctx) {
    const { balance } = ctx;
    const cards = cardRows(balance);
    const released = cards.filter((row) => row.released);
    const arms = armamentRows(balance);
    const day = today();
    const plan = dayPlan(balance, day);
    const strongest = released
      .map((row) => ({ row, metric: cardMetric(row.card) }))
      .sort((a, b) => b.metric.winRate - a.metric.winRate)
      .slice(0, 3);
    const fields = fieldRows(balance);
    const records = normalizeRecords(ctx.records);
    const duel = isDuelUsable(ctx.duel) ? ctx.duel : null;
    const mosaic = released
      .filter((row) => row.card.rarity === "legend")
      .slice(0, 6)
      .map((row) => picture(cardArt(row.card, { sizes: "160px" }), ""));

    return [
      h(
        "section",
        { class: "hero" },
        h(
          "h1",
          { class: "hero__name", tabindex: "-1" },
          h("small", null, "대시보드"),
          h("span", { class: "reveal", lang: "en" }, h("span", null, "ZERØ")),
          h("br"),
          h("span", { class: "reveal reveal--deep", lang: "en" }, h("span", null, "DASHBOARD")),
        ),
        h(
          "p",
          { class: "lead" },
          `고친 항목 ${editCount(ctx.draft)}건(이 브라우저) · 오늘의 신화 ${dayLabel(day)} · 마지막 저장 ${
            ctx.draft.updatedAt ? new Date(ctx.draft.updatedAt).toLocaleString("ko-KR") : "없음"
          }`,
        ),
        scrollCue(),
      ),
      h(
        "section",
        { class: "section section--tint", "aria-labelledby": "works-title", "data-night-trigger": "" },
        h("h2", { class: "section__title", id: "works-title" }, h("small", null, "운영 영역"), "Works"),
        h(
          "div",
          { class: "works" },
          work({
            key: "cards",
            media: h("div", { class: "mosaic" }, mosaic),
            title: "Cards",
            text: `카드 ${count(released.length)} / ${count(CARD_TOTAL)}장 출시 · 숨김 ${count(cards.length - released.length)} · 고친 카드 ${count(cards.filter((r) => r.edited).length)}`,
            href: "#/cards",
            link: "카드 고치기",
          }),
          work({
            key: "armaments",
            flip: true,
            media: stat(String(arms.filter((r) => r.released).length), [
              `전체 무구 ${count(ARMAMENT_TOTAL)}점 가운데 출시`,
              `고친 무구 ${arms.filter((r) => r.edited).length}점`,
            ]),
            title: "Armaments",
            text: "에너지·쉬는 턴·효과와 출시를 고칩니다.",
            href: "#/armaments",
            link: "무구 고치기",
          }),
          work({
            key: "metrics",
            media: stat(
              strongest[0] ? percent(strongest[0].metric.winRate) : "—",
              strongest.map(({ row, metric }) => `${row.card.name} 승률 ${percent(metric.winRate)}`),
            ),
            title: "Balance",
            text: "카드별 선택률·승률(데모 시드). 가장 높은 승률 셋.",
            href: "#/metrics",
            link: "지표 보기",
          }),
          work({
            key: "daily",
            flip: true,
            media: stat(dayLabel(day).split(" (")[0], [
              `길잡이 후보: ${plan.guides.join(", ")}`,
              `보스: ${plan.bosses.join(" → ")}`,
              plan.pinned ? `운영이 고정한 시드 ${plan.seed}` : `날짜로 정한 시드 ${plan.seed}`,
            ]),
            title: "Daily",
            text: "오늘의 신화 일정과 날짜별 시드 고정.",
            href: "#/daily",
            link: "일정 보기",
          }),
          work({
            key: "world",
            media: stat(String(fields.filter((f) => f.enabled).length), [
              `판에 나오는 전장 (전체 ${fields.length}곳)`,
              ...[1, 2, 3].map(
                (act) =>
                  `${act}장 보스 후보: ${bossPool(balance, /** @type {1|2|3} */ (act))
                    .map((g) => g.map(enemyName).join("·"))
                    .join(", ")}`,
              ),
            ]),
            title: "World",
            text: "전장 효과·괴물 체력·장별 보스 후보.",
            href: "#/world",
            link: "설정 보기",
          }),
          work({
            key: "duels",
            flip: true,
            media: stat(
              duel ? (duel.phase === "over" ? "끝남" : `${duel.turn}턴`) : "—",
              duel
                ? duel.players.map((p) => `${p.name} · ${getClass(p.classId).name} · 체력 ${p.hp}/${p.maxHp}`)
                : ["이 기기에서 진행 중인 듀얼이 없습니다.", "데모 기록은 듀얼 화면에서 봅니다."],
            ),
            title: "Duels",
            text: "이 기기의 2인 듀얼 현황과 데모 기록.",
            href: "#/duels",
            link: "듀얼 보기",
          }),
        ),
      ),
      h(
        "section",
        { class: "section", "aria-labelledby": "records-title" },
        h("h2", { class: "section__title", id: "records-title" }, h("small", null, "이 기기의 실제 기록"), "Records"),
        h(
          "div",
          { class: "cards-grid" },
          h(
            "div",
            { class: "mini" },
            h("p", { class: "mini__title" }, `${count(records.runs)}판`),
            h("p", null, "끝낸 판"),
          ),
          h(
            "div",
            { class: "mini" },
            h("p", { class: "mini__title" }, records.runs ? percent(records.wins / records.runs) : "—"),
            h("p", null, `승리 ${count(records.wins)}판`),
          ),
          h(
            "div",
            { class: "mini" },
            h("p", { class: "mini__title" }, `${count(records.seen.length)}장`),
            h("p", null, "서가에 복원한 신(도감)"),
          ),
        ),
        h(
          "p",
          { class: "lead" },
          "게임은 서버 없이 기록을 브라우저에만 남기므로, 여기의 기록은 이 브라우저에서 한 판들입니다. 카드별 지표는 데모 시드로 보여 줍니다.",
        ),
      ),
      h(
        "section",
        { class: "section", "aria-labelledby": "flow-title" },
        h("h2", { class: "section__title", id: "flow-title" }, h("small", null, "편집 → 게임 반영"), "Flow"),
        h(
          "ol",
          { class: "lead" },
          h("li", null, "백오피스에서 고친 값은 이 브라우저의 저장소(zero:balance)에 밸런스 패치로 저장됩니다."),
          h("li", null, "같은 브라우저로 게임(/)을 새로 열면 패치를 읽어 카드·무구·괴물·전장·오늘의 신화에 덮습니다."),
          h(
            "li",
            null,
            "모두에게 반영하려면 「데이터」에서 JSON을 내보내 저장소의 src/shared/config/balance.json에 넣고 PR로 병합합니다(배포와 함께 반영).",
          ),
        ),
      ),
    ];
  },
};
