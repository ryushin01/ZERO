// 카드 상세 대화상자. 카드 한 장의 그림·소개·속성·세력·천적·계보·무구·바깥 링크를 한데 보여 줍니다.
// 이 파일은 처음 카드를 누를 때 받는 묶음이 됩니다(app.js의 loadCardDetail).
import { ARMAMENTS, armamentCard, HIDDEN_ARMAMENTS } from "#entities/armament/index.js";
import { arkBondsOf } from "#entities/bond/index.js";
import { ASPECTS, cardArt, cardFace, getCard, HIDDEN_ART, KEYWORDS } from "#entities/card/index.js";
import { ENEMIES, isNemesis } from "#entities/enemy/index.js";
import { describePerk, factionOf, TIERS } from "#entities/faction/index.js";
import {
  CONTINENT_LABEL,
  getArt,
  getFigure,
  getPantheon,
  getSummary,
  isArkArtLoaded,
  isKinLoaded,
  kindLabel,
  kinOf,
  loadArkArt,
  loadKin,
  loadSummaries,
  WORK_MEDIUM_LABEL,
  worksOf,
} from "#entities/figure/index.js";
import { arkFigureUrl, arkPantheonUrl, CREDITS_URL } from "#shared/config/index.js";
import { h } from "#shared/lib/index.js";
import { isArkArtwork } from "#shared/ui/artwork/index.js";
import { openDialog } from "#shared/ui/index.js";

import "./card-detail.css";

// 새 창으로 여는 바깥 링크. 새 창이 열린다는 것을 낭독기에는 글("(새 창)")로, 눈에는 화살표로 알립니다.
// rel="noopener": 새로 열린 쪽이 이쪽 창을 조작하지 못하게 하는 보안 속성
/** @param {string} href @param {string} label */
const external = (href, label) =>
  h(
    "a",
    { href, target: "_blank", rel: "noopener", class: "card-detail__link" },
    label,
    h("span", { class: "sr-only" }, " (새 창)"),
    h("span", { "aria-hidden": "true" }, " ↗"),
  );

// Ark 소장 자료 한 점. <figure>와 <figcaption>은 그림과 그 설명을 한 묶음으로 잇는 요소입니다.
/** @param {NonNullable<ReturnType<typeof getArt>>} art */
const arkSource = (art) =>
  h(
    "figure",
    { class: "card-detail__source" },
    h("figcaption", { class: "label muted" }, "Ark 소장 자료"),
    h("img", { src: art.src, alt: art.alt, loading: "lazy" }),
    h(
      "p",
      { class: "card-detail__caption" },
      h("strong", null, art.title),
      [art.dateLabel, art.holder].filter(Boolean).join(" · "),
    ),
  );

/**
 * Ark 소장 자료 자리. 자료는 첫 화면 묶음에 넣지 않고 따로 받으므로(보통 첫 화면 뒤에 미리 받아 둠),
 * 아직 받지 않았으면 빈 자리를 두었다가 받은 뒤 채웁니다.
 * @param {string} slug
 */
function arkSourceSlot(slug) {
  // 이미 받았으면 바로 그립니다(자료가 없는 신이면 null).
  if (isArkArtLoaded()) {
    const art = getArt(slug);
    return art ? arkSource(art) : null;
  }
  // 아직이면 빈 자리를 먼저 돌려주고, 받은 뒤 그 자리를 실제 내용으로 바꿉니다(replaceWith).
  const slot = h("div", { class: "card-detail__source-slot" });
  loadArkArt()
    .then(() => {
      const art = getArt(slug);
      if (art) slot.replaceWith(arkSource(art));
      else slot.remove();
    })

    // 받지 못하면 소장 자료 없이 둡니다. (카드 그림과 소개는 그대로)
    .catch(() => slot.remove());
  return slot;
}

/**
 * 신의 소개 자리. Ark 인물의 소개는 첫 화면 묶음에 넣지 않고 따로 받으므로(보통 첫 화면 뒤에 미리 받아 둠),
 * 아직 받지 않았으면 빈 문단을 두었다가 받은 뒤 채웁니다.
 * @param {import("#entities/card/index.js").CardDef} card
 */
function summarySlot(card) {
  // 카드에 소개가 있거나(전설 확장) 이미 받아 둔 소개가 있으면 그것을 씁니다.
  const known = card.summary || (card.figureSlug ? getSummary(card.figureSlug) : undefined);
  if (known || !card.figureSlug) return h("p", { class: "card-detail__summary" }, known ?? "");
  const slug = card.figureSlug;
  const slot = h("p", { class: "card-detail__summary" });
  loadSummaries()
    .then(() => {
      slot.textContent = getSummary(slug) ?? "";
    })

    // 받지 못하면 소개 없이 둡니다. (카드 그림과 효과는 그대로)
    .catch(() => slot.remove());
  return slot;
}

// 사람들의 이름을 쉼표로 이어 적습니다.
/** @param {{ name: string }[]} people */
const nameList = (people) => people.map((person) => person.name).join(", ");

/**
 * 신의 가족(Ark의 계보)과 그 신이 나오는 현대 작품. 둘 다 따로 받는 자료라, 아직이면 빈 자리를 두었다가 채웁니다.
 * @param {string} slug
 */
function kinBlock(slug) {
  const kin = kinOf(slug);
  const works = worksOf(slug);
  // [관계 이름, 사람들] 쌍의 목록에서 사람이 없는 관계는 뺍니다.
  /** @type {[string, { name: string }[]][]} */
  const rows = /** @type {[string, { name: string }[]][]} */ ([
    ["부모", kin.parents],
    ["형제자매", kin.siblings],
    ["배우자", kin.partners],
    ["자녀", kin.children],
  ]).filter(([, people]) => people.length);
  // 보일 것이 없으면 아예 그리지 않습니다.
  if (!rows.length && !works.length) return null;
  return h(
    "div",
    { class: "card-detail__kin" },
    rows.length
      ? h(
          "dl",
          // <dl>(설명 목록): <dt> 이름 - <dd> 내용 쌍을 잇는 요소. "부모 - 크로노스, 레아" 같은 자료에 맞습니다.
          { class: "card-detail__facts", "aria-label": "계보" },
          rows.map(([label, people]) => [h("dt", null, label), h("dd", null, nameList(people))]),
          h("dt", null, "계보 출전"),
          h("dd", { class: "muted" }, kin.source),
        )
      : null,
    works.length
      ? h(
          "section",
          { class: "card-detail__works", "aria-label": "이 신이 나오는 현대 작품" },
          h("p", { class: "label muted" }, "현대 작품 속"),
          h(
            "ul",
            null,
            works.map((work) =>
              h(
                "li",
                null,
                h("strong", null, work.title),
                ` (${[work.titleOriginal, work.year, WORK_MEDIUM_LABEL[work.medium] ?? work.medium, work.creator].filter(Boolean).join(" · ")})`,
                h("span", { class: "muted" }, ` — ${work.summary}`),
              ),
            ),
          ),
        )
      : null,
  );
}

// 계보 자리(받았으면 바로, 아니면 받은 뒤 채움)
/** @param {string} slug */
function kinSlot(slug) {
  if (isKinLoaded()) return kinBlock(slug);
  const slot = h("div", { class: "card-detail__kin-slot" });
  loadKin()
    .then(() => {
      const block = kinBlock(slug);
      if (block) slot.replaceWith(block);
      else slot.remove();
    })

    // 받지 못하면 계보 없이 둡니다.
    .catch(() => slot.remove());
  return slot;
}

/**
 * 카드 한 장의 자세한 정보. Ark의 소개와 자료, 출처를 함께 보여 줍니다.
 * @param {string} cardId
 */
export function cardDetail(cardId) {
  const card = getCard(cardId);
  // 강화했을 때의 모습도 함께 보여 주려고 둘 다 구합니다.
  const upgraded = getCard(cardId, true);
  const pantheon = card.pantheonSlug ? getPantheon(card.pantheonSlug) : null;

  // 카드 그림이 Ark 소장 그림과 같은 그림이면 두 번 보여 주지 않습니다.
  const source = card.figureSlug && !isArkArtwork(`figure:${card.figureSlug}`) ? arkSourceSlot(card.figureSlug) : null;
  // 이 카드가 천적인 괴물들, Ark의 탈것·동반자 짝, 세력, 히든 그림, 이 신이 주인인 무구
  const nemesisOf = ENEMIES.filter((enemy) => isNemesis(enemy, card));
  const bonds = card.figureSlug ? arkBondsOf(card.figureSlug) : [];
  const faction = card.pantheonSlug ? factionOf(card.pantheonSlug) : null;
  const hiddenArt = HIDDEN_ART[card.id];
  const owned = card.figureSlug
    ? [...ARMAMENTS, ...HIDDEN_ARMAMENTS].filter((a) => a.owners.includes(/** @type {string} */ (card.figureSlug)))
    : [];
  // 이 카드에 나오는 효과 종류와 꼬리표를 모아, 관련된 용어 풀이만 골라 보입니다.
  const text = [
    ...card.effects.map((e) => e.op),
    card.retain && "보존",
    card.exhaust && "소멸",
    card.type === "power" && "권능",
  ];
  const terms = KEYWORDS.filter(
    (k) =>
      (k.term === "방어" && text.includes("block")) ||
      (k.term === "힘" && text.includes("strength")) ||
      (k.term === "침식" && text.includes("erosion")) ||
      (k.term === "취약" && text.includes("vulnerable")) ||
      (k.term === "약화" && text.includes("weak")) ||
      text.includes(k.term),
  );

  return h(
    "article",
    { class: "card-detail" },
    h(
      "div",
      { class: "card-detail__art" },
      h("img", {
        ...cardArt(card, { sizes: "(max-width: 720px) 90vw, 440px", eager: true }),
        class: "card-detail__illust",
        // 상세의 큰 그림은 내용이 있는 그림이라 alt를 적습니다(카드 앞면의 작은 그림은 장식이라 비움).
        alt: hiddenArt?.alt ?? `${card.name}의 일러스트. ${card.epithet}의 모습을 그렸습니다.`,
      }),
      source,

      // 그림의 저작자·사용 허락·원본은 화면 대신 README의 출처 표에 모읍니다.
      h("p", { class: "card-detail__credit" }, external(CREDITS_URL, "그림 출처")),
    ),
    h(
      "div",
      { class: "card-detail__info" },
      h(
        "p",
        { class: "label muted" },
        // 한 줄 요약: 계열 · 대륙 · 분류. 계열이 없으면 히든 카드나 기본 카드의 문구
        pantheon
          ? // 전설 확장은 Ark의 소개 페이지가 없으므로 소개 문단을 여기서 보여 줍니다.
            `${pantheon.name} · ${CONTINENT_LABEL[pantheon.continent]} · ${kindLabel(getFigure(/** @type {string} */ (card.figureSlug)) ?? {})}${card.source === "zero" ? " · ZERO 전설 확장" : ""}`
          : card.source === "hidden"
            ? "히든 · Ark에 기록되지 않은 자"
            : "Ark 사서의 카드",
      ),
      h("p", { class: "card-detail__en display fit", lang: "en", style: { "--len": card.nameEn.length } }, card.nameEn),
      h("p", { class: "card-detail__epithet serif" }, card.epithet),
      summarySlot(card),

      card.source === "zero"
        ? (getFigure(/** @type {string} */ (card.figureSlug))?.description ?? []).map((text) =>
            h("p", { class: "card-detail__description" }, text),
          )
        : null,
      card.domains.length
        ? h(
            "dl",
            { class: "card-detail__facts" },
            h("dt", null, "관장 영역"),
            h("dd", null, card.domains.join(", ")),
            h("dt", null, "속성"),
            h(
              "dd",
              null,
              `${ASPECTS[card.aspect].mark} ${ASPECTS[card.aspect].label}`,
              card.secondary ? ` · 보조 ${ASPECTS[card.secondary].mark} ${ASPECTS[card.secondary].label}` : "",
              h("span", { class: "muted" }, ` — ${ASPECTS[card.aspect].summary}`),
            ),
            // 아래 항목들은 해당할 때만 그립니다. dt와 dd를 따로 조건으로 두는 까닭은 h()가 null을 건너뛰기 때문입니다.
            faction ? h("dt", null, "세력") : null,
            faction
              ? h(
                  "dd",
                  null,
                  `${faction.title} — ${TIERS[0]}장: ${describePerk(faction.perk, faction.values[0])}, ${TIERS[1]}장: ${describePerk(faction.perk, faction.values[1])}`,
                )
              : null,
            nemesisOf.length ? h("dt", null, "천적") : null,
            nemesisOf.length ? h("dd", null, `${nemesisOf.map((e) => e.name).join(", ")}에게 피해 50% 증가`) : null,

            // Ark의 탈것·동반자: 이 신이 타거나 곁에 두는 존재와, 이 존재를 타거나 곁에 둔 신
            bonds.length ? h("dt", null, "탈것·동반자") : null,
            bonds.length
              ? h(
                  "dd",
                  null,
                  bonds
                    .map((b) => {
                      // 이 카드가 "타는 쪽"인지에 따라 상대를 부르는 말이 달라집니다.
                      const mine = b.rider === card.figureSlug;
                      const other = getFigure(mine ? b.partner : b.rider)?.name ?? "";
                      const label = mine
                        ? b.relation === "mount"
                          ? "탈것"
                          : "동반자"
                        : b.relation === "mount"
                          ? "타는 이"
                          : "함께하는 이";
                      return `${label} ${other}${b.note ? ` (${b.note})` : ""}`;
                    })
                    .join(", "),
                )
              : null,
          )
        : null,
      // 계보는 Ark의 인물에게만 있습니다.
      card.figureSlug && card.source !== "hidden" ? kinSlot(card.figureSlug) : null,
      h(
        "div",
        // 기본과 강화 카드를 나란히
        { class: "card-detail__faces" },
        h("div", null, h("p", { class: "label muted" }, "기본"), cardFace(card)),
        h("div", null, h("p", { class: "label muted" }, "강화"), cardFace(upgraded)),
      ),
      terms.length
        ? h(
            "dl",
            { class: "card-detail__terms" },
            terms.map((k) => [h("dt", null, k.term), h("dd", null, k.text)]),
          )
        : null,
      owned.length
        ? h(
            "section",
            { class: "card-detail__arms", "aria-label": `${card.name}의 무구` },
            h("p", { class: "label muted" }, "이 신의 무구 · 함께 쓰면 강해집니다"),
            owned.map((arm) => armamentCard(arm)),
          )
        : null,
      card.figureSlug && card.source !== "hidden"
        ? h(
            "p",
            { class: "card-detail__links" },

            // Ark에 있는 신은 Ark로, ZERO가 더한 전설의 영웅은 위키백과로 잇습니다.
            card.source === "zero"
              ? card.wiki
                ? external(card.wiki, `위키백과에서 ${card.name} 읽기`)
                : null
              : [
                  external(arkFigureUrl(card.figureSlug), `Ark에서 ${card.name} 읽기`),
                  pantheon ? external(arkPantheonUrl(pantheon.slug), `Ark의 ${pantheon.name}`) : null,
                ],
          )
        : null,
    ),
  );
}

// 카드 상세를 대화상자로 엽니다.
/** @param {string} cardId */
export function openCardDetail(cardId) {
  const card = getCard(cardId);
  return openDialog({ title: card.name, content: cardDetail(cardId), wide: true });
}
