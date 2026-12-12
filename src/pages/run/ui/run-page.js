import { realmOfAct } from "#entities/battlefield/index.js";
import { getEnemy } from "#entities/enemy/index.js";
import { ACT_INFO } from "#entities/map/index.js";
import { hideStage, playStage, showStage } from "#widgets/battle-stage/index.js";

import { combatStageEvents } from "../model/stage-events.js";

import { battleEffects } from "./battle-fx.js";
import { battleActions, battleKeydown, battleView } from "./battle-view.js";
import { campActions, eventView, restView, shrineView } from "./camp-view.js";
import { endActions, endView } from "./end-view.js";
import { gearActions, gearView } from "./gear-view.js";
import { mapActions, mapView } from "./map-view.js";
import { pickActions, pickView } from "./pick-view.js";
import { rewardActions, rewardView } from "./reward-view.js";

import "./run-page.css";

/** @typedef {import("#app/render/app.js").PageContext} Ctx */

// 판의 단계(phase)마다 그릴 화면, 탭 제목, 배경 밝기. 한 주소(#/run) 안에서 단계에 따라 화면이 갈립니다.
const VIEWS = {
  map: { view: mapView, title: "지도", surface: "light" },
  battle: { view: battleView, title: "전투", surface: "dark" },
  reward: { view: rewardView, title: "보상", surface: "light" },
  rest: { view: restView, title: "쉼터", surface: "light" },
  shrine: { view: shrineView, title: "성소", surface: "light" },
  event: { view: eventView, title: "사건", surface: "light" },
  pick: { view: pickView, title: "카드 고르기", surface: "light" },
  gear: { view: gearView, title: "장착", surface: "light" },
  victory: { view: endView, title: "승리", surface: "dark" },
  defeat: { view: endView, title: "패배", surface: "dark" },
};

// 3D 연출이 비교할 지난 전투 상태
/** @type {import("#features/run/index.js").CombatState | null} */
let lastCombat = null;

// 전투의 3D 배경: 이 장의 영역(이차원의 균열이면 이차원)으로 켜고, 상태가 바뀐 만큼 연출을 띄웁니다.
/** @param {Ctx} ctx */
function stageBattle(ctx) {
  const run = /** @type {NonNullable<Ctx["run"]>} */ (ctx.run);
  const combat = run.combat;
  const realm = run.rift ? "rift" : realmOfAct(run.act);
  // 괴물 모델(public/enemies)이 있는 괴물은 먼 쪽 줄에 섭니다. 쓰러지면(체력 0) 치웁니다.
  const foes = (combat?.enemies ?? []).map((e) => ({
    id: e.id,
    down: e.hp <= 0,
    boss: getEnemy(e.id)?.tier === "boss",
  }));
  if (combat && showStage({ realm, motion: ctx.settings.motion, foes }))
    playStage(combatStageEvents(lastCombat, combat));
  lastCombat = combat;
}

// 지금 단계의 화면 정보. 모르는 단계면 지도로 봅니다.
/** @param {Ctx} ctx */
const phaseOf = (ctx) => VIEWS[/** @type {keyof typeof VIEWS} */ (ctx.run?.phase ?? "map")] ?? VIEWS.map;

// 판 화면의 규약 객체
/** @type {import("#app/render/app.js").Page} */
export const runPage = {
  // 진행 중인 판이 없으면 새 기록 화면으로 보냅니다.
  redirect: (ctx) => (ctx.run ? null : "#/new"),

  // 화면 이름: 같은 단계 안에서는 다시 그리기만 하고, 단계가 바뀌면 새 화면으로 다룹니다.
  // 전투와 사건은 칸마다 다른 화면이 되게 지나온 칸 수를 붙입니다(전투 → 다음 전투도 새 화면).
  screen: (ctx) =>
    `run:${ctx.run?.phase ?? "none"}:${ctx.run?.phase === "battle" || ctx.run?.phase === "event" ? ctx.run.path.length : ""}`,
  title: (ctx) => phaseOf(ctx).title,
  surface: (ctx) => /** @type {"dark" | "light"} */ (phaseOf(ctx).surface),
  // 머리말 가운데에 보일 지금 위치와 체력(전투 중이면 전투의 체력)
  context: (ctx) => {
    const run = ctx.run;
    if (!run) return "";
    return `${run.act}장 · ${ACT_INFO[run.act].title} — 체력 ${run.combat ? run.combat.player.hp : run.hp}/${run.maxHp}`;
  },
  view: (ctx) => phaseOf(ctx).view(ctx),
  // 단계마다의 동작 표를 하나로 합칩니다(동작 이름이 서로 겹치지 않게 짓습니다).
  actions: {
    ...mapActions,
    ...battleActions,
    ...rewardActions,
    ...campActions,
    ...pickActions,
    ...gearActions,
    ...endActions,
  },

  // 화면(단계·전투)이 바뀌면 3D 배경을 멈추고 비교할 상태를 비웁니다. 전투면 그린 뒤 다시 켭니다.
  // `() => () => {...}`: mount는 할 일이 없고 "정리 함수"만 돌려줍니다.
  mount: () => () => {
    lastCombat = null;
    hideStage();
  },
  // 그릴 때마다: 전투면 떠오르는 숫자와 3D 연출을 처리합니다.
  afterRender: (ctx, main) => {
    if (ctx.run?.phase !== "battle") return;
    battleEffects(main);
    stageBattle(ctx);
  },
  keydown: (ctx, event) => {
    if (ctx.run?.phase === "battle") battleKeydown(ctx, event);
  },
};
