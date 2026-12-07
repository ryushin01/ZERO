import { getPantheon } from "#entities/figure/@x/card.js";
import { ELEMENTS, h } from "#shared/lib/index.js";

import { cardArt } from "../lib/illustration.js";
import { ASPECTS } from "../model/aspects.js";
import { describeCard, RARITY_LABEL, TYPE_LABEL } from "../model/describe.js";

import "./card-face.css";

/**
 * 카드 앞면 부품이 받는 옵션
 * - tag: 누를 수 있는 카드는 "button", 보기만 하는 카드는 "article"·"div"
 * - lines: 기본 효과 문장 대신 보일 문장(전투에서 공명·힘을 반영한 실제 수치)
 * - chain: 공명·울림 표시 / attrs: 덧붙일 속성(data-action 등) / size: 크기
 * - note·badge: 카드 위에 얹는 작은 글 / cost: 기본 비용 대신 보일 비용
 * @typedef {import("../model/build.js").CardDef} CardDef
 * @typedef {{
 *   tag?: "button" | "article" | "div",
 *   lines?: string[],
 *   chain?: "resonance" | "echo" | null,
 *   attrs?: Record<string, any>,
 *   size?: "s" | "m" | "l",
 *   note?: string,
 *   badge?: string,
 *   cost?: number,
 * }} CardFaceOptions
 */

// 연계 표시의 한글 이름
const CHAIN_LABEL = { resonance: "공명", echo: "울림" };

/**
 * 카드 앞면
 *
 * 버튼일 때는 보이는 글자가 그대로 접근 가능한 이름이 되도록 DOM을 '이름 → 계열 → 효과 → 비용' 순서로 두고,
 * 보이는 자리는 CSS로 옮깁니다. (KWCAG 6.5.3 레이블과 네임: 화면 낭독기가 읽는 이름과 보이는 글자가 같아야 함)
 * @param {CardDef} card
 * @param {CardFaceOptions} [options]
 */
// 둘째 매개변수는 옵션 객체를 구조 분해하면서 기본값을 준 것입니다. 옵션을 통째로 생략해도 됩니다(= {}).
export function cardFace(card, { tag = "div", lines, chain = null, attrs = {}, size = "m", note, badge, cost } = {}) {
  // 붙을 꼬리표만 남깁니다. `조건 && "글자"`는 조건이 거짓이면 false가 되고, filter(Boolean)이 그것을 걸러 냅니다.
  const keywords = [card.retain && "보존", card.exhaust && "소멸", card.type === "power" && "권능"].filter(Boolean);
  // 바깥에서 문장을 줬으면 그 문장에 꼬리표를 붙이고, 아니면 카드 정의에서 기본 문장을 만듭니다.
  const effectLines = lines ? [...lines, ...keywords] : describeCard(card);
  const pantheon = card.pantheonSlug ? getPantheon(card.pantheonSlug) : null;
  const aspect = ASPECTS[card.aspect];

  return h(
    tag,
    {
      // 희귀도·크기에 따라 클래스를 붙입니다(CSS가 테두리 색과 크기를 정함).
      class: ["card", `card--${card.rarity}`, `card--${size}`, chain && "card--chain"],
      "data-aspect": card.aspect,
      // 버튼일 때만 type="button"을 붙입니다(null이면 h()가 속성을 붙이지 않음). 그 뒤에 바깥에서 준 속성을 펼칩니다.
      type: tag === "button" ? "button" : null,
      ...attrs,
    },
    h(
      "span",
      { class: "card__body" },
      h(
        "span",
        // 이름 글자 수를 CSS 변수로 넘겨, 긴 이름은 CSS가 글자 크기를 줄이게 합니다.
        { class: "card__name", style: { "--len": card.name.length + (card.upgraded ? 1 : 0) } },
        card.name,
        card.upgraded ? h("span", { class: "card__plus" }, "+") : null,
      ),
      // 영문 이름은 장식이라 화면 낭독기에서는 숨깁니다(aria-hidden). lang="en"은 영어 발음으로 읽으라는 표시입니다.
      h("span", { class: "card__en display", lang: "en", "aria-hidden": "true" }, card.nameEn),
      h(
        "span",
        { class: "card__meta label" },
        // 신화 계열 이름. 계열이 없으면 히든 카드는 "히든", 기본 카드는 "사서"
        pantheon ? pantheon.name : card.source === "hidden" ? "히든" : "사서",
        " · ",
        TYPE_LABEL[card.type],
      ),
      h(
        "span",
        { class: "card__text" },
        // 효과 문장마다 한 줄씩
        effectLines.map((line) => h("span", { class: "card__line" }, line)),
      ),
      h(
        "span",
        { class: "card__foot label" },
        h("span", { "aria-hidden": "true", class: "card__mark" }, aspect.mark),
        // 계열 · 속성(있을 때) · 희귀도
        ` ${aspect.label}${card.element ? ` · ${ELEMENTS[card.element].label}` : ""} · ${RARITY_LABEL[card.rarity]}`,
      ),
    ),
    // 비용. 숫자만 있으면 낭독기가 뜻 없이 "1"이라고 읽으므로 앞에 숨긴 글 "비용 "을 둡니다.
    h("span", { class: "card__cost" }, h("span", { class: "sr-only" }, "비용 "), cost ?? card.cost),
    // 아래 셋은 있을 때만 그립니다(null이면 h()가 건너뜀).
    chain ? h("span", { class: "card__chain label" }, CHAIN_LABEL[chain]) : null,
    note ? h("span", { class: "card__note label" }, note) : null,
    badge ? h("span", { class: "card__badge label" }, badge) : null,
    h(
      "span",
      // 그림은 장식이므로 낭독기에서 숨기고 alt도 비웁니다. DOM에서는 맨 뒤지만 CSS가 카드 위쪽에 놓습니다.
      { class: "card__art", "aria-hidden": "true" },
      h("img", { ...cardArt(card, { sizes: "220px" }), alt: "" }),
    ),
  );
}
