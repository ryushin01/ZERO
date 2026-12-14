import { cardArt, FIGURE_CARDS } from "#entities/card/index.js";
import { ENEMIES } from "#entities/enemy/index.js";
import { FIGURES, PANTHEONS } from "#entities/figure/index.js";
import { RELICS } from "#entities/relic/index.js";
import { h, storage } from "#shared/lib/index.js";

import "./title-page.css";

/** 고리에 놓을 신들: 신화권이 고루 섞이도록 전설 카드를 골라 씁니다. */
const RING = FIGURE_CARDS.filter((c) => c.rarity === "legend").slice(0, 18);

/** 자리마다 크기를 조금씩 달리합니다 (고정값) */
const SIZES = [120, 96, 140, 104, 128, 92, 150, 112, 100, 136, 118, 90, 146, 108, 124, 98, 132, 114];

// 처음 화면 그리기
/** @param {import("#app/render/app.js").PageContext} ctx */
function view(ctx) {
  const { run, records, settings } = ctx;
  // 이어 할 판이 있는지(끝난 판은 이어 할 수 없음)
  const resumable = run && run.phase !== "victory" && run.phase !== "defeat";
  const motionOn = settings.motion === "on";

  return h(
    "section",
    { class: "title" },
    h(
      "div",
      { class: "title__stage" },
      h(
        "div",
        // 도는 고리는 장식이라 낭독기에서 숨기고, mount가 직접 움직이므로 다시 그리기(morph)가 건드리지 않게 합니다.
        { class: "title__ring", "aria-hidden": "true", "data-morph": "skip" },
        RING.map((card, index) => {
          return h(
            "figure",
            {
              class: "title__tile",
              // 크기·순서·전체 수를 CSS 변수로 넘깁니다(CSS가 자리와 크기를 계산).
              style: {
                "--w": `${SIZES[index % SIZES.length]}px`,
                "--i": index,
                "--n": RING.length,
              },
            },
            h("img", { ...cardArt(card, { sizes: `${SIZES[index % SIZES.length]}px`, eager: true }), alt: "" }),
            h("figcaption", { class: "label" }, card.nameEn),
          );
        }),
      ),
      h(
        "div",
        { class: "title__center" },
        h(
          "h1",
          { class: "title__heading" },
          h("span", { class: "display" }, "Zero"),
          // 보이는 제목은 "Zero"뿐이지만 낭독기에는 무엇을 하는 곳인지까지 읽어 줍니다.
          h("span", { class: "sr-only" }, " — 신화 덱빌딩"),
        ),
        h(
          "p",
          { class: "title__tagline" },
          h("span", { class: "display", lang: "en" }, "Every myth returns to zero, unless it is remembered."),
          h("span", { class: "serif" }, "기억하지 않으면, 모든 신화는 영(零)으로 돌아갑니다."),
        ),
        h(
          "div",
          { class: "actions" },
          resumable
            ? h(
                "a",
                { href: "#/run", class: "button button--solid" },
                "이어 하기",
                h("span", { class: "label" }, `${run.act}장 · ${run.stats.floors}층`),
              )
            : null,
          h("a", { href: "#/new", class: ["button", !resumable && "button--solid"] }, "새 기록 시작"),
        ),
        // 다른 놀이 방식은 큰 버튼 아래 글자 줄로 둡니다(큰 버튼은 한 판 하나만). 도움말은 위쪽 메뉴에 있습니다.
        h(
          "ul",
          { class: "title__modes", "aria-label": "다른 놀이" },
          h("li", null, h("a", { href: "#/new/daily" }, "오늘의 신화")),
          h("li", null, h("a", { href: "#/duel" }, "2인 듀얼")),
          // 피규어 게임은 시험 중이라, 들어가면 비밀번호를 먼저 묻습니다.
          h("li", null, h("a", { href: "#/skirmish" }, "피규어 게임")),
        ),
      ),
    ),
    // 저장이 막힌 브라우저(용량 초과·저장소 차단)에서는 눈에 보이는 안내도 둡니다. 평소에는 그리지 않습니다.
    storage.failed
      ? h(
          "p",
          { class: "notice title__storage" },
          "이 브라우저에 저장하지 못하고 있습니다. 탭을 닫으면 진행이 사라질 수 있으니, 도움말의 설정에서 기록을 파일로 내려받아 두세요.",
        )
      : null,
    h(
      "div",
      { class: "title__foot" },
      h(
        "p",
        { class: "label" },
        `신과 영웅 ${FIGURES.length} · 신화 ${PANTHEONS.length} · 괴물 ${ENEMIES.length} · 유물 ${RELICS.length}`,
        records.seen.length > 0 ? ` · 서가 복원 ${records.seen.length}/${FIGURES.length}` : "",
        records.runs > 0 ? ` · 지금까지 ${records.runs}판, 승리 ${records.wins}` : "",
      ),
      h(
        "button",
        {
          type: "button",
          class: "label title__motion",
          "data-action": "toggle-motion",
          // 켜짐·꺼짐을 낭독기에 알리는 토글 단추. 보이는 "· 켜짐" 글자는 같은 뜻이라 낭독기에서는 숨깁니다.
          "aria-pressed": motionOn ? "true" : "false",
        },
        "고리 움직임",
        h("span", { "aria-hidden": "true" }, motionOn ? " · 켜짐" : " · 꺼짐"),
      ),
    ),
  );
}

// 지금 첫 화면의 고리. 움직임 설정이 바뀌어 다시 그린 뒤 루프를 다시 켜거나 그대로 둡니다.
/** @type {{ sync: () => void } | null} */
let ring = null;

/**
 * 신들의 그림이 타원을 따라 천천히 돕니다. 움직임을 끄면 그 자리에 멈추고, 매 프레임 돌던 루프도 멈춥니다(배터리).
 * (쓰지 않는 매개변수는 이름 앞에 _를 붙여 린트가 "안 쓰는 변수"로 잡지 않게 합니다)
 * @param {import("#app/render/app.js").PageContext} _ctx @param {HTMLElement} main
 */
function mount(_ctx, main) {
  const tiles = /** @type {HTMLElement[]} */ ([...main.querySelectorAll(".title__tile")]);
  // 지금 각도, 예약한 프레임 번호(0이면 멈춤), 앞 프레임의 시각
  let angle = 0;
  let frame = 0;
  let last = performance.now();
  const moving = () => document.body.dataset.motion === "on";

  // 타일들을 타원 위에 놓습니다. 타원의 반지름은 화면 크기에 맞추되 너무 커지지 않게 묶습니다.
  const place = () => {
    const stage = /** @type {HTMLElement} */ (main.querySelector(".title__stage"));
    const rx = Math.min(stage.clientWidth * 0.44, 620);
    const ry = Math.min(stage.clientHeight * 0.4, 320);
    tiles.forEach((tile, index) => {
      // 타일마다 원 둘레를 고르게 나눈 각도. cos·sin으로 가로·세로 위치를 구합니다.
      const a = angle + (index / tiles.length) * Math.PI * 2;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      // 아래쪽일수록 앞으로: 크게 그리고 다른 타일 위에 놓습니다(원근감).
      const depth = (Math.sin(a) + 1) / 2;
      tile.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(0.82 + depth * 0.3).toFixed(3)})`;
      tile.style.zIndex = String(Math.round(depth * 100));
    });
  };

  // 한 프레임: 흐른 시간만큼 각도를 돌리고 다시 놓습니다. requestAnimationFrame이 다음 화면 갱신 때 다시 불러 줍니다.
  /** @param {number} now */
  const tick = (now) => {
    if (!moving()) {
      frame = 0;
      return;
    }
    // 탭을 오래 떠났다 돌아왔을 때 한꺼번에 많이 돌지 않게 한 프레임의 시간을 묶습니다.
    const dt = Math.min(64, now - last);
    last = now;
    angle += dt * 0.00004;
    place();
    frame = requestAnimationFrame(tick);
  };

  // 움직임이 켜져 있고 루프가 멈춘 상태면 다시 돌립니다.
  const start = () => {
    if (frame || !moving()) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  place();
  start();
  ring = { sync: start };
  window.addEventListener("resize", place);
  // 화면을 떠날 때의 정리: 예약한 프레임을 취소하고 리스너를 뗍니다(안 하면 보이지 않는 화면을 계속 계산함).
  return () => {
    cancelAnimationFrame(frame);
    frame = 0;
    ring = null;
    window.removeEventListener("resize", place);
  };
}

// 처음 화면의 규약 객체
/** @type {import("#app/render/app.js").Page} */
export const titlePage = {
  title: () => "신화 덱빌딩",
  surface: () => "dark",
  context: () => "",
  view,
  mount,

  // 움직임을 다시 켜면 멈춘 루프를 돌립니다. (끄면 다음 프레임에서 루프가 스스로 멈춤)
  afterRender: () => ring?.sync(),
  actions: {
    "toggle-motion": (ctx) => {
      const motion = ctx.settings.motion === "on" ? "off" : "on";
      ctx.setSettings({ motion });
      ctx.announce(motion === "on" ? "고리가 다시 돕니다." : "고리를 멈췄습니다.");
    },
  },
};
