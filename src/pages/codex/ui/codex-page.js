import { ARMAMENTS, armamentCard, HIDDEN_ARMAMENTS } from "#entities/armament/index.js";
import { battlefieldCard, battlefieldsOf, REALMS } from "#entities/battlefield/index.js";
import { ASPECTS, cardFace, FIGURE_CARDS, hasCard, HIDDEN_CARDS } from "#entities/card/index.js";
import { describeAction, enemyArt, ENEMIES } from "#entities/enemy/index.js";
import { describePerk, factionOf, TIERS } from "#entities/faction/index.js";
import {
  CONTINENT_LABEL,
  CONTINENTS,
  figuresOf,
  genealogies,
  getFigure,
  getPantheon,
  isKinLoaded,
  loadKin,
  PANTHEONS,
} from "#entities/figure/index.js";
import { relicCard, RELICS } from "#entities/relic/index.js";
import { CREDITS_URL } from "#shared/config/index.js";
import { ELEMENTS, h } from "#shared/lib/index.js";

import { filterCards } from "../model/filter.js";

import "./codex-page.css";

// 도감 화면: 카드·괴물·무구·전장·세력·유물·계보를 탭으로 나눠 보여 줍니다.
// 카드가 475장이라 성능에 신경 쓴 곳입니다: 거르기에 맞는 카드 가운데 앞의 몇십 장만 목록에 두고, 끝에 다가가면 더 붙입니다(아래 syncCardList).
// 한 번 만든 카드 요소는 모아 두었다가 다시 씁니다.
/** @typedef {import("#app/render/app.js").PageContext} Ctx */

/** 참고한 글의 목록은 화면 대신 README의 출처 표에 있습니다. */
const creditsLink = () =>
  h("a", { href: CREDITS_URL, target: "_blank", rel: "noopener" }, "출처", h("span", { class: "sr-only" }, " (새 창)"));

// 탭 목록. id는 주소·상태에 쓰는 이름, label은 보이는 이름
const TABS = [
  { id: "cards", label: "신과 영웅" },
  { id: "enemies", label: "괴물" },
  { id: "armaments", label: "무구" },
  { id: "battlefields", label: "전장" },
  { id: "factions", label: "세력" },
  { id: "relics", label: "유물" },
  { id: "kin", label: "계보" },
];

// 거르기 단추 하나(눌린 상태를 aria-pressed로 알리는 토글 단추)
/** @param {string} action @param {string} value @param {boolean} pressed @param {string} label */
const toggle = (action, value, pressed, label) =>
  h(
    "button",
    {
      type: "button",
      class: "chip",
      "data-action": action,
      "data-value": value,
      "aria-pressed": pressed ? "true" : "false",
    },
    label,
  );

/** Ark에 아직 없는 전설 확장 카드가 있는지 */
const HAS_LEGENDS = FIGURE_CARDS.some((card) => card.source === "zero");

// 카드 탭: 검색 칸과 거르기 단추, 서가 복원 진행도, 카드 목록
/** @param {Ctx} ctx */
function cardsTab(ctx) {
  const { query = "", continent = "all", aspect = "all", element = "all", seenOnly = false, source = "all" } = ctx.ui;
  const { seen } = ctx.records; // 서가에 복원된 카드 id 목록
  const cards = filterCards(FIGURE_CARDS, { query, continent, aspect, element, seenOnly, seen, source });
  // 히든 카드도 같은 검색어와 거르기로 찾습니다. (서가 복원과 출처 거르기에는 들지 않음)
  const hidden = seenOnly || source !== "all" ? [] : filterCards(HIDDEN_CARDS, { query, continent, aspect, element });
  // 서가 복원 진행도(만난 신 / 전체)
  const ratio = seen.length / FIGURE_CARDS.length;
  return [
    h(
      "div",
      { class: "codex__progress" },
      h(
        "p",
        { class: "label" },
        h("span", { class: "muted" }, "서가 복원 "),
        `${seen.length} / ${FIGURE_CARDS.length}`,
      ),
      h(
        "span",
        { class: "codex__track", "aria-hidden": "true" },
        h("span", { class: "codex__fill", style: { "--ratio": ratio } }),
      ),
      h(
        "p",
        { class: "muted codex__progress-text" },
        "판을 거듭하며 덱에 넣은 신은 서가에 복원되어 ‘복원’ 표시가 붙습니다.",
      ),
    ),
    h(
      "div",
      { class: "codex__filters" },
      h(
        "p",
        { class: "codex__search" },
        h("label", { for: "codex-query", class: "label" }, "이름·영역으로 찾기"),
        h("input", {
          id: "codex-query",
          type: "search",
          value: query,
          "data-input": "query",
          // 화면 낭독기에 단축키를 알립니다(도감에서 / 키).
          "aria-keyshortcuts": "/",
          placeholder: "예) 번개, 오딘, 저승",
          autocomplete: "off",
        }),
      ),
      h(
        "div",
        { class: "codex__group", role: "group", "aria-label": "대륙" },
        toggle("continent", "all", continent === "all", "모든 대륙"),
        CONTINENTS.map((c) => toggle("continent", c, continent === c, CONTINENT_LABEL[c])),
      ),
      h(
        "div",
        { class: "codex__group", role: "group", "aria-label": "계열" },
        toggle("aspect", "all", aspect === "all", "모든 계열"),
        Object.entries(ASPECTS).map(([key, a]) => toggle("aspect", key, aspect === key, `${a.mark} ${a.label}`)),
      ),
      // 속성(상성). 무속성은 히든 카드 하나뿐이라 거르기에서는 뺍니다.
      h(
        "div",
        { class: "codex__group", role: "group", "aria-label": "속성" },
        toggle("element", "all", element === "all", "모든 속성"),
        Object.entries(ELEMENTS)
          .filter(([key]) => key !== "none")
          .map(([key, e]) => toggle("element", key, element === key, `${e.mark} ${e.label}`)),
      ),
      // 전설 확장이 모두 Ark로 옮겨 가면 출처로 거를 일이 없으므로 감춥니다.
      HAS_LEGENDS
        ? h(
            "div",
            { class: "codex__group", role: "group", "aria-label": "출처" },
            toggle("source", "all", source === "all", "모든 출처"),
            toggle("source", "ark", source === "ark", "Ark의 기록"),
            toggle("source", "zero", source === "zero", "전설 확장"),
          )
        : null,
      h(
        "div",
        { class: "codex__group", role: "group", "aria-label": "서가 복원" },
        h(
          "button",
          { type: "button", class: "chip", "data-action": "seen-only", "aria-pressed": seenOnly ? "true" : "false" },
          "복원한 신만",
        ),
      ),
    ),
    h(
      "p",
      { class: "codex__count label", role: "status" },
      `${FIGURE_CARDS.length}장 가운데 ${cards.length}장${hidden.length ? ` · 히든 ${hidden.length}장` : ""}`,
    ),
    // 카드 목록은 그린 뒤(afterRender) syncCardList가 채웁니다(맞는 카드의 앞부분만).
    // 검색어 한 글자마다 카드 475장을 새로 만들지 않으려는 것입니다. 패치(morph)는 이 목록 안을 건드리지 않습니다.
    // data-key가 있어 다른 탭의 목록(ul)과 짝지어지지 않으므로, 탭을 오가면 빈 목록부터 다시 채웁니다.
    h("ul", {
      class: "codex__cards",
      "data-key": "codex-cards",
      "data-codex-cards": "",
      "data-morph": "skip",
      hidden: !cards.length,
    }),
    cards.length || hidden.length
      ? null
      : h(
          "p",
          { class: "muted codex__empty" },
          seenOnly && seen.length === 0
            ? "아직 복원한 신이 없습니다. 한 판을 시작하면 길잡이 신화의 신부터 기록됩니다."
            : "맞는 카드가 없습니다. 거르기를 풀어 보세요.",
        ),
    // 더 보기: 목록 끝에 다가가면 저절로 눌린 것처럼 더 붙고(IntersectionObserver), 키보드·화면 낭독기로도 누를 수 있습니다.
    // 남은 카드 수와 보이기는 syncCardList가 정합니다(패치가 건드리지 않음).
    h(
      "button",
      {
        type: "button", // 폼 안이 아니어도 기본 submit 동작을 피하려고 명시
        class: "button button--quiet codex__more",
        "data-key": "codex-more", // 다시 그릴 때 같은 단추로 짝지음(목록 항목은 data-key로 짝짓는 규칙)
        "data-codex-more": "", // syncCardList·관찰자가 이 단추를 찾는 표식
        "data-action": "codex-more", // document 이벤트 위임이 아래 actions["codex-more"]를 부름
        "data-morph": "skip", // 패치가 이 단추의 글자·hidden을 덮어쓰지 않음(syncCardList가 정함)
        hidden: true, // 처음엔 숨김, 남은 카드가 있을 때만 syncCardList가 보임
      },
      "카드 더 보기",
    ),
    hiddenSection(hidden),
  ];
}

/** 처음에, 그리고 더 볼 때마다 붙이는 카드 수 */
const CARD_BATCH = 48;

/**
 * 목록마다의 상태. 목록 요소가 화면에서 사라지면 함께 치워집니다(WeakMap).
 * - seen: 마지막으로 그린 서가 복원 기록(바뀌면 카드 요소를 다시 만듦) / items: 카드 id → 만든 항목(li)
 * - filter: 마지막 거르기 / limit: 지금 보이는 카드 수의 한도
 * @type {WeakMap<Element, { seen: string, items: Map<string, HTMLElement>, filter: string, limit: number }>}
 */
const lists = new WeakMap();

/** 카드 한 장의 목록 항목 @param {(typeof FIGURE_CARDS)[number]} card @param {Set<string>} restored */
const cardItem = (card, restored) =>
  /** @type {HTMLElement} */ (
    h(
      "li",
      { "data-key": card.id }, // 카드 id로 항목을 알아봄
      cardFace(card, {
        tag: "button", // 누르면 카드 상세가 열리므로 네이티브 버튼
        badge: restored.has(card.id) ? "복원" : undefined, // 서가에 복원된 신만 표시
        attrs: { "data-action": "open-card", "data-id": card.id }, // 위임 이벤트용 표식
      }),
    )
  );

/**
 * 도감 카드 목록을 채웁니다. 거르기에 맞는 카드 가운데 한도(limit)만큼만 목록에 둡니다.
 * @param {Ctx} ctx @param {HTMLElement} main @param {{ more?: boolean }} [options] more: 한도를 한 묶음 늘림
 */
function syncCardList(ctx, main, { more = false } = {}) {
  const list = main.querySelector("[data-codex-cards]"); // 카드 탭이 아니면 목록이 없음
  if (!list) return;
  const { query = "", continent = "all", aspect = "all", element = "all", seenOnly = false, source = "all" } = ctx.ui;
  const { seen } = ctx.records;
  // 복원 기록을 글자 하나로 이어 두고 지난번과 비교합니다(달라졌으면 카드 요소를 새로 만듦).
  const seenKey = seen.join(); // 배열을 글자 하나로 만들어 === 로 비교
  let entry = lists.get(list); // 이 목록 요소의 지난 상태(없으면 처음)
  if (!entry || entry.seen !== seenKey) {
    entry = { seen: seenKey, items: new Map(), filter: "", limit: CARD_BATCH }; // 새 상태로 갈아 끼움
    lists.set(list, entry); // 다음 호출에서 다시 꺼내 쓰도록 저장
  }
  // 거르기가 바뀌면 한도를 처음으로 되돌립니다(새 결과의 앞부분부터 봄).
  const filter = JSON.stringify([query, continent, aspect, element, seenOnly, source]);
  if (entry.filter !== filter) {
    entry.filter = filter; // 새 거르기를 기억
    entry.limit = CARD_BATCH; // 앞부분부터 다시 보이도록 한도를 되돌림
  } else if (more) entry.limit += CARD_BATCH; // 같은 거르기에서 더 보기면 한 묶음 늘림
  const matched = filterCards(FIGURE_CARDS, { query, continent, aspect, element, seenOnly, seen, source });
  const restored = new Set(seen); // 복원 여부를 빠르게 찾으려고 Set으로
  const items = entry.items;
  const wanted = matched.slice(0, entry.limit).map((card) => {
    let item = items.get(card.id); // 이미 만든 요소는 다시 쓴다(475장을 매번 만들지 않음)
    if (!item) items.set(card.id, (item = cardItem(card, restored))); // 없으면 만들어 모아 둠
    return item;
  });
  // 이미 같은 항목이 같은 순서로 있으면 그대로 둡니다(더 보기는 뒤에 붙이기만 함).
  const current = list.children; // 지금 DOM에 있는 항목들(살아 있는 목록)
  // 앞의 n개가 원하는 항목과 같은 요소·같은 순서인지
  const same = (/** @type {number} */ n) => wanted.slice(0, n).every((item, i) => current[i] === item);
  if (current.length === wanted.length && same(wanted.length)) {
    // 바뀐 것 없음
  } else if (current.length < wanted.length && same(current.length))
    list.append(...wanted.slice(current.length)); // 더 보기: 뒤에만 붙여 앞 카드의 그림·초점을 그대로 둠
  else list.replaceChildren(...wanted); // 거르기가 바뀌었으면 한 번에 갈아 끼움
  const moreButton = /** @type {HTMLButtonElement | null} */ (main.querySelector("[data-codex-more]"));
  if (moreButton) {
    const rest = matched.length - wanted.length; // 아직 안 그린 카드 수
    moreButton.hidden = rest <= 0; // 다 그렸으면 단추를 숨김
    moreButton.textContent = `카드 더 보기 (남은 ${rest}장)`; // 낭독기도 남은 수를 알도록 이름에 넣음
    watchMore(moreButton); // 끝에 다가가면 저절로 누르는 관찰자(한 번만 달림)
  }
}

/** 더 보기 단추를 지켜보는 관찰자를 단 단추들 @type {WeakSet<Element>} */
const watched = new WeakSet();

/**
 * 더 보기 단추가 화면 가까이(아래 600px 안) 오면 한 묶음을 더 붙입니다.
 * @param {HTMLElement} button
 */
function watchMore(button) {
  if (watched.has(button) || typeof IntersectionObserver === "undefined") return; // 이미 달았거나 관찰자가 없는 환경(테스트 등)이면 건너뜀
  watched.add(button);
  new IntersectionObserver(
    (entries) => {
      // 단추를 누른 것과 같게 처리합니다(이벤트 위임이 그때의 최신 상태로 부름).
      if (entries.some((e) => e.isIntersecting) && !button.hidden && button.isConnected) button.click();
    },
    { rootMargin: "0px 0px 600px 0px" }, // 단추가 화면 아래 600px 안에 들어오면 미리 붙여 끊김 없이 이어지게 함
  ).observe(button);
}

/** 히든 카드. 새 기록을 시작할 때 바로 데려갈 수 있습니다. @param {typeof HIDDEN_CARDS} cards 거르기를 거친 히든 카드 */
function hiddenSection(cards) {
  if (!cards.length) return null;
  return h(
    "section",
    { class: "codex__hidden", "aria-labelledby": "codex-hidden" },
    h("h2", { id: "codex-hidden", class: "codex__hidden-title serif" }, "히든"),
    h(
      "p",
      { class: "muted codex__intro" },
      "Ark에 기록되지 않은 자. 새 기록을 시작할 때 함께 데려갈 수 있고, 드물게 붉은 방에서도 만납니다.",
    ),
    h(
      "ul",
      { class: "codex__cards" },
      cards.map((card) =>
        h(
          "li",
          { "data-key": card.id },
          cardFace(card, { tag: "button", attrs: { "data-action": "open-card", "data-id": card.id } }),
        ),
      ),
    ),
  );
}

// 괴물 탭
function enemiesTab() {
  return h(
    "ol",
    { class: "codex__enemies" },
    ENEMIES.map((enemy) =>
      h(
        "li",
        { class: "codex-enemy", "data-key": enemy.id },
        h("img", {
          ...enemyArt(enemy.id, { sizes: "200px" }),
          class: "codex-enemy__art",
          alt: "",
        }),
        h(
          "p",
          { class: "label muted" },
          `${enemy.act}장 · ${{ normal: "괴물", elite: "정예", boss: "보스" }[enemy.tier]} · ${enemy.origin}`,
        ),
        h(
          "h2",
          { class: "codex-enemy__name" },
          h(
            "span",
            { class: "display fit", lang: "en", "aria-hidden": "true", style: { "--len": enemy.nameEn.length } },
            enemy.nameEn,
          ),
          h("span", { class: "serif" }, enemy.name),
        ),
        h("p", null, enemy.lore),
        h(
          "dl",
          { class: "codex-enemy__facts" },
          h("dt", null, "체력"),
          h("dd", null, enemy.hp[0] === enemy.hp[1] ? `${enemy.hp[0]}` : `${enemy.hp[0]}–${enemy.hp[1]}`),
          h("dt", null, "행동"),
          h(
            "dd",
            null,
            enemy.intents
              .map((i) => `${i.name}(${i.actions.map((a) => describeAction(a, { heads: enemy.heads })).join(", ")})`)
              .join(" → "),
          ),
          enemy.nemesis ? h("dt", null, "천적") : null,
          enemy.nemesis
            ? h(
                "dd",
                null,
                [
                  ...(enemy.nemesis.figures ?? []).map((s) => getFigure(s)?.name),
                  ...(enemy.nemesis.pantheons ?? []).map((s) => `${getPantheon(s)?.name}의 신들`),
                  ...(enemy.nemesis.domains ?? []).map((d) => `‘${d}’ 영역의 신`),
                ].join(", "),
                h("span", { class: "muted" }, ` — ${enemy.nemesis.note}`),
              )
            : null,
        ),
      ),
    ),
  );
}

// 무구 탭
function armamentsTab() {
  const hidden = HIDDEN_ARMAMENTS;
  return [
    h(
      "p",
      { class: "codex__intro muted" },
      "신화 속 무구는 전투에서 에너지를 써서 직접 휘두르고, 쓰고 나면 몇 턴 쉬어야 합니다. 주인 신의 카드를 낸 턴에 쓰면 더 강해집니다. ZERO가 먼저 만든 무구는 위키백과와 나무위키를 참고해 썼고, 나머지는 Ark의 유물 기록(유래·힘·대가)을 그대로 실었습니다. 무구마다 참고한 글과 출전은 ",
      creditsLink(),
      "에 모았습니다.",
    ),
    h(
      "ul",
      { class: "codex__arms" },
      [...ARMAMENTS, ...hidden].map((arm) =>
        h("li", { "data-key": arm.id }, armamentCard(arm, { heading: "h2", full: true })),
      ),
    ),
  ];
}

/** 전장: 성역 → 신역 → 아우터 유니버스, 그리고 이차원의 균열 */
function battlefieldsTab() {
  const names = (slugs) => slugs.map((slug) => getPantheon(slug)?.name).filter((name) => Boolean(name));
  return [
    h(
      "p",
      { class: "codex__intro muted" },
      "한 판은 장마다 그 영역의 전장 하나를 지납니다. 전장마다 효과가 하나 있고, 그 전장이 속한 신화권의 카드는 지형 공명으로 피해·방어·회복·침식이 25% 늘어납니다. 성역과 신역의 장소는 NewWorld의 신화·전설 여행지에서 골랐고, 소개에 참고한 위키백과 글은 ",
      creditsLink(),
      "에 모았습니다.",
    ),
    /** @type {const} */ (["sanctuary", "divine", "outer"]).map((realm) =>
      h(
        "section",
        { class: "codex__realm", "aria-labelledby": `realm-${realm}`, "data-key": realm },
        h(
          "h2",
          { id: `realm-${realm}`, class: "codex__realm-title serif" },
          `${REALMS[realm].act}장 · ${REALMS[realm].label}`,
          h("span", { class: "label muted", lang: "en" }, ` ${REALMS[realm].en}`),
        ),
        h("p", { class: "muted codex__intro" }, REALMS[realm].summary),
        h(
          "ul",
          { class: "codex__arms" },
          battlefieldsOf(realm).map((field) =>
            h(
              "li",
              { "data-key": field.id },
              battlefieldCard(field, { heading: "h3", pantheonNames: names(field.pantheons) }),
            ),
          ),
        ),
      ),
    ),
    h(
      "section",
      { class: "codex__realm", "aria-labelledby": "realm-rift" },
      h(
        "h2",
        { id: "realm-rift", class: "codex__realm-title serif" },
        REALMS.rift.label,
        h("span", { class: "label muted", lang: "en" }, ` ${REALMS.rift.en}`),
      ),
      h(
        "p",
        { class: "muted codex__intro" },
        `${REALMS.rift.summary} 균열에서는 지금 장과 다른 영역의 전장 하나가 그림자처럼 겹치고, 이기면 유물 둘 가운데 하나를 고릅니다.`,
      ),
    ),
  ];
}

// 세력 탭: 신화 계열마다 세력 이름과 3장·5장 효과를 표로
function factionsTab() {
  const rows = PANTHEONS.map((p) => ({ p, f: factionOf(p.slug), count: figuresOf(p.slug).length }));
  return [
    h(
      "p",
      { class: "codex__intro muted" },
      `같은 신화의 신을 덱에 ${TIERS[0]}장 모으면 1단계, ${TIERS[1]}장 모으면 2단계 세력의 힘이 전투에 붙습니다. 신이 많은 신화는 고유한 세력을, 나머지는 신화권의 공통 세력을 갖습니다.`,
    ),
    h(
      "div",
      { class: "guide__table-wrap", role: "region", "aria-labelledby": "faction-caption", tabindex: "0" },
      h(
        "table",
        { class: "codex__table" },
        h("caption", { id: "faction-caption" }, `신화 ${PANTHEONS.length}곳의 세력`),
        h(
          "thead",
          null,
          h(
            "tr",
            null,
            h("th", { scope: "col" }, "신화"),
            h("th", { scope: "col" }, "세력"),
            h("th", { scope: "col" }, `${TIERS[0]}장`),
            h("th", { scope: "col" }, `${TIERS[1]}장`),
            h("th", { scope: "col" }, "신과 영웅"),
          ),
        ),
        h(
          "tbody",
          null,
          rows.map(({ p, f, count }) =>
            h(
              "tr",
              { "data-key": p.slug },
              h("th", { scope: "row" }, p.name),
              h("td", null, h("strong", null, f.title), h("br"), h("span", { class: "muted" }, f.motto)),
              h("td", null, describePerk(f.perk, f.values[0])),
              h("td", null, describePerk(f.perk, f.values[1])),
              h("td", null, `${count}명`),
            ),
          ),
        ),
      ),
    ),
  ];
}

// 유물 탭
function relicsTab() {
  return h(
    "ul",
    { class: "codex__relics" },
    RELICS.map((relic) => h("li", { "data-key": relic.id }, relicCard(relic))),
  );
}

/**
 * 계보의 이름 하나. ZERO에 카드가 있는 인물이면 눌러서 카드 상세를 엽니다.
 * @param {import("#entities/figure/model/kin.js").Person} person
 */
const kinName = (person) =>
  person.slug && hasCard(person.slug)
    ? h(
        "button",
        { type: "button", class: "kin__name kin__name--card", "data-action": "open-card", "data-id": person.slug },
        person.name,
      )
    : h("span", { class: "kin__name" }, person.name);

/** @param {string | undefined} note */
const kinNote = (note) => (note ? h("span", { class: "muted" }, ` — ${note}`) : null);

/**
 * 계보의 사람 하나와 그 결합(배우자와 자녀). 자녀는 같은 모양으로 한 단계 안쪽에 둡니다.
 * @param {import("#entities/figure/model/kin.js").KinNode} node
 * @returns {Node}
 */
// 재귀: 자녀를 그릴 때 이 함수가 자기 자신을 다시 부릅니다(나무 모양 자료를 그리는 흔한 방법).
function kinPerson(node) {
  return h(
    "li",
    null,
    h("p", { class: "kin__who" }, kinName(node), kinNote(node.note)),
    node.unions?.length
      ? h(
          "ul",
          { class: "kin__unions" },
          node.unions.map((union) =>
            h(
              "li",
              null,
              h(
                "p",
                { class: "kin__union" },
                union.partner
                  ? [
                      h("span", { class: "kin__label muted" }, "배우자 "),
                      kinName(union.partner),
                      kinNote(union.partner.note),
                    ]
                  : h("span", { class: "kin__label muted" }, "홀로 낳은 자녀"),
                union.note ? h("span", { class: "muted" }, ` (${union.note})`) : null,
              ),
              union.children?.length ? h("ul", { class: "kin__children" }, union.children.map(kinPerson)) : null,
            ),
          ),
        )
      : null,
  );
}

/**
 * 계보: Ark에 기록된 신화 계열마다 집안 내력. 따로 받는 자료라 받은 뒤에 그립니다.
 * 펼친 계열이 다시 그릴 때 접히지 않도록 목록은 직접 관리하는 영역(data-morph="skip")에 둡니다.
 * @param {Ctx} ctx
 */
function kinTab(ctx) {
  if (!isKinLoaded())
    return h(
      "p",
      { class: "codex__intro muted", role: "status" },
      ctx.ui.kinError ? "계보를 받지 못했습니다. 잠시 뒤 다시 열어 주세요." : "계보를 받는 중입니다.",
    );
  return [
    h(
      "p",
      { class: "codex__intro muted" },
      `Ark에 기록된 신화 ${genealogies().length}곳의 집안 내력입니다. 신화를 펼쳐 보고, 이름을 누르면 그 인물의 카드를 봅니다.`,
    ),
    h(
      "div",
      { class: "codex__kin", "data-morph": "skip" },
      genealogies().map((genealogy) =>
        h(
          "details",
          { class: "kin" },
          h("summary", null, getPantheon(genealogy.pantheonSlug)?.name ?? genealogy.pantheonSlug),
          h("p", { class: "kin__source muted" }, `출전: ${genealogy.source}`),
          h("ul", { class: "kin__tree" }, genealogy.roots.map(kinPerson)),
        ),
      ),
    ),
  ];
}

// 도감 화면 그리기: 제목, 탭 줄, 탭마다의 패널
/** @param {Ctx} ctx */
function view(ctx) {
  const tab = ctx.ui.tab ?? "cards";
  return h(
    "section",
    { class: "codex" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "Codex"),
      h("h1", null, "도감"),
      h(
        "p",
        null,
        HAS_LEGENDS
          ? "Ark에 기록된 신과 영웅, 그리고 ZERO가 더한 전설의 영웅이 카드가 되었습니다. 카드를 누르면 소개와 함께 Ark 또는 위키백과로 이어집니다."
          : "Ark에 기록된 신과 영웅, 아더왕 전설과 천일야화의 인물이 모두 카드가 되었습니다. 카드를 누르면 소개와 함께 Ark로 이어집니다.",
      ),
    ),
    // 탭(tablist·tab·tabpanel): 고른 탭만 Tab 키로 들어가고(roving tabindex), 탭 사이는 화살표·Home·End로 옮깁니다.
    h(
      "div",
      { class: "codex__tabs", role: "tablist", "aria-label": "도감 구분" },
      TABS.map((t) =>
        h(
          "button",
          {
            type: "button",
            class: "chip",
            role: "tab",
            id: `codex-tab-${t.id}`,
            "aria-selected": tab === t.id ? "true" : "false",
            "aria-controls": `codex-panel-${t.id}`,
            tabindex: tab === t.id ? "0" : "-1",
            "data-action": "tab",
            "data-value": t.id,
          },
          t.label,
        ),
      ),
    ),
    // 탭마다 패널이 하나씩 있고, 고르지 않은 패널은 비운 채 hidden으로 둡니다.
    TABS.map((t) =>
      h(
        "div",
        {
          class: "codex__panel",
          role: "tabpanel",
          id: `codex-panel-${t.id}`,
          "aria-labelledby": `codex-tab-${t.id}`,
          tabindex: "0",
          hidden: tab !== t.id,
          "data-key": `panel-${t.id}`,
        },
        tab === t.id ? PANELS[/** @type {keyof typeof PANELS} */ (t.id)](ctx) : null,
      ),
    ),
  );
}

/** 탭마다 그릴 내용 */
const PANELS = {
  cards: cardsTab,
  enemies: enemiesTab,
  armaments: armamentsTab,
  battlefields: battlefieldsTab,
  factions: factionsTab,
  relics: relicsTab,
  kin: kinTab,
};

/**
 * 도감의 키보드 처리: / 로 찾기 칸에 가고, 탭 사이를 화살표(좌우)·Home·End로 옮기고 바로 엽니다. (WAI-ARIA APG 탭 패턴, 자동 활성화)
 * @param {Ctx} ctx @param {KeyboardEvent} event
 */
function tabKeydown(ctx, event) {
  const target = /** @type {HTMLElement} */ (event.target);
  // / 키: 찾기 칸으로 갑니다. 글자를 넣는 중이거나 조합 키(Ctrl·Meta·Alt)와 함께면 건드리지 않습니다.
  if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (target.matches?.("input, textarea, select, [contenteditable]")) return;
    // 브라우저의 빠른 찾기(Firefox)가 뜨거나 / 글자가 찾기 칸에 들어가지 않게 막습니다.
    event.preventDefault();
    // 찾기 칸은 카드 탭에만 있으므로 다른 탭이면 먼저 카드 탭을 엽니다(setUi는 바로 다시 그림).
    if ((ctx.ui.tab ?? "cards") !== "cards") ctx.setUi({ tab: "cards" });
    /** @type {HTMLElement | null} */ (document.getElementById("codex-query"))?.focus();
    return;
  }
  if (target.getAttribute?.("role") !== "tab" || !target.closest(".codex__tabs")) return;
  // 눌린 키에 따라 옮겨 갈 탭의 번호를 구합니다. 끝에서 더 가면 처음으로 돌아오게 나머지(%)를 씁니다.
  const ids = TABS.map((t) => t.id);
  const index = ids.indexOf(/** @type {string} */ (target.dataset.value));
  const to = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: ids.length - 1 }[event.key];
  if (to === undefined) return;
  event.preventDefault();
  const id = ids[(to + ids.length) % ids.length];
  ctx.setUi({ tab: id });
  /** @type {HTMLElement | null} */ (document.getElementById(`codex-tab-${id}`))?.focus();
}

/** @type {import("#app/render/app.js").Page} */
// 도감 화면의 규약 객체
export const codexPage = {
  title: () => "도감",
  surface: () => "light",
  context: () => "도감",
  view,
  afterRender: (ctx, main) => {
    const tab = ctx.ui.tab ?? "cards";
    if (tab === "cards") syncCardList(ctx, main);
    // 계보는 따로 받는 자료라, 처음 열 때 받은 뒤 다시 그립니다.
    if (tab === "kin" && !isKinLoaded() && !ctx.ui.kinError)
      loadKin()
        .then(() => ctx.setUi({ kinError: false }))
        .catch(() => ctx.setUi({ kinError: true }));
  },
  keydown: tabKeydown,
  actions: {
    tab: (ctx, el) => ctx.setUi({ tab: el.dataset.value }),
    continent: (ctx, el) => ctx.setUi({ continent: el.dataset.value }),
    aspect: (ctx, el) => ctx.setUi({ aspect: el.dataset.value }),
    element: (ctx, el) => ctx.setUi({ element: el.dataset.value }),
    "seen-only": (ctx) => ctx.setUi({ seenOnly: !ctx.ui.seenOnly }),
    source: (ctx, el) => ctx.setUi({ source: el.dataset.value }),
    "open-card": (ctx, el) => ctx.openCard(/** @type {string} */ (el.dataset.id)),
    "codex-more": (ctx, el) => {
      const main = /** @type {HTMLElement | null} */ (el.closest("main")); // 목록을 품은 본문 요소(JSDoc 단언)
      if (main) syncCardList(ctx, main, { more: true }); // 한 묶음 더 붙임
    },
  },
  inputs: {
    query: (ctx, el) => ctx.setUi({ query: el.value }),
  },
};
