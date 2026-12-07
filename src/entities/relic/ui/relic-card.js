import { h } from "#shared/lib/index.js";

// 이 부품의 CSS. 부품을 가져오는 화면의 묶음에 함께 들어갑니다.
import "./relic-card.css";

/**
 * 유물 한 점
 * heading: 제목 태그(화면의 제목 위계에 맞춰 고름), owned: 이미 가진 유물인지, footer: 아래에 붙일 단추 등
 * @param {import("../model/relics.js").RelicDef} relic
 * @param {{ heading?: "h2" | "h3", owned?: boolean, footer?: Node | null }} [options]
 */
export function relicCard(relic, { heading = "h2", owned = false, footer = null } = {}) {
  return h(
    "article",
    // <article>: 그 자체로 뜻이 통하는 한 덩어리(카드 한 장)에 쓰는 요소
    { class: ["relic", owned && "relic--owned"] },
    h("p", { class: "label muted" }, relic.origin),
    h(heading, { class: "relic__name" }, relic.name),
    h("p", null, relic.text),
    h("p", { class: "muted relic__lore" }, relic.lore),
    footer,
  );
}
