// 피규어 게임(스커미시) 화면: 가림막(비밀번호) → 고르기(놀이 방식·판·군단) → 넘기기(2인 대전) → 판 → 결과
// 규칙은 model/skirmish.js의 순수 함수가 맡고, 이 파일은 상태를 그리고 누른 것을 규칙 함수로 넘기기만 합니다.
// 판의 상태는 이 화면의 임시 상태(ui.skirmish)에 두고 브라우저에도 저장해, 새로 고쳐도 이어 둡니다(2인 듀얼과 같은 방식).
import { ARMAMENTS, getArmament } from "#entities/armament/index.js";
import { ASPECTS, getCard } from "#entities/card/index.js";
import { runBot } from "../lib/autoplay.js";
import { isUnlocked, unlock } from "../lib/gate.js";
import { recordResult } from "../lib/stats.js";
import {
  ARMY_PANTHEONS,
  ARMY_POINTS,
  ARMY_SIZE,
  armyPoints,
  recommendArmy,
  recruitPoints,
  rosterOf,
  signatureGear,
  validateArmy,
} from "../model/army.js";
import { BOARDS, getBoard, hasBoard, sizeOf, terrainAt, TERRAINS } from "../model/boards.js";
import {
  botPick,
  canPick,
  createDraft,
  draftArmies,
  draftPoints,
  isDraftOver,
  pickRecruit,
  stopDraft,
} from "../model/draft.js";
import { cardName, pileOf, TACTIC } from "../model/cards.js";
import { cellName, keyOf } from "../model/hex.js";
import { boardLook, hueOf } from "../model/look.js";
import { activePower, canPower, POWERS, powerTargets, usePower } from "../model/powers.js";
import {
  attackPreview,
  attackUnit,
  canCommand,
  canUndoMove,
  canRally,
  canSwing,
  createSkirmish,
  discardCard,
  endSkirmishTurn,
  faithOf,
  healTargetsOf,
  healUnit,
  isEngaged,
  isSkirmishUsable,
  living,
  moveUnit,
  POWER_COST,
  rally,
  RALLY_COST,
  reachable,
  revealSkirmish,
  swingArmament,
  scenarioOf,
  SCENARIOS,
  SHRINES_TO_WIN,
  shrinesOf,
  targetsOf,
  unitAt,
  undoMove,
  unitOf,
} from "../model/skirmish.js";
import { ARMS_PER_UNIT, armsOf, gearPoints, gearText, KIND_LABEL, kindOf, pointsOf, RYUSHIN } from "../model/units.js";
import { STORAGE_KEYS } from "#shared/config/index.js";
import { ELEMENTS, h, randomSeed, renameLegacyIds, srOnly, storage } from "#shared/lib/index.js";
import { hideBoard, showBoard } from "#widgets/battle-stage/index.js";
import { isBlackholeSkipped } from "../model/intro-visit.js";
import { canShowBlackhole, mountBlackholeIntro } from "./blackhole/blackhole-intro.js";
import "./skirmish-page.css";

/**
 * @typedef {import("#app/render/app.js").PageContext} Ctx
 * @typedef {import("../model/skirmish.js").SkirmishState} State
 * @typedef {import("../model/skirmish.js").Recruit} Recruit
 * @typedef {import("../model/units.js").Unit} Unit
 * @typedef {import("../model/hex.js").Cell} Cell
 * @typedef {import("../model/look.js").Mark} Mark
 * @typedef {"expedition" | "versus"} Mode
 */

const MODES = /** @type {{ id: Mode, name: string, note: string }[]} */ ([
  {
    id: "expedition",
    name: "원정",
    note: "혼자서 군단을 이끌고 괴물과 싸웁니다. 8라운드 안에 시나리오의 목표를 이루면 이깁니다.",
  },
  {
    id: "versus",
    name: "2인 대전 · 신위 대결",
    note: "한 기기에서 번갈아 둡니다. 상대 지휘관을 쓰러뜨리거나 신전 셋을 차지하면 이깁니다.",
  },
]);

// ── 이 화면의 임시 상태 읽기 ──────────────────────────────────────────────

/** 문이 열렸는지. 저장소를 그릴 때마다 읽지 않게 한 번 열리면 기억해 둡니다. */
let opened = false;
const unlocked = () => (opened ||= isUnlocked());

/** @param {Ctx} ctx @returns {Mode} */
const modeOf = (ctx) => (ctx.ui.mode === "versus" ? "versus" : "expedition");
/** @param {Ctx} ctx */
const boardIdOf = (ctx) => (hasBoard(ctx.ui.boardId) ? ctx.ui.boardId : BOARDS[0].id);
/** 고른 원정 시나리오 @param {Ctx} ctx @returns {import("../model/skirmish.js").Scenario} */
const scenarioPick = (ctx) => SCENARIOS.find((x) => x.id === ctx.ui.scenario)?.id ?? "hunt";
/** 두 자리가 고른 계열 @param {Ctx} ctx @returns {[string, string]} */
const pantheonsOf = (ctx) => ctx.ui.pantheons ?? [ARMY_PANTHEONS[0].slug, ARMY_PANTHEONS[1].slug];
/** 그 자리의 군단: 손으로 짠 것이 있으면 그것, 없으면 계열의 추천 군단 @param {Ctx} ctx @param {number} side @returns {Recruit[]} */
const armyOf = (ctx, side) => ctx.ui.armies?.[side] ?? recommendArmy(pantheonsOf(ctx)[side]);

/** 저장해 둔 판을 읽습니다. 모양이 맞지 않으면 버립니다. @returns {State | null} */
function savedSkirmish() {
  // 히든 인물 id가 바뀌기 전에 저장한 판도 유닛을 새 id로 옮겨 이어 둡니다.
  const saved = renameLegacyIds(storage.read(STORAGE_KEYS.skirmish, null));
  // 봇의 차례에 저장됐다면(창을 닫았던 경우 등) 봇이 마저 둡니다.
  return isSkirmishUsable(saved) ? runBot(saved) : null;
}
/** 지금 판. 이 화면에서 아직 정한 적이 없으면(새로 고침 등) 저장해 둔 판을 이어 둡니다. @param {Ctx} ctx @returns {State | null} */
const stateOf = (ctx) => (ctx.ui.skirmish === undefined ? savedSkirmish() : ctx.ui.skirmish);

/** 판을 바꾸고 저장합니다. null이면 지웁니다. @param {Ctx} ctx @param {State | null} skirmish @param {Record<string, any>} [more] 함께 바꿀 임시 상태 */
function setSkirmish(ctx, skirmish, more = {}) {
  ctx.setUi({ skirmish, ...more });
  if (skirmish) storage.write(STORAGE_KEYS.skirmish, skirmish);
  else storage.remove(STORAGE_KEYS.skirmish);
}

/** 편의 이름: 원정은 아군·괴물, 대전은 플레이어 1·2 @param {State} state @param {0 | 1} side */
const sideName = (state, side) =>
  state.mode === "expedition"
    ? side === 0
      ? "아군"
      : "괴물"
    : state.bot && side === 1
      ? "봇"
      : `플레이어 ${side + 1}`;

/** 지금 고른 내 유닛(없거나 쓰러졌으면 null) @param {Ctx} ctx @param {State} state */
function selectedOf(ctx, state) {
  const unit = ctx.ui.selected ? unitOf(state, ctx.ui.selected) : undefined;
  return unit && unit.side === state.active ? unit : null;
}

/**
 * 고른 유닛이 지금 할 수 있는 일: 갈 수 있는 칸, 칠 수 있는 적, 회복시킬 수 있는 아군
 * @param {State} state @param {Unit | null} unit
 */
function optionsOf(state, unit) {
  const ok = Boolean(unit) && canCommand(state, /** @type {Unit} */ (unit).uid).ok;
  const u = /** @type {Unit} */ (unit);
  return {
    // 이동은 아직 움직이지도 행동하지도 않았을 때만
    reach: ok && !u.moved && !u.acted ? reachable(state, u) : new Map(),
    targets: ok && !u.acted ? targetsOf(state, u) : [],
    heals: ok && !u.acted && u.mend ? healTargetsOf(state, u) : [],
  };
}

// ── 가림막 ────────────────────────────────────────────────────────────────

/** @param {Ctx} ctx */
function lockView(ctx) {
  const error = ctx.ui.passError ?? "";
  return h(
    "section",
    { class: "skirmish skirmish--lock" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "Skirmish"),
      h("h1", null, "피규어 게임"),
      h("p", null, "아직 시험 중인 놀이입니다. 받은 비밀번호를 넣으면 들어갈 수 있습니다."),
    ),
    // <form> 안에서 Enter를 누르면 브라우저가 제출 버튼을 누른 것으로 쳐 주므로, 버튼의 동작 하나로 둘 다 받습니다.
    h(
      "form",
      { class: "sk-lock" },
      h("label", { for: "sk-pass" }, "비밀번호"),
      h("input", {
        id: "sk-pass",
        type: "password",
        autocomplete: "off",
        // 틀렸을 때는 칸이 잘못됐다고 알리고(aria-invalid), 아래 안내 글을 이 칸의 설명으로 잇습니다.
        "aria-invalid": error ? "true" : null,
        "aria-describedby": "sk-pass-note",
      }),
      h("p", { id: "sk-pass-note", class: "sk-lock__note" }, error || "이 브라우저에서는 한 번만 넣으면 됩니다."),
      h("button", { type: "submit", class: "button button--solid", "data-action": "sk-unlock" }, "들어가기"),
    ),
    h("div", { class: "actions" }, h("a", { href: "#/", class: "button button--quiet" }, "처음 화면으로")),
  );
}

// ── 고르기 ────────────────────────────────────────────────────────────────

/**
 * 선택 상자 하나(레이블과 함께)
 * @param {string} id @param {string} label @param {string} input data-input 이름
 * @param {{ value: string, text: string }[]} options @param {string} chosen
 */
function picker(id, label, input, options, chosen) {
  return h(
    "div",
    { class: "sk-field" },
    h("label", { for: id }, label),
    h(
      "select",
      { id, "data-input": input },
      options.map((option) => h("option", { value: option.value, selected: option.value === chosen }, option.text)),
    ),
  );
}

/** 군단 한 자리: 계열 고르기, 유닛 목록(지휘관·장비·빼기), 인물 더하기 @param {Ctx} ctx @param {0 | 1} side @param {string} legend */
function seat(ctx, side, legend) {
  const pantheon = pantheonsOf(ctx)[side];
  const army = armyOf(ctx, side);
  const custom = Boolean(ctx.ui.armies?.[side]);
  const check = validateArmy(army);
  const points = armyPoints(army);
  // 더할 수 있는 인물: 그 계열에서 아직 군단에 없는 인물
  const bench = rosterOf(pantheon).filter((card) => !army.some((recruit) => recruit.slug === card.id));
  return h(
    "fieldset",
    { class: "sk-seat" },
    h("legend", { class: "serif" }, legend),
    picker(
      `sk-pantheon-${side}`,
      "신화",
      `sk-pantheon-${side}`,
      ARMY_PANTHEONS.map((p) => ({ value: p.slug, text: p.name })),
      pantheon,
    ),
    h(
      "p",
      { class: "label" },
      `${custom ? "직접 짠 군단" : "추천 군단"} · 유닛 ${army.length}/${ARMY_SIZE} · 신위 ${points}/${ARMY_POINTS}`,
    ),
    h(
      "ul",
      { class: "sk-army", "aria-label": `${legend} 유닛` },
      army.map((recruit) => {
        const name = getCard(recruit.slug).name;
        const signature = signatureGear(recruit.slug);
        const hasGear = Boolean(signature.arms?.length || signature.partner);
        const arms = armsOf(recruit.gear ?? {});
        const geared = gearPoints(recruit.gear ?? {}) > 0;
        return h(
          "li",
          { "data-key": recruit.slug, class: "sk-army__row" },
          h(
            "span",
            { class: "sk-army__name" },
            name,
            h(
              "span",
              { class: "label muted" },
              ` ${recruit.leader ? "지휘관 · " : ""}신위 ${recruitPoints(recruit)}${geared ? " · 장비" : ""}`,
            ),
          ),
          h(
            "span",
            { class: "sk-army__tools" },
            recruit.leader
              ? null
              : h(
                  "button",
                  {
                    type: "button",
                    class: "sk-chip",
                    "data-action": "sk-leader",
                    "data-side": side,
                    "data-slug": recruit.slug,
                  },
                  srOnly(`${name}: `),
                  "지휘관",
                ),
            hasGear
              ? h(
                  "button",
                  {
                    type: "button",
                    class: "sk-chip",
                    "data-action": "sk-gear",
                    "data-side": side,
                    "data-slug": recruit.slug,
                    // 켜고 끄는 버튼은 aria-pressed로 지금 상태를 알립니다.
                    "aria-pressed": geared ? "true" : "false",
                  },
                  srOnly(`${name}: `),
                  geared ? "장비 떼기" : `장비 +${gearPoints(signature)}`,
                )
              : null,
            h(
              "button",
              {
                type: "button",
                class: "sk-chip",
                "data-action": "sk-drop",
                "data-side": side,
                "data-slug": recruit.slug,
              },
              srOnly(`${name}: `),
              "빼기",
            ),
          ),
          // 든 무구(다섯 점까지): 하나씩 떼는 버튼과 더하는 고르기. 유신은 장비 없이 정해 둔 능력치로 싸웁니다.
          recruit.slug === RYUSHIN ? null : armsRow(side, recruit.slug, name, arms),
        );
      }),
    ),
    // 유신: 신위를 모두 쓰는 절대자. 혼자(불사조의 군주와 함께) 상대 군단과 싸웁니다.
    h(
      "button",
      {
        type: "button",
        class: "button button--quiet",
        "data-action": "sk-ryushin",
        "data-side": side,
        "aria-pressed": army.some((recruit) => recruit.slug === RYUSHIN) ? "true" : "false",
      },
      "유신으로 혼자 싸우기",
    ),
    bench.length
      ? picker(
          `sk-add-${side}`,
          "인물 더하기",
          `sk-add-${side}`,
          [
            { value: "", text: "고르기" },
            ...bench.map((card) => ({ value: card.id, text: `${card.name} · 신위 ${pointsOf(card.id)}` })),
          ],
          "",
        )
      : null,
    // 규칙에 안 맞으면 이유를 보이고, 시작 버튼의 설명으로도 씁니다.
    check.ok ? null : h("p", { class: "sk-seat__error", id: `sk-error-${side}` }, check.reason),
    custom
      ? h(
          "button",
          { type: "button", class: "button button--quiet", "data-action": "sk-recommend", "data-side": side },
          "추천 군단으로 되돌리기",
        )
      : null,
  );
}

/**
 * 유닛 한 명의 무구 줄: 든 무구마다 떼기 버튼, 다섯 점이 안 되면 더하기 고르기
 * @param {0 | 1} side @param {string} slug @param {string} name @param {string[]} arms
 */
function armsRow(side, slug, name, arms) {
  const id = `sk-arm-${side}-${slug}`;
  return h(
    "div",
    { class: "sk-army__arms" },
    arms.map((armId) =>
      h(
        "button",
        {
          type: "button",
          class: "sk-chip",
          "data-key": armId,
          "data-action": "sk-arm-drop",
          "data-side": side,
          "data-slug": slug,
          "data-arm": armId,
        },
        srOnly(`${name}: `),
        `${getArmament(armId).name} 떼기`,
      ),
    ),
    arms.length < ARMS_PER_UNIT
      ? h(
          "span",
          { class: "sk-field sk-field--inline" },
          h("label", { for: id }, srOnly(`${name}: `), `무구 더하기 ${arms.length}/${ARMS_PER_UNIT}`),
          h(
            "select",
            { id, "data-input": `sk-arm-${side}`, "data-slug": slug },
            [{ value: "", text: "고르기" }]
              .concat(
                ARMAMENTS.filter((arm) => !arms.includes(arm.id)).map((arm) => ({
                  value: arm.id,
                  // 무구 하나의 신위 = 에너지 비용 + 1, 주인이면 한 단계 더 강함
                  text: `${arm.name} · 신위 ${arm.cost + 1}${arm.owners.includes(slug) ? " · 주인" : ""}`,
                })),
              )
              .map((option) => h("option", { value: option.value, selected: option.value === "" }, option.text)),
          ),
        )
      : null,
  );
}

/** @param {Ctx} ctx */
function setupView(ctx) {
  const mode = modeOf(ctx);
  const board = getBoard(boardIdOf(ctx));
  const { cols, rows } = sizeOf(board);
  const sides = /** @type {(0 | 1)[]} */ (mode === "versus" ? [0, 1] : [0]);
  const ready = sides.every((side) => validateArmy(armyOf(ctx, side)).ok);
  return h(
    "section",
    { class: "skirmish" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "Skirmish"),
      h("h1", null, "피규어 게임"),
      h("p", null, "육각 판 위에서 신화의 인물들을 움직여 겨룹니다. 지금은 3D 모델 대신 색 막대가 인물을 대신합니다."),
    ),
    h(
      "div",
      { class: "sk-setup" },
      h(
        "fieldset",
        { class: "sk-seat" },
        h("legend", { class: "serif" }, "놀이"),
        picker(
          "sk-mode",
          "놀이 방식",
          "sk-mode",
          MODES.map((m) => ({ value: m.id, text: m.name })),
          mode,
        ),
        h("p", null, MODES.find((m) => m.id === mode)?.note),
        // 2인 대전은 플레이어 2 자리에 봇을 앉혀 혼자 둘 수도 있습니다.
        mode === "versus"
          ? picker(
              "sk-opponent",
              "상대",
              "sk-opponent",
              [
                { value: "human", text: "사람(한 기기에서 번갈아)" },
                { value: "bot", text: "봇" },
              ],
              ctx.ui.bot ? "bot" : "human",
            )
          : // 원정은 시나리오를 고릅니다.
            picker(
              "sk-scenario",
              "시나리오",
              "sk-scenario",
              SCENARIOS.map((x) => ({ value: x.id, text: `${x.name} · ${x.goal}` })),
              scenarioPick(ctx),
            ),
        picker(
          "sk-board",
          "전장",
          "sk-board",
          BOARDS.map((b) => ({ value: b.id, text: `${b.realm} · ${b.name} · ${b.difficulty}` })),
          board.id,
        ),
        h("p", null, `${board.summary} (${cols}×${rows}칸)`),
        // 선택 규칙: 명령 카드 덱(docs/skirmish-rules.md 16절)
        h(
          "div",
          { class: "sk-field sk-field--check" },
          h("input", {
            type: "checkbox",
            id: "sk-cards",
            "data-input": "sk-cards",
            checked: Boolean(ctx.ui.cards),
            "aria-describedby": "sk-cards-hint",
          }),
          h("label", { for: "sk-cards" }, "명령 카드 덱 쓰기"),
          h(
            "p",
            { id: "sk-cards-hint" },
            "유닛을 깨울 때마다 그 유닛의 명령 카드나 전술 카드를 냅니다. 차례마다 손을 5장까지 채우고, 버리면 신앙 1을 얻습니다.",
          ),
        ),
      ),
      sides.map((side) =>
        seat(
          ctx,
          side,
          mode !== "versus" ? "내 군단" : side === 1 && ctx.ui.bot ? "봇의 군단" : `플레이어 ${side + 1}의 군단`,
        ),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      h(
        "button",
        {
          type: "button",
          class: "button button--solid",
          "data-action": "sk-start",
          // 못 누르는 버튼도 초점은 받게 aria-disabled를 씁니다(누르면 이유를 읽어 줌).
          "aria-disabled": ready ? null : "true",
        },
        "판 시작",
      ),
      // 2인 대전은 같은 후보를 놓고 번갈아 뽑아 군단을 짤 수도 있습니다.
      mode === "versus"
        ? h("button", { type: "button", class: "button", "data-action": "sk-draft" }, "드래프트로 군단 뽑기")
        : null,
      canShowBlackhole()
        ? h("button", { type: "button", class: "button button--quiet", "data-action": "sk-intro" }, "인트로 다시 보기")
        : null,
      h("a", { href: "#/", class: "button button--quiet" }, "처음 화면으로"),
    ),
  );
}

// ── 드래프트 ──────────────────────────────────────────────────────────────

/** @typedef {import("../model/draft.js").Draft} Draft */

/** 지금 드래프트(없으면 null) @param {Ctx} ctx @returns {Draft | null} */
const draftOf = (ctx) => ctx.ui.draft ?? null;

/** 후보 한 명의 소개: 종류·계열·속성·신위, 지휘관이 됐을 때의 권능 @param {string} slug */
function candidateText(slug) {
  const card = getCard(slug);
  const kind = kindOf(slug);
  const aspect = /** @type {keyof typeof ASPECTS} */ (card.aspect);
  return `${KIND_LABEL[kind] ?? "인물"} · ${ASPECTS[aspect]?.label ?? ""} · ${card.element ? ELEMENTS[card.element].label : ""} · 신위 ${pointsOf(slug)} · 권능 ${(POWERS[aspect] ?? POWERS.war).name}`;
}

/** 번갈아 뽑는 화면: 남은 후보(버튼)와 두 사람이 뽑은 인물 @param {Draft} draft */
function draftView(draft) {
  const over = isDraftOver(draft);
  return h(
    "section",
    { class: "skirmish" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "Draft"),
      h("h1", null, over ? "드래프트 끝" : `플레이어 ${draft.turn === 0 ? "1이" : "2가"} 뽑을 차례`),
      h(
        "p",
        null,
        `같은 후보를 놓고 번갈아 한 명씩 뽑습니다. 먼저 뽑은 인물이 지휘관이 되고, 신위 ${ARMY_POINTS}점·유닛 ${ARMY_SIZE}명까지입니다. 남은 신위로 장비는 알아서 끼웁니다.`,
      ),
    ),
    h(
      "div",
      { class: "sk-setup" },
      /** @type {(0 | 1)[]} */ ([0, 1]).map((side) =>
        h(
          "section",
          { class: "sk-seat", "aria-label": `플레이어 ${side + 1}이 뽑은 인물` },
          h("h2", { class: "serif" }, `플레이어 ${side + 1}`),
          h(
            "p",
            { class: "label" },
            `유닛 ${draft.picks[side].length}/${ARMY_SIZE} · 신위 ${draftPoints(draft, side)}/${ARMY_POINTS}${draft.done[side] ? " · 다 뽑음" : ""}`,
          ),
          h(
            "ol",
            { class: "sk-army" },
            draft.picks[side].map((slug, i) =>
              h(
                "li",
                { "data-key": slug, class: "sk-army__row" },
                h(
                  "span",
                  { class: "sk-army__name" },
                  getCard(slug).name,
                  h("span", { class: "label muted" }, ` ${i === 0 ? "지휘관 · " : ""}신위 ${pointsOf(slug)}`),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
    over
      ? null
      : h(
          "ul",
          { class: "sk-pool", "aria-label": "남은 후보" },
          draft.pool.map((slug) =>
            h(
              "li",
              { "data-key": slug },
              h(
                "button",
                {
                  type: "button",
                  class: "sk-pool__pick",
                  "data-action": "sk-pick",
                  "data-slug": slug,
                  "aria-disabled": canPick(draft, slug).ok ? null : "true",
                },
                h("span", { class: "serif" }, getCard(slug).name),
                h("span", { class: "label" }, candidateText(slug)),
              ),
            ),
          ),
        ),
    h(
      "div",
      { class: "actions" },
      over
        ? h(
            "button",
            { type: "button", class: "button button--solid", "data-action": "sk-draft-start" },
            "이 군단으로 판 시작",
          )
        : h(
            "button",
            {
              type: "button",
              class: "button",
              "data-action": "sk-draft-stop",
              "aria-disabled": draft.picks[draft.turn].length ? null : "true",
            },
            "그만 뽑기",
          ),
      h(
        "button",
        { type: "button", class: "button button--quiet", "data-action": "sk-draft-quit" },
        "드래프트 그만두기",
      ),
    ),
  );
}

// ── 판 ────────────────────────────────────────────────────────────────────

/** 유닛 한 줄 설명(목록·읽어 주기용) @param {Unit} unit */
const unitLine = (unit) =>
  `${unit.name}${unit.leader ? (unit.source === "enemy" ? "(우두머리)" : "(지휘관)") : ""} · 체력 ${unit.hp}/${unit.maxHp} · ${cellName(unit.pos)}`;

/** 약화·취약·침식 표시 @param {Unit} unit */
function statusText(unit) {
  const { weak, vulnerable, erosion } = unit.statuses;
  return [weak ? `약화 ${weak}` : "", vulnerable ? `취약 ${vulnerable}` : "", erosion ? `침식 ${erosion}` : ""]
    .filter(Boolean)
    .join(" · ");
}

/** 막대와 같은 색의 점(목록에서 어느 막대인지 알아보게) @param {Unit} unit */
const swatch = (unit) =>
  h("span", {
    class: "sk-swatch",
    "data-side": unit.side,
    style: { "--hue": String(hueOf(unit)) },
    "aria-hidden": "true",
  });

/**
 * 육각 판. 칸마다 버튼 하나이고, 이름(aria-label)에 자리·지형·서 있는 유닛·할 수 있는 일을 담습니다.
 * Tab으로는 판에 한 번만 들어오고(지금 칸만 tabindex 0), 판 안에서는 화살표로 옮깁니다.
 * @param {Ctx} ctx @param {State} state @param {Map<string, Mark>} marks
 */
function boardView(ctx, state, marks) {
  const board = getBoard(state.boardId);
  const { cols, rows } = sizeOf(board);
  const cursor = ctx.ui.cursor ?? keyOf(living(state, state.active)[0]?.pos ?? { c: 0, r: 0 });
  // 공격 미리보기는 고른 유닛으로 칠 때만(권능의 대상을 고르는 중에는 주사위를 굴리지 않음)
  const attacker = aimOf(ctx, state).length ? null : selectedOf(ctx, state);
  return h(
    "div",
    { class: "sk-board", role: "group", "aria-label": `${board.name} 판`, style: { "--cols": String(cols) } },
    Array.from({ length: rows }, (_, r) =>
      h(
        "div",
        { class: "sk-board__row", "data-key": `row-${r}` },
        Array.from({ length: cols }, (_, c) => {
          const cell = { c, r };
          const key = keyOf(cell);
          const terrain = terrainAt(board, cell) ?? "plain";
          const info = TERRAINS[terrain];
          const unit = unitAt(state, cell);
          const mark = marks.get(key) ?? "";
          const label = [
            cellName(cell),
            info.label,
            unit ? `${sideName(state, unit.side)} ${unit.name}(체력 ${unit.hp})` : "",
            state.shrines[key] === undefined ? "" : `${sideName(state, state.shrines[key])}이 차지함`,
            mark === "reach" ? "이동 가능" : mark === "target" ? "공격 가능" : mark === "selected" ? "고름" : "",
            mark === "target" && attacker && unit ? previewText(state, attacker, unit) : "",
          ]
            .filter(Boolean)
            .join(" · ");
          return h(
            "button",
            {
              type: "button",
              class: "sk-hex",
              "data-key": key,
              "data-action": "sk-cell",
              "data-cell": key,
              "data-terrain": terrain,
              "data-mark": mark || null,
              "aria-label": label,
              tabindex: key === cursor ? "0" : "-1",
            },
            h(
              "span",
              { class: "sk-hex__face" },
              unit
                ? h(
                    "span",
                    { class: "sk-token", "data-side": unit.side, style: { "--hue": String(hueOf(unit)) } },
                    // 이름의 첫 글자와 남은 체력. 편은 색이 아니라 테두리 모양으로도 가릅니다.
                    // 글자는 CSS가 data-text에서 꺼내 그립니다(버튼의 이름은 aria-label이 온전히 맡음).
                    h("span", { class: "sk-token__name", "data-text": [...unit.name][0] }),
                    h("span", { class: "sk-token__hp", "data-text": String(unit.hp) }),
                  )
                : h("span", { class: "sk-hex__mark", lang: "zh-Hant" }, info.mark),
            ),
          );
        }),
      ),
    ),
  );
}

/**
 * 공격 미리보기 한 줄: 굴릴 주사위, 기대 피해, 쓰러뜨릴 확률, 붙는 효과
 * @param {State} state @param {Unit} attacker @param {Unit} foe
 */
function previewText(state, attacker, foe) {
  const odds = attackPreview(state, attacker, foe);
  const kill = Math.round(odds.kill * 100);
  return `공격 주사위 ${odds.attack} · 방어 주사위 ${odds.defense} · 기대 피해 ${odds.expected.toFixed(1)} · 쓰러뜨릴 확률 ${kill}%${
    odds.tags.length ? ` (${odds.tags.join(", ")})` : ""
  }`;
}

/** 고른 유닛의 능력치와 할 수 있는 일(공격·회복 버튼) @param {State} state @param {Unit | null} unit @param {ReturnType<typeof optionsOf>} options */
function unitPanel(state, unit, options) {
  if (!unit)
    return h(
      "section",
      { class: "sk-panel", "aria-label": "고른 유닛" },
      h("p", { class: "muted" }, "판이나 아래 목록에서 내 유닛을 고르세요. 화살표로 칸을 옮기고 Enter로 고릅니다."),
    );
  const gear = gearText(unit);
  const statuses = statusText(unit);
  const done = unit.moved && unit.acted;
  return h(
    "section",
    { class: "sk-panel", "aria-label": "고른 유닛" },
    h("h2", { class: "serif" }, swatch(unit), unit.name, unit.leader ? h("span", { class: "label" }, " 지휘관") : null),
    h(
      "p",
      { class: "label" },
      `${KIND_LABEL[unit.kind] ?? "유닛"}${unit.element ? ` · ${ELEMENTS[unit.element].label}` : ""} · 체력 ${unit.hp}/${unit.maxHp} · 공격 ${unit.atk} · 방어 ${unit.def} · 이동 ${unit.move} · 사거리 ${unit.range}`,
    ),
    gear ? h("p", { class: "label muted" }, gear) : null,
    statuses ? h("p", { class: "label" }, statuses) : null,
    unit.blessed ? h("p", { class: "label" }, "돌파 준비됨: 다음 공격 주사위 +2") : null,
    unit.warded ? h("p", { class: "label" }, "방패의 벽: 방어 주사위 +1") : null,
    isEngaged(state, unit)
      ? h("p", { class: "label" }, `교전 중: 붙은 적만 칠 수 있습니다${unit.flying ? "" : " · 이동 −1"}`)
      : null,
    h(
      "p",
      { class: "muted" },
      done
        ? "이번 차례에 할 일을 마쳤습니다."
        : options.reach.size
          ? "점(·)이 찍힌 칸으로 움직이거나, 가위표(×)가 찍힌 적을 공격하세요."
          : options.targets.length
            ? "닿는 적을 공격할 수 있습니다."
            : "지금은 할 수 있는 일이 없습니다.",
    ),
    h(
      "div",
      { class: "sk-panel__acts" },
      options.targets.map((foe) =>
        h(
          "button",
          {
            type: "button",
            class: "button",
            "data-key": `a-${foe.uid}`,
            "data-action": "sk-attack",
            "data-uid": foe.uid,
          },
          `공격: ${foe.name}(체력 ${foe.hp}) · ${cellName(foe.pos)}`,
          // 미리보기: 굴리기 전에 이길 만한 공격인지 봅니다(버튼 이름에도 함께 읽힘).
          h("span", { class: "label sk-panel__odds" }, previewText(state, unit, foe)),
        ),
      ),
      options.heals.map((ally) =>
        h(
          "button",
          {
            type: "button",
            class: "button",
            "data-key": `h-${ally.uid}`,
            "data-action": "sk-heal",
            "data-uid": ally.uid,
          },
          `회복: ${ally.name}(체력 ${ally.hp}/${ally.maxHp})`,
        ),
      ),
      // 든 무구마다 휘두르기 버튼 하나(쉬는 라운드도 무구마다 따로)
      armsOf(unit.gear).map((armId) => swingButton(state, unit, armId)),
      h("button", { type: "button", class: "button button--quiet", "data-action": "sk-clear" }, "고르기 취소"),
    ),
  );
}

/**
 * 무구 휘두르기 버튼(그 무구 하나). 못 쓸 때도 초점은 받게 aria-disabled로 두고, 누르면 이유를 읽어 줍니다.
 * @param {State} state @param {Unit} unit @param {string} armId
 */
function swingButton(state, unit, armId) {
  const check = canSwing(state, unit.uid, armId);
  if (!check.swing) return null;
  const aim = check.targets.length ? ` → ${check.targets.map((t) => t.name).join(", ")}` : "";
  return h(
    "button",
    {
      type: "button",
      class: "button",
      "data-key": `s-${unit.uid}-${armId}`,
      "data-action": "sk-swing",
      "data-arm": armId,
      "aria-disabled": check.ok ? null : "true",
    },
    `무구 휘두르기: ${getArmament(armId).name} — ${check.swing.label}${aim} (신앙 ${check.swing.cost})`,
  );
}

/**
 * 명령 카드 손(카드 덱을 쓰는 판만). 카드마다 버리기 버튼이 있고, 버리면 신앙 1을 얻습니다.
 * @param {State} state
 */
function handView(state) {
  const pile = pileOf(state, state.active);
  if (!pile) return null;
  return h(
    "section",
    { class: "sk-hand", "aria-labelledby": "sk-hand-title" },
    h(
      "h2",
      { class: "label", id: "sk-hand-title" },
      `명령 카드 ${pile.hand.length}장 · 뽑을 더미 ${pile.deck.length} · 버린 더미 ${pile.discard.length}`,
    ),
    h(
      "ul",
      null,
      pile.hand.map((card, i) =>
        h(
          "li",
          { "data-key": `${card}-${i}` },
          h("span", null, card === TACTIC ? "전술(아무 유닛)" : cardName(state, card)),
          h(
            "button",
            {
              type: "button",
              class: "button button--quiet",
              "data-action": "sk-discard",
              "data-index": String(i),
              // 화면 낭독기 이름은 보이는 글을 품어야 합니다(음성 명령으로 누를 때 같은 말로 찾게).
              "aria-label": `${card === TACTIC ? "전술" : cardName(state, card)} 카드 버리기 · 신앙 +1`,
            },
            "버리기 · 신앙 +1",
          ),
        ),
      ),
    ),
  );
}

/** 한쪽의 유닛 목록. 내 차례인 쪽은 눌러서 고를 수 있습니다. @param {State} state @param {0 | 1} side @param {Unit | null} selected */
function roster(state, side, selected) {
  const mine = side === state.active;
  return h(
    "section",
    { class: "sk-roster" },
    h("h2", { class: "label" }, `${sideName(state, side)} · 신전 ${shrinesOf(state, side)}`),
    h(
      "ul",
      null,
      living(state, side).map((unit) => {
        const note = unit.moved && unit.acted ? " · 마침" : unit.moved ? " · 이동함" : "";
        return h(
          "li",
          { "data-key": unit.uid },
          mine
            ? h(
                "button",
                {
                  type: "button",
                  class: "sk-roster__unit",
                  "data-action": "sk-select",
                  "data-uid": unit.uid,
                  "aria-pressed": selected?.uid === unit.uid ? "true" : "false",
                },
                swatch(unit),
                `${unitLine(unit)}${note}`,
              )
            : h("span", { class: "sk-roster__unit" }, swatch(unit), unitLine(unit)),
        );
      }),
    ),
  );
}

/** @param {Ctx} ctx @param {State} state */
function playView(ctx, state) {
  const board = getBoard(state.boardId);
  const selected = selectedOf(ctx, state);
  const options = optionsOf(state, selected);
  const found = activePower(state);
  const aim = aimOf(ctx, state);
  return h(
    "section",
    { class: "skirmish skirmish--play" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, `Round ${state.round}`),
      h("h1", null, state.mode === "versus" ? `${sideName(state, state.active)}의 차례` : board.name),
    ),
    h(
      "div",
      { class: "sk-bar" },
      h(
        "p",
        { class: "label" },
        `라운드 ${Math.min(state.round, state.maxRounds)}/${state.maxRounds} · 남은 명령 ${state.commands}`,
        // 2인 대전은 유닛 하나씩 번갈아 움직이므로 상대가 이번 라운드에 남긴 명령도 보입니다.
        state.mode === "versus" ? `(상대 ${state.waiting ?? 0})` : "",
        ` · 신앙 ${faithOf(state, state.active)}`,
        state.mode === "versus"
          ? ` · 신전 ${shrinesOf(state, 0)} : ${shrinesOf(state, 1)} (${SHRINES_TO_WIN}곳이면 승리)`
          : ` · ${SCENARIOS.find((x) => x.id === scenarioOf(state))?.goal ?? ""}`,
      ),
      h(
        "div",
        { class: "sk-bar__acts" },
        // 이동 되돌리기: 바로 앞에 움직인 뒤 다른 일이 없을 때만 보입니다(주사위를 굴린 뒤에는 되돌릴 수 없음).
        canUndoMove(state)
          ? h("button", { type: "button", class: "button button--quiet", "data-action": "sk-undo" }, "이동 되돌리기")
          : null,
        // 신앙을 쓰는 두 가지. 못 쓸 때도 초점은 받게 aria-disabled로 두고, 누르면 이유를 읽어 줍니다.
        h(
          "button",
          {
            type: "button",
            class: "button",
            "data-action": "sk-rally",
            "aria-disabled": canRally(state).ok ? null : "true",
          },
          `독려: 명령 +1 (신앙 ${RALLY_COST})`,
        ),
        found
          ? h(
              "button",
              {
                type: "button",
                class: "button",
                "data-action": "sk-power",
                "aria-disabled": canPower(state).ok ? null : "true",
                // 대상을 고르는 권능은 눌러 두고(aria-pressed) 대상을 고릅니다.
                "aria-pressed": found.power.aim ? (aim.length ? "true" : "false") : null,
              },
              `권능 「${found.power.name}」: ${found.power.text} (신앙 ${POWER_COST})`,
            )
          : null,
        h(
          "button",
          { type: "button", class: "button button--solid", "data-action": "sk-end" },
          state.mode === "versus" ? "차례 넘기기" : "차례 끝내기",
        ),
      ),
    ),
    // 권능의 대상 고르기: 판의 가위표(×) 칸을 눌러도 되고, 아래 버튼으로 골라도 됩니다.
    aim.length
      ? h(
          "div",
          { class: "sk-aim", role: "group", "aria-label": "권능의 대상" },
          aim.map((foe) =>
            h(
              "button",
              {
                type: "button",
                class: "button",
                "data-key": foe.uid,
                "data-action": "sk-power-at",
                "data-uid": foe.uid,
              },
              `대상: ${foe.name}(체력 ${foe.hp}) · ${cellName(foe.pos)}`,
            ),
          ),
        )
      : null,
    // 3D 판(막대)이 놓이는 자리. <canvas>는 본문 밖에 있고 이 자리 위에 겹쳐 놓습니다. 3D를 못 쓰면 이 자리는 접힙니다.
    h("div", { class: "sk-stage", "aria-hidden": "true" }),
    h(
      "div",
      { class: "sk-table" },
      boardView(ctx, state, marksOf(state, selected, options, aim)),
      h(
        "div",
        { class: "sk-side" },
        unitPanel(state, selected, options),
        handView(state),
        roster(state, state.active, selected),
        roster(state, state.active === 0 ? 1 : 0, selected),
        h(
          "section",
          { class: "sk-log" },
          h("h2", { class: "label" }, "기록"),
          h(
            "ol",
            null,
            state.log
              .slice(-6)
              .toReversed()
              .map((entry) => h("li", null, entry.text)),
          ),
        ),
      ),
    ),
    h(
      "p",
      { class: "sk-legend label muted" },
      Object.values(TERRAINS)
        .filter((info) => info.mark)
        .map((info) => `${info.mark} ${info.label}: ${info.note}`)
        .join(" / "),
    ),
  );
}

/** 권능의 대상을 고르는 중이면 그 대상들(아니면 빈 목록) @param {Ctx} ctx @param {State} state */
const aimOf = (ctx, state) => (ctx.ui.aiming && canPower(state).ok ? powerTargets(state) : []);

/**
 * 칸의 표시: 고른 유닛의 자리, 갈 수 있는 칸, 칠 수 있는 적의 자리. 권능의 대상을 고르는 중이면 그 대상만 표시합니다.
 * @param {State} state @param {Unit | null} selected @param {ReturnType<typeof optionsOf>} options @param {Unit[]} aim
 */
function marksOf(state, selected, options, aim) {
  /** @type {Map<string, Mark>} */
  const marks = new Map();
  if (aim.length) {
    for (const foe of aim) marks.set(keyOf(foe.pos), "target");
    return marks;
  }
  for (const key of options.reach.keys()) marks.set(key, "reach");
  for (const foe of options.targets) marks.set(keyOf(foe.pos), "target");
  if (selected) marks.set(keyOf(selected.pos), "selected");
  return marks;
}

/** @param {State} state */
function handoffView(state) {
  return h(
    "section",
    { class: "skirmish" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, `Round ${state.round}`),
      h("h1", null, `${sideName(state, state.active)}의 차례`),
      h("p", null, "유닛을 하나씩 번갈아 움직입니다. 준비되면 판을 펼칩니다."),
    ),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button button--solid", "data-action": "sk-reveal" }, "판 펼치기"),
      h("button", { type: "button", class: "button button--quiet", "data-action": "sk-quit" }, "그만두기"),
    ),
  );
}

/** @param {State} state */
function overView(state) {
  const won = state.winner === 0;
  const title =
    state.mode === "expedition" ? (won ? "원정 성공" : "원정 실패") : `${sideName(state, state.winner ?? 0)}의 승리`;
  return h(
    "section",
    { class: "skirmish" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, state.mode === "expedition" && !won ? "Defeat" : "Victory"),
      h("h1", null, title),
      h("p", null, state.log.at(-1)?.text ?? ""),
    ),
    h(
      "div",
      { class: "sk-result" },
      /** @type {(0 | 1)[]} */ ([0, 1]).map((side) =>
        h(
          "section",
          { class: "sk-roster" },
          h("h2", { class: "label" }, `${sideName(state, side)} · 남은 유닛 ${living(state, side).length}`),
          h(
            "ul",
            null,
            living(state, side).map((unit) =>
              h("li", null, h("span", { class: "sk-roster__unit" }, swatch(unit), unitLine(unit))),
            ),
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button button--solid", "data-action": "sk-start" }, "같은 군단으로 다시"),
      h("button", { type: "button", class: "button", "data-action": "sk-quit" }, "군단 다시 고르기"),
      h("a", { href: "#/", class: "button button--quiet" }, "처음 화면으로"),
    ),
  );
}

/** @param {Ctx} ctx */
function view(ctx) {
  if (!unlocked()) return lockView(ctx);
  const state = stateOf(ctx);
  if (!state) return draftOf(ctx) ? draftView(/** @type {Draft} */ (draftOf(ctx))) : setupView(ctx);
  if (state.phase === "handoff") return handoffView(state);
  if (state.phase === "over") return overView(state);
  return playView(ctx, state);
}

// ── 인트로 ────────────────────────────────────────────────────────────────

/** 이번에 들어와서 인트로를 이미 다뤘는지(보였거나 건너뜀) */
let introSeen = false;
/** @type {(() => void) | null} */
let closeIntro = null;

/** 블랙홀 인트로를 보입니다. 끝까지 가면 마지막으로 머문 세계의 판을 골라 둡니다. @param {Ctx} ctx */
function playIntro(ctx) {
  closeIntro = mountBlackholeIntro({
    motion: ctx.settings.motion !== "off",
    onClose: (boardId) => {
      closeIntro = null;
      if (boardId) ctx.setUi({ boardId });
    },
  });
}

// ── 동작 ──────────────────────────────────────────────────────────────────

/**
 * 규칙 함수가 돌려준 새 판을 반영하고, 그 사이에 생긴 기록을 읽어 줍니다.
 * @param {Ctx} ctx @param {State} prev @param {State} next
 */
function commit(ctx, prev, next) {
  if (next === prev) return;
  // 판이 이번에 끝났으면 결과를 집계합니다(백오피스 지표).
  if (prev.phase !== "over" && next.phase === "over") recordResult(next);
  // 고른 유닛이 쓰러졌거나 할 일을 다 했으면 고르기를 풉니다.
  const unit = ctx.ui.selected ? unitOf(next, ctx.ui.selected) : undefined;
  const keep = unit && unit.side === next.active && !(unit.moved && unit.acted) && next.phase === "play";
  setSkirmish(ctx, next, keep ? { aiming: false } : { selected: null, aiming: false });
  // 새로 생긴 기록 줄만 읽어 줍니다. 기록은 최근 40줄만 남으므로, 줄 수가 늘지 않았으면 마지막 몇 줄을 읽습니다.
  const added = next.log.length - prev.log.length;
  const fresh = next.log.slice(added > 0 ? -added : -4);
  ctx.announce(fresh.map((entry) => entry.text).join(" ") || (next.log.at(-1)?.text ?? ""));
}

/** 군단을 고칩니다. @param {Ctx} ctx @param {number} side @param {(army: Recruit[]) => Recruit[]} change */
function editArmy(ctx, side, change) {
  const armies = [...(ctx.ui.armies ?? [null, null])];
  armies[side] = change(armyOf(ctx, side).map((recruit) => ({ ...recruit, gear: { ...recruit.gear } })));
  ctx.setUi({ armies });
}

/** 칸 열쇠("열,줄")를 칸으로 @param {string} key @returns {Cell} */
function cellOf(key) {
  const [c, r] = key.split(",").map(Number);
  return { c, r };
}

/** 유닛을 고르거나(같은 유닛이면 풀기) 왜 못 고르는지 알립니다. @param {Ctx} ctx @param {State} state @param {Unit} unit */
function select(ctx, state, unit) {
  if (ctx.ui.selected === unit.uid) {
    ctx.setUi({ selected: null });
    ctx.announce("고르기를 풀었습니다.");
    return;
  }
  const check = canCommand(state, unit.uid);
  ctx.setUi({ selected: unit.uid, cursor: keyOf(unit.pos) });
  ctx.announce(check.ok ? `${unitLine(unit)} 고름` : check.reason);
}

/** @type {import("#app/render/app.js").Page} */
export const skirmishPage = {
  title: (ctx) => {
    const state = unlocked() ? stateOf(ctx) : null;
    if (!state) return draftOf(ctx) ? "군단 드래프트" : "피규어 게임";
    if (state.phase === "over") return "피규어 게임 결과";
    return state.mode === "versus" ? `${sideName(state, state.active)}의 차례` : getBoard(state.boardId).name;
  },
  surface: (ctx) => (unlocked() && stateOf(ctx)?.phase === "play" ? "dark" : "light"),
  context: (ctx) => {
    const state = unlocked() ? stateOf(ctx) : null;
    return state ? `피규어 게임 · 라운드 ${Math.min(state.round, state.maxRounds)}` : "피규어 게임";
  },
  // 판이 있고 없고에 따라 화면 이름이 바뀌어도 같은 임시 상태를 씁니다.
  stableUi: true,
  screen: (ctx) => {
    if (!unlocked()) return "skirmish:lock";
    const state = stateOf(ctx);
    const draft = draftOf(ctx);
    // 드래프트는 뽑을 사람이 바뀔 때마다 새 화면으로 봅니다.
    if (!state && draft) return `skirmish:draft:${draft.turn}:${isDraftOver(draft)}`;
    // 2인 대전은 차례가 넘어갈 때마다 새 화면으로 봅니다(제목으로 초점이 옮겨 감).
    return state
      ? `skirmish:${state.phase}:${state.mode === "versus" ? `${state.round}-${state.active}` : ""}`
      : "skirmish:setup";
  },
  view,
  // 피규어 게임에 들어오면 블랙홀 인트로를 먼저 보입니다. 화면을 떠나면 인트로를 치우고 3D 판을 멈춥니다.
  mount: (ctx) => {
    if (unlocked() && !introSeen) {
      introSeen = true;
      // 두던 판이 있으면(이어 하기) 인트로 없이 바로 판을 엽니다.
      if (!stateOf(ctx) && !isBlackholeSkipped() && canShowBlackhole()) playIntro(ctx);
    }
    return () => {
      hideBoard();
      // 이 화면 안에서 고르기 → 판으로 넘어갈 때도 불리므로, 다른 화면으로 떠났을 때만 처음으로 되돌립니다.
      if (window.location.hash.startsWith("#/skirmish")) return;
      introSeen = false;
      closeIntro?.();
      closeIntro = null;
    };
  },
  afterRender: (ctx, main) => {
    const state = unlocked() ? stateOf(ctx) : null;
    if (state?.phase !== "play") {
      hideBoard();
      return;
    }
    const selected = selectedOf(ctx, state);
    showBoard({
      motion: ctx.settings.motion,
      slot: main.querySelector(".sk-stage"),
      look: boardLook(state, marksOf(state, selected, optionsOf(state, selected), aimOf(ctx, state))),
      // 3D 판의 칸을 누르면 같은 칸의 버튼을 누른 것으로 칩니다(동작을 한 곳에서만 처리).
      onPick: (key) => /** @type {HTMLElement | null} */ (document.querySelector(`[data-cell="${key}"]`))?.click(),
    });
  },
  // 판 안에서 화살표로 칸을 옮기고, Esc로 고르기를 풉니다.
  keydown(ctx, event) {
    const state = unlocked() ? stateOf(ctx) : null;
    if (state?.phase !== "play") return;
    if (event.key === "Escape" && (ctx.ui.selected || ctx.ui.aiming)) {
      ctx.setUi({ selected: null, aiming: false });
      ctx.announce("고르기를 풀었습니다.");
      return;
    }
    const from = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest?.(".sk-hex"));
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!from || !step) return;
    // 화살표가 화면을 스크롤하지 않게 막습니다.
    event.preventDefault();
    const { cols, rows } = sizeOf(getBoard(state.boardId));
    const here = cellOf(/** @type {string} */ (from.dataset.cell));
    const key = keyOf({
      c: Math.min(cols - 1, Math.max(0, here.c + step[0])),
      r: Math.min(rows - 1, Math.max(0, here.r + step[1])),
    });
    ctx.setUi({ cursor: key });
    /** @type {HTMLElement | null} */ (document.querySelector(`[data-cell="${key}"]`))?.focus();
  },
  actions: {
    "sk-unlock"(ctx) {
      const input = /** @type {HTMLInputElement | null} */ (document.getElementById("sk-pass"));
      void unlock(input?.value ?? "")
        .catch(() => false)
        .then((ok) => {
          if (ok) {
            opened = true;
            ctx.setUi({ passError: "" });
            return;
          }
          // 틀리면 이유를 보이고 읽어 준 뒤, 다시 칠 수 있게 그 칸으로 초점을 돌립니다.
          const message = "비밀번호가 맞지 않습니다. 다시 넣어 주세요.";
          ctx.setUi({ passError: message });
          ctx.announce(message);
          document.getElementById("sk-pass")?.focus();
        });
    },
    "sk-leader"(ctx, el) {
      const slug = el.dataset.slug;
      editArmy(ctx, Number(el.dataset.side), (army) => army.map((r) => ({ ...r, leader: r.slug === slug })));
    },
    "sk-ryushin"(ctx, el) {
      // 군단을 유신 한 명으로 바꿉니다(누르면 다시 추천 군단으로 되돌아가는 것은 아래 버튼이 맡음).
      editArmy(ctx, Number(el.dataset.side), () => [{ slug: RYUSHIN, leader: true, gear: {} }]);
    },
    "sk-gear"(ctx, el) {
      const slug = /** @type {string} */ (el.dataset.slug);
      editArmy(ctx, Number(el.dataset.side), (army) =>
        army.map((r) =>
          r.slug === slug ? { ...r, gear: gearPoints(r.gear ?? {}) > 0 ? {} : signatureGear(slug) } : r,
        ),
      );
    },
    "sk-arm-drop"(ctx, el) {
      const { slug, arm } = el.dataset;
      const side = Number(el.dataset.side);
      editArmy(ctx, side, (army) =>
        army.map((r) =>
          r.slug === slug ? { ...r, gear: { ...r.gear, arms: armsOf(r.gear ?? {}).filter((id) => id !== arm) } } : r,
        ),
      );
      // 누른 버튼이 사라지므로 초점을 그 유닛의 무구 더하기로 옮깁니다.
      document.getElementById(`sk-arm-${side}-${slug}`)?.focus();
      ctx.announce(`${getArmament(/** @type {string} */ (arm)).name} 뗌`);
    },
    "sk-drop"(ctx, el) {
      const slug = el.dataset.slug;
      editArmy(ctx, Number(el.dataset.side), (army) => {
        const rest = army.filter((r) => r.slug !== slug);
        // 지휘관을 뺐으면 맨 앞의 인물이 지휘관을 맡습니다.
        if (rest.length && !rest.some((r) => r.leader)) rest[0].leader = true;
        return rest;
      });
    },
    "sk-recommend"(ctx, el) {
      const armies = [...(ctx.ui.armies ?? [null, null])];
      armies[Number(el.dataset.side)] = null;
      ctx.setUi({ armies });
    },
    "sk-intro": (ctx) => playIntro(ctx),
    "sk-start"(ctx) {
      const mode = modeOf(ctx);
      const armies = mode === "versus" ? [armyOf(ctx, 0), armyOf(ctx, 1)] : [armyOf(ctx, 0)];
      const bad = armies.map(validateArmy).find((check) => !check.ok);
      if (bad) {
        ctx.announce(bad.reason);
        return;
      }
      const bot = mode === "versus" && Boolean(ctx.ui.bot);
      setSkirmish(
        ctx,
        createSkirmish({
          seed: randomSeed(),
          mode,
          boardId: boardIdOf(ctx),
          armies,
          bot,
          scenario: scenarioPick(ctx),
          cards: Boolean(ctx.ui.cards),
        }),
        {
          selected: null,
          cursor: undefined,
        },
      );
    },
    "sk-draft"(ctx) {
      ctx.setUi({ draft: botDraft(ctx, createDraft(randomSeed())) });
    },
    "sk-pick"(ctx, el) {
      const draft = /** @type {Draft} */ (draftOf(ctx));
      const slug = /** @type {string} */ (el.dataset.slug);
      const check = canPick(draft, slug);
      if (!check.ok) {
        ctx.announce(check.reason);
        return;
      }
      const next = botDraft(ctx, pickRecruit(draft, slug));
      ctx.setUi({ draft: next });
      // 봇이 이어서 뽑았으면 그것까지 읽어 줍니다.
      const botPicks = next.picks[1].slice(draft.picks[1].length).map((id) => getCard(id).name);
      ctx.announce(
        `플레이어 ${draft.turn + 1}: ${getCard(slug).name} 뽑음${botPicks.length && ctx.ui.bot ? ` · 봇: ${botPicks.join(", ")} 뽑음` : ""}`,
      );
    },
    "sk-draft-stop"(ctx) {
      const draft = /** @type {Draft} */ (draftOf(ctx));
      if (!draft.picks[draft.turn].length) {
        ctx.announce("한 명은 뽑아야 합니다.");
        return;
      }
      ctx.setUi({ draft: botDraft(ctx, stopDraft(draft)) });
    },
    "sk-draft-quit"(ctx) {
      ctx.setUi({ draft: null });
    },
    "sk-draft-start"(ctx) {
      const draft = /** @type {Draft} */ (draftOf(ctx));
      const armies = draftArmies(draft);
      // 뽑은 군단을 이 화면의 군단으로 남겨, 「같은 군단으로 다시」에서도 그대로 씁니다.
      const bot = Boolean(ctx.ui.bot);
      setSkirmish(
        ctx,
        createSkirmish({
          seed: randomSeed(),
          mode: "versus",
          boardId: boardIdOf(ctx),
          armies,
          bot,
          cards: Boolean(ctx.ui.cards),
        }),
        {
          draft: null,
          mode: "versus",
          armies,
          selected: null,
          cursor: undefined,
        },
      );
    },
    "sk-reveal"(ctx) {
      setSkirmish(ctx, revealSkirmish(/** @type {State} */ (stateOf(ctx))), { selected: null, cursor: undefined });
    },
    "sk-quit"(ctx) {
      setSkirmish(ctx, null, { selected: null, cursor: undefined });
    },
    "sk-select"(ctx, el) {
      const state = /** @type {State} */ (stateOf(ctx));
      const unit = unitOf(state, /** @type {string} */ (el.dataset.uid));
      if (unit) select(ctx, state, unit);
    },
    "sk-clear"(ctx) {
      ctx.setUi({ selected: null });
    },
    "sk-cell"(ctx, el) {
      const state = /** @type {State} */ (stateOf(ctx));
      const key = /** @type {string} */ (el.dataset.cell);
      const cell = cellOf(key);
      const selected = selectedOf(ctx, state);
      const options = optionsOf(state, selected);
      const occupant = unitAt(state, cell);
      if (ctx.ui.cursor !== key) ctx.setUi({ cursor: key });
      // 권능의 대상을 고르는 중이면 그 칸의 적에게 권능을 씁니다.
      const aim = aimOf(ctx, state);
      if (aim.length) {
        if (occupant && aim.some((foe) => foe.uid === occupant.uid)) commit(ctx, state, usePower(state, occupant.uid));
        else ctx.announce("권능이 닿는 적을 고르세요. Esc로 거둡니다.");
        return;
      }
      // ① 고른 유닛이 칠 수 있는 적이면 공격 ② 내 유닛이면 고르기 ③ 갈 수 있는 빈칸이면 이동 ④ 아니면 칸을 읽어 줌
      if (selected && occupant && options.targets.some((foe) => foe.uid === occupant.uid))
        commit(ctx, state, attackUnit(state, selected.uid, occupant.uid));
      else if (occupant && occupant.side === state.active) select(ctx, state, occupant);
      else if (selected && !occupant && options.reach.has(key)) commit(ctx, state, moveUnit(state, selected.uid, cell));
      else ctx.announce(el.getAttribute("aria-label") ?? "");
    },
    "sk-attack"(ctx, el) {
      const state = /** @type {State} */ (stateOf(ctx));
      const selected = selectedOf(ctx, state);
      if (selected) commit(ctx, state, attackUnit(state, selected.uid, /** @type {string} */ (el.dataset.uid)));
    },
    "sk-heal"(ctx, el) {
      const state = /** @type {State} */ (stateOf(ctx));
      const selected = selectedOf(ctx, state);
      if (selected) commit(ctx, state, healUnit(state, selected.uid, /** @type {string} */ (el.dataset.uid)));
    },
    "sk-undo"(ctx) {
      const state = /** @type {State} */ (stateOf(ctx));
      const uid = state.undo?.uid;
      const next = undoMove(state);
      if (next === state) return;
      // 되돌린 유닛을 다시 고른 채로 두어, 곧바로 다른 칸으로 옮길 수 있게 합니다.
      const unit = unitOf(next, /** @type {string} */ (uid));
      const key = unit ? keyOf(unit.pos) : undefined;
      setSkirmish(ctx, next, { selected: uid, aiming: false, cursor: key ?? ctx.ui.cursor });
      // 누른 버튼이 사라지므로 초점을 되돌린 유닛의 칸으로 옮깁니다.
      if (key) /** @type {HTMLElement | null} */ (document.querySelector(`[data-cell="${key}"]`))?.focus();
      ctx.announce(unit ? `${unit.name}: ${cellName(unit.pos)}로 되돌림` : "이동을 되돌렸습니다.");
    },
    "sk-swing"(ctx, el) {
      const state = /** @type {State} */ (stateOf(ctx));
      const selected = selectedOf(ctx, state);
      if (!selected) return;
      const armId = el.dataset.arm;
      const check = canSwing(state, selected.uid, armId);
      if (check.ok) commit(ctx, state, swingArmament(state, selected.uid, armId));
      else ctx.announce(check.reason);
    },
    "sk-discard"(ctx, el) {
      const state = /** @type {State} */ (stateOf(ctx));
      commit(ctx, state, discardCard(state, Number(el.dataset.index)));
    },
    "sk-rally"(ctx) {
      const state = /** @type {State} */ (stateOf(ctx));
      const check = canRally(state);
      if (check.ok) commit(ctx, state, rally(state));
      else ctx.announce(check.reason);
    },
    "sk-power"(ctx) {
      const state = /** @type {State} */ (stateOf(ctx));
      const check = canPower(state);
      if (!check.ok) {
        ctx.announce(check.reason);
        return;
      }
      // 대상을 고르는 권능은 고르기 상태를 켜고 끄기만 합니다. 아니면 바로 씁니다.
      if (activePower(state)?.power.aim) {
        ctx.setUi({ aiming: !ctx.ui.aiming });
        ctx.announce(ctx.ui.aiming ? "권능을 거뒀습니다." : "권능의 대상을 고르세요.");
      } else commit(ctx, state, usePower(state));
    },
    "sk-power-at"(ctx, el) {
      const state = /** @type {State} */ (stateOf(ctx));
      commit(ctx, state, usePower(state, /** @type {string} */ (el.dataset.uid)));
    },
    "sk-end"(ctx) {
      const state = /** @type {State} */ (stateOf(ctx));
      // 봇 상대면 봇이 자기 차례를 다 둔 뒤에 돌려줍니다.
      commit(ctx, state, runBot(endSkirmishTurn(state)));
    },
  },
  inputs: {
    "sk-mode": (ctx, el) => ctx.setUi({ mode: el.value }),
    "sk-opponent": (ctx, el) => ctx.setUi({ bot: el.value === "bot" }),
    "sk-cards": (ctx, el) => ctx.setUi({ cards: el instanceof HTMLInputElement && el.checked }),
    "sk-board": (ctx, el) => ctx.setUi({ boardId: el.value }),
    "sk-scenario": (ctx, el) => ctx.setUi({ scenario: el.value }),
    // 계열을 바꾸면 그 자리의 군단은 새 계열의 추천 군단으로 돌아갑니다.
    "sk-pantheon-0": (ctx, el) => changePantheon(ctx, 0, el.value),
    "sk-pantheon-1": (ctx, el) => changePantheon(ctx, 1, el.value),
    "sk-add-0": (ctx, el) => addRecruit(ctx, 0, el),
    "sk-add-1": (ctx, el) => addRecruit(ctx, 1, el),
    "sk-arm-0": (ctx, el) => addArm(ctx, 0, el),
    "sk-arm-1": (ctx, el) => addArm(ctx, 1, el),
  },
};

/** 봇 상대면 봇의 차례인 동안 봇이 뽑습니다. @param {Ctx} ctx @param {Draft} start @returns {Draft} */
function botDraft(ctx, start) {
  let draft = start;
  for (let step = 0; step < 20 && ctx.ui.bot && draft.turn === 1 && !isDraftOver(draft); step += 1)
    draft = botPick(draft);
  return draft;
}

/** @param {Ctx} ctx @param {0 | 1} side @param {string} slug */
function changePantheon(ctx, side, slug) {
  const pantheons = /** @type {[string, string]} */ ([...pantheonsOf(ctx)]);
  pantheons[side] = slug;
  const armies = [...(ctx.ui.armies ?? [null, null])];
  armies[side] = null;
  ctx.setUi({ pantheons, armies });
}

/** 유닛에게 무구를 더합니다(다섯 점까지). @param {Ctx} ctx @param {0 | 1} side @param {HTMLInputElement} el */
function addArm(ctx, side, el) {
  const arm = el.value;
  const slug = el.dataset.slug;
  if (!arm || !slug) return;
  el.value = "";
  editArmy(ctx, side, (army) =>
    army.map((r) =>
      r.slug === slug ? { ...r, gear: { ...r.gear, arms: armsOf({ arms: [...armsOf(r.gear ?? {}), arm] }) } } : r,
    ),
  );
  // 다섯 점을 채우면 고르기가 사라지므로 방금 더한 무구의 떼기 버튼으로 초점을 옮깁니다.
  if (!document.getElementById(`sk-arm-${side}-${slug}`))
    /** @type {HTMLElement | null} */ (
      document.querySelector(`[data-action="sk-arm-drop"][data-slug="${slug}"][data-arm="${arm}"]`)
    )?.focus();
  ctx.announce(`${getArmament(arm).name} 더함`);
}

/** 고른 인물을 군단에 더하고 선택 상자를 처음으로 돌립니다. @param {Ctx} ctx @param {0 | 1} side @param {HTMLInputElement} el */
function addRecruit(ctx, side, el) {
  const slug = el.value;
  if (!slug) return;
  el.value = "";
  editArmy(ctx, side, (army) => [...army, { slug, leader: army.length === 0, gear: {} }]);
  ctx.announce(`${getCard(slug).name} 더함`);
}
