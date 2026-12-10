import { CLASS_GROUPS, CLASSES, classesOf, describePassive, getClass } from "../model/classes.js";
import { armamentArt, describeArmEffectShort, getArmament, isOncePerBattle } from "#entities/armament/index.js";
import { ASPECTS, cardFace, getCard } from "#entities/card/index.js";
import {
  canPlayDuel,
  canUseDuelArmament,
  describeDuelPerk,
  endDuelTurn,
  isDuelUsable,
  migrateDuel,
  playDuelCard,
  previewDuelArmament,
  reveal,
  startDuel,
  useDuelArmament,
} from "../model/duel.js";
import { duelRealm, duelStageEvents } from "../model/stage-events.js";
import { STORAGE_KEYS } from "#shared/config/index.js";
import { h, randomSeed, renameLegacyIds, storage, svg, withJosa } from "#shared/lib/index.js";
import { hideStage, playStage, showStage } from "#widgets/battle-stage/index.js";

import "./duel-page.css";

/**
 * 2인 듀얼 화면: 클래스 고르기 → 넘기기(상대의 패를 가림) → 내 차례 → 결과
 * 듀얼 상태는 이 화면의 상태(ui.duel)에 두고 브라우저에도 저장해, 새로 고침해도 이어 둡니다.
 * @typedef {import("#app/render/app.js").PageContext} Ctx
 * @typedef {import("../model/duel.js").DuelState} DuelState
 */

// 처음 골라져 있는 두 클래스
const DEFAULT = /** @type {[string, string]} */ (["warrior", "mage"]);

// 지금 고른 클래스 둘(고른 적이 없으면 기본값)
/** @param {Ctx} ctx */
const picks = (ctx) => /** @type {[string, string]} */ (ctx.ui.classes ?? DEFAULT);

/** 저장해 둔 듀얼을 읽습니다. 모양이 맞지 않으면 버립니다. @returns {DuelState | null} */
function savedDuel() {
  // 저장된 듀얼은 바깥에서 온 값이라 isDuelUsable로 검사한 뒤에만 씁니다.
  // 히든 카드 id가 바뀌기 전에 저장한 듀얼도 새 id로 옮겨 이어 둡니다.
  const saved = renameLegacyIds(storage.read(STORAGE_KEYS.duel, null));
  if (!isDuelUsable(saved)) return null;
  // 무구·세력이 생기기 전에 저장한 듀얼이면 빈 칸을 채워 이어 둡니다.
  const duel = migrateDuel(saved);
  // 새로 고침하면 누가 보고 있는지 모르므로, 손을 펼친 차례라도 넘기기 화면부터 다시 보여 줍니다.
  return duel.phase === "play" ? { ...duel, phase: "handoff" } : duel;
}

/**
 * 지금 듀얼. 아직 이 화면에서 정한 적이 없으면(새로 고침 등) 저장해 둔 듀얼을 이어 둡니다.
 * @param {Ctx} ctx @returns {DuelState | null}
 */
const duelOf = (ctx) => (ctx.ui.duel === undefined ? savedDuel() : ctx.ui.duel);

/** 듀얼을 바꾸고 저장합니다. null이면 지웁니다. @param {Ctx} ctx @param {DuelState | null} duel */
// 화면 상태와 브라우저 저장소를 함께 바꿉니다(다른 탭·백오피스가 storage 이벤트로 따라옴).
function setDuel(ctx, duel) {
  ctx.setUi({ duel });
  if (duel) storage.write(STORAGE_KEYS.duel, duel);
  else storage.remove(STORAGE_KEYS.duel);
}

/** 클래스 한 줄 소개 @param {string} id */
function classSummary(id) {
  const cls = getClass(id);
  return h(
    "div",
    { class: "duel__class" },
    h("p", { class: "label muted" }, `${CLASS_GROUPS[cls.group].label} 유형${cls.base ? " · 기본 클래스" : ""}`),
    h(
      "p",
      { class: "duel__class-name serif" },
      cls.name,
      h("span", { class: "label muted", lang: "en" }, ` ${cls.en}`),
    ),
    h("p", null, describePassive(cls)),
    h(
      "p",
      { class: "muted" },
      `덱: ${cls.aspects.map((a) => `${ASPECTS[a].mark} ${ASPECTS[a].label}`).join(", ")} 계열의 신·영웅 10장과 기본 카드 4장`,
    ),
  );
}

// 클래스 고르기 화면
/** @param {Ctx} ctx */
function setupView(ctx) {
  const chosen = picks(ctx);
  return h(
    "section",
    { class: "duel" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "Duel"),
      h("h1", null, "2인 듀얼"),
      h(
        "p",
        null,
        "한 기기에서 두 사람이 번갈아 둡니다. 각자 클래스를 고르면 그 클래스의 계열에 맞는 신·영웅 카드로 덱이 무작위로 짜이고, 상대의 체력을 먼저 0으로 만든 쪽이 이깁니다. 덱에 맞는 신화 무구 두 점을 함께 들고, 덱에 같은 신화 계열이 3장 이상 모이면 세력 효과가 켜집니다. 차례가 바뀔 때마다 상대의 패를 가리는 화면이 나옵니다.",
      ),
    ),
    h(
      "div",
      { class: "duel__setup" },
      /** @type {const} */ ([0, 1]).map((side) =>
        h(
          "fieldset",
          { class: "duel__seat", "data-key": `seat-${side}` },
          h("legend", { class: "serif" }, `플레이어 ${side + 1}`),
          h("label", { for: `duel-class-${side}` }, "클래스"),
          h(
            "span",
            { class: "duel__select" },
            h(
              "select",
              { id: `duel-class-${side}`, "data-input": `class-${side}` },
              Object.entries(CLASS_GROUPS).map(([group, info]) =>
                h(
                  "optgroup",
                  { label: `${info.label} (${classesOf(/** @type {any} */ (group)).length})` },
                  classesOf(/** @type {any} */ (group)).map((cls) =>
                    h("option", { value: cls.id, selected: chosen[side] === cls.id }, cls.name),
                  ),
                ),
              ),
            ),
            // 장식용 화살표. 브라우저 기본 화살표는 자리를 맞출 수 없어 직접 그리고, 누르면 선택 상자가 받게 합니다.
            svg(
              "svg",
              {
                class: "duel__select-icon",
                viewBox: "0 0 12 12",
                width: 12,
                height: 12,
                "aria-hidden": "true",
                focusable: "false",
              },
              svg("path", { d: "M2 4.25 6 8.25 10 4.25", fill: "none", stroke: "currentColor", "stroke-width": 1.5 }),
            ),
          ),
          h(
            "button",
            { type: "button", class: "button button--quiet", "data-action": "random-class", "data-side": String(side) },
            "무작위 클래스",
          ),
          classSummary(chosen[side]),
        ),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button button--solid", "data-action": "start-duel" }, "듀얼 시작"),
      h("a", { href: "#/", class: "button button--quiet" }, "처음 화면으로"),
    ),
  );
}

/** 한 사람의 상태 @param {DuelState["players"][number]} p @param {string} label */
function status(p, label) {
  const s = p.statuses;
  const tags = [
    p.block ? `방어 ${p.block}` : null,
    s.strength ? `힘 ${s.strength}` : null,
    s.weak ? `약화 ${s.weak}` : null,
    s.vulnerable ? `취약 ${s.vulnerable}` : null,
    s.erosion ? `침식 ${s.erosion}` : null,
    s.evade ? `피해 절반 ${s.evade}회` : null,
    s.foundation ? `매 턴 방어 ${s.foundation}` : null,
  ].filter(Boolean);
  // 켜진 세력 효과(없으면 줄을 그리지 않음)
  const perks = Object.entries(p.perks).map(([kind, value]) => describeDuelPerk(kind, value));
  // 든 무구와 남은 대기시간. 상대의 무구도 숨기지 않습니다(손과 달리 모두가 아는 정보).
  const arms = p.armaments.map((slot) => {
    const arm = getArmament(slot.id);
    const wait = slot.cd > 0 ? (isOncePerBattle(arm) ? " (다 씀)" : ` (${slot.cd}턴 뒤)`) : "";
    return `${arm.name}${wait}`;
  });
  return h(
    "section",
    { class: "duel__player", "aria-label": label },
    h("p", { class: "label muted" }, `${getClass(p.classId).name} · ${describePassive(getClass(p.classId))}`),
    h("h2", { class: "duel__name serif" }, p.name),
    h("p", { class: "duel__hp" }, h("span", { class: "label muted" }, "체력 "), `${p.hp} / ${p.maxHp}`),
    h("p", { class: "duel__tags" }, tags.length ? tags.join(" · ") : "상태 없음"),
    perks.length
      ? h("p", { class: "duel__tags" }, h("span", { class: "label muted" }, "세력 "), perks.join(" · "))
      : null,
    arms.length
      ? h("p", { class: "duel__tags" }, h("span", { class: "label muted" }, "무구 "), arms.join(" · "))
      : null,
  );
}

// 넘기기 화면: 기기를 상대에게 넘기는 동안 손패를 가립니다.
/** @param {Ctx} ctx @param {DuelState} duel */
function handoffView(ctx, duel) {
  const p = duel.players[duel.active];
  return h(
    "section",
    { class: "duel duel--handoff" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, `Turn ${duel.turn}`),
      h("h1", null, `${p.name}의 차례`),
      h("p", null, `기기를 ${p.name}에게 넘겨 주세요. 상대는 화면을 보지 않습니다.`),
    ),
    h("div", { class: "duel__board" }, status(duel.players[0], "플레이어 1"), status(duel.players[1], "플레이어 2")),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button button--solid", "data-action": "reveal" }, "준비됐습니다 — 패 보기"),
    ),
  );
}

// 내 차례 화면: 두 사람의 상태, 기록, 내 손패
/** @param {Ctx} ctx @param {DuelState} duel */
function playView(ctx, duel) {
  const me = duel.players[duel.active];
  const foe = duel.players[duel.active === 0 ? 1 : 0];
  return h(
    "section",
    { class: "duel duel--play" },
    h("h1", { class: "label" }, `턴 ${duel.turn} · ${me.name}의 차례`),
    h(
      "div",
      { class: "duel__board" },
      status(foe, "상대"),
      h(
        "section",
        { class: "duel__log", "aria-labelledby": "duel-log" },
        h("h2", { id: "duel-log", class: "label muted" }, "기록"),
        h(
          "ol",
          null,
          duel.log.slice(-6).map((entry, i) => h("li", { "data-key": `log-${duel.log.length - 6 + i}` }, entry.text)),
        ),
      ),
      status(me, "나"),
    ),
    h(
      "div",
      { class: "duel__bar" },
      h("p", { class: "duel__energy" }, h("span", { class: "label muted" }, "에너지 "), `${me.energy}`),
      h("p", { class: "label muted" }, `상대의 손 ${foe.hand.length}장 · 뽑을 카드 ${me.draw.length}장`),
      h("button", { type: "button", class: "button button--solid", "data-action": "end-duel-turn" }, "차례 끝내기"),
    ),
    me.armaments.length
      ? h(
          "ul",
          { class: "duel__arms", "aria-label": "내 무구" },
          me.armaments.map((slot) => {
            // 버튼의 설명은 실제로 휘두를 때와 같은 계산(previewDuelArmament)에서 가져옵니다.
            const { arm, withOwner, effects } = previewDuelArmament(duel, slot.id);
            const ok = canUseDuelArmament(duel, slot.id).ok;
            return h(
              "li",
              { "data-key": slot.id },
              h(
                "button",
                {
                  type: "button",
                  class: ["duel__arm", withOwner && "duel__arm--owner"],
                  "data-action": "duel-arm",
                  "data-arm-id": slot.id,
                  // disabled 대신 aria-disabled: 초점은 받게 두고, 누르면 이유를 알려 줍니다.
                  "aria-disabled": ok ? null : "true",
                },
                h("img", { ...armamentArt(arm, { sizes: "96px", eager: true }), class: "duel__arm-art", alt: "" }),
                h(
                  "span",
                  { class: "duel__arm-text" },
                  h("span", { class: "duel__arm-name" }, arm.name),
                  h(
                    "span",
                    { class: "label" },
                    slot.cd > 0 && isOncePerBattle(arm) ? "다 씀 · " : slot.cd > 0 ? `${slot.cd}턴 뒤 · ` : "",
                    `에너지 ${arm.cost}`,
                  ),
                  h("span", { class: "duel__arm-effect" }, effects.map(describeArmEffectShort).join(", ")),
                  withOwner ? h("span", { class: "duel__arm-owner label" }, `${arm.owner}과 함께`) : null,
                ),
              ),
            );
          }),
        )
      : null,
    h(
      "ul",
      { class: "duel__hand", "aria-label": "내 손" },
      me.hand.map((instance) => {
        const ok = canPlayDuel(duel, instance.uid).ok;
        return h(
          "li",
          { "data-key": instance.uid },
          cardFace(getCard(instance.id, instance.up), {
            tag: "button",
            attrs: { "data-action": "duel-card", "data-uid": instance.uid, "aria-disabled": ok ? null : "true" },
          }),
        );
      }),
    ),
  );
}

// 결과 화면
/** @param {Ctx} ctx @param {DuelState} duel */
function overView(ctx, duel) {
  const winner = duel.players[/** @type {0 | 1} */ (duel.winner)];
  return h(
    "section",
    { class: "duel duel--over" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "Victory"),
      h("h1", null, `${winner.name}의 승리`),
      h("p", null, `${withJosa(getClass(winner.classId).name, "이/가")} ${duel.turn}턴 만에 이겼습니다.`),
    ),
    h("div", { class: "duel__board" }, status(duel.players[0], "플레이어 1"), status(duel.players[1], "플레이어 2")),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button button--solid", "data-action": "rematch" }, "같은 클래스로 다시"),
      h("button", { type: "button", class: "button", "data-action": "new-duel" }, "클래스 다시 고르기"),
      h("a", { href: "#/", class: "button button--quiet" }, "처음 화면으로"),
    ),
  );
}

/** 3D 연출이 비교할 지난 듀얼 상태 @type {DuelState | null} */
let lastDuel = null;

// 듀얼의 단계에 맞는 화면을 고릅니다.
/** @param {Ctx} ctx */
function view(ctx) {
  const duel = duelOf(ctx);
  if (!duel) return setupView(ctx);
  if (duel.phase === "handoff") return handoffView(ctx, duel);
  if (duel.phase === "over") return overView(ctx, duel);
  return playView(ctx, duel);
}

/** @type {import("#app/render/app.js").Page} */
// 듀얼 화면의 규약 객체. stableUi라 단계가 바뀌어도 같은 임시 상태(ui.duel)를 씁니다.
export const duelPage = {
  title: (ctx) => {
    const duel = duelOf(ctx);
    if (!duel) return "2인 듀얼";
    return duel.phase === "over" ? "듀얼 결과" : `${duel.players[duel.active].name}의 차례`;
  },
  surface: (ctx) => (duelOf(ctx)?.phase === "play" ? "dark" : "light"),
  context: (ctx) => {
    const duel = duelOf(ctx);
    return duel ? `2인 듀얼 · 턴 ${duel.turn}` : "2인 듀얼";
  },
  // 듀얼 상태는 화면이 바뀌어도 같은 곳(ui.duel)에 두고, 차례와 단계가 바뀔 때마다 새 화면으로 다뤄 제목으로 초점을 옮깁니다.
  stableUi: true,
  screen: (ctx) => {
    const duel = duelOf(ctx);
    return duel ? `duel:${duel.phase}:${duel.turn}` : "duel:setup";
  },
  view,
  // 차례·단계가 바뀌면 3D 배경을 멈춥니다. 패를 펼친 차례(어두운 화면)에서만 켭니다.
  mount: () => () => {
    lastDuel = null;
    hideStage();
  },
  afterRender: (ctx) => {
    const duel = duelOf(ctx);
    if (duel?.phase !== "play") return;
    if (showStage({ realm: duelRealm(duel.seed), motion: ctx.settings.motion }))
      playStage(duelStageEvents(lastDuel, duel));
    lastDuel = duel;
  },
  actions: {
    "random-class"(ctx, el) {
      const side = Number(el.dataset.side);
      const next = [...picks(ctx)];
      next[side] = CLASSES[Math.floor(Math.random() * CLASSES.length)].id;
      ctx.setUi({ classes: next });
      ctx.announce(`플레이어 ${side + 1}: ${getClass(next[side]).name}`);
    },
    "start-duel"(ctx) {
      setDuel(ctx, startDuel({ seed: randomSeed(), classes: picks(ctx) }));
    },
    reveal(ctx) {
      setDuel(ctx, reveal(/** @type {DuelState} */ (duelOf(ctx))));
    },
    "duel-card"(ctx, el) {
      const duel = /** @type {DuelState} */ (duelOf(ctx));
      const check = canPlayDuel(duel, /** @type {string} */ (el.dataset.uid));
      if (!check.ok) {
        ctx.announce(check.reason);
        return;
      }
      const next = playDuelCard(duel, /** @type {string} */ (el.dataset.uid));
      setDuel(ctx, next);
      ctx.announce(next.log.at(-1)?.text ?? "");
    },
    "duel-arm"(ctx, el) {
      const duel = /** @type {DuelState} */ (duelOf(ctx));
      const id = /** @type {string} */ (el.dataset.armId);
      const check = canUseDuelArmament(duel, id);
      if (!check.ok) {
        ctx.announce(check.reason);
        return;
      }
      const next = useDuelArmament(duel, id);
      setDuel(ctx, next);
      ctx.announce(next.log.at(-1)?.text ?? "");
    },
    "end-duel-turn"(ctx) {
      setDuel(ctx, endDuelTurn(/** @type {DuelState} */ (duelOf(ctx))));
    },
    rematch(ctx) {
      // 새로 고침으로 이어 둔 판이면 고르기 화면의 선택이 비어 있으므로, 이번 판의 클래스로 다시 합니다.
      const duel = duelOf(ctx);
      const classes = duel
        ? /** @type {[string, string]} */ ([duel.players[0].classId, duel.players[1].classId])
        : picks(ctx);
      ctx.batch(() => {
        ctx.setUi({ classes });
        setDuel(ctx, startDuel({ seed: randomSeed(), classes }));
      });
    },
    "new-duel"(ctx) {
      setDuel(ctx, null);
    },
  },
  inputs: {
    "class-0": (ctx, el) => ctx.setUi({ classes: [el.value, picks(ctx)[1]] }),
    "class-1": (ctx, el) => ctx.setUi({ classes: [picks(ctx)[0], el.value] }),
  },
};
