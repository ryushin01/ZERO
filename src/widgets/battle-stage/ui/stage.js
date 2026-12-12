/**
 * 전장 3D 배경 층을 켜고 끄는 조정자. Babylon은 여기서 import()로 처음 전장에 들어갈 때만 받습니다.
 *
 * - 화면(본문)은 그대로 두고, 그 뒤에 장식용 `<canvas>` 하나(aria-hidden)를 깝니다. 패치(morph)가 닿지 않도록 본문 밖(body 끝)에 둡니다.
 * - 쓸 수 없으면(움직임을 끈 설정·동작 줄이기·WebGL 없음·묶음을 받지 못함) 아무것도 하지 않아 기존 2D 화면 그대로 플레이합니다.
 * - 탭이 숨으면 그리기를 멈추고, WebGL 맥락을 잃으면 멈췄다가 되살아나면 다시 그립니다. (되살리기는 Babylon이 맡음)
 * - `<canvas>`의 data-stage-* 속성은 상태 확인(E2E)용입니다.
 */
import { prefersReducedMotion } from "#shared/lib/index.js";

import { canUseStage, hasWebGL } from "../lib/support.js";
import { isStageRealm } from "../model/looks.js";
import { initialQuality } from "../model/quality.js";

import "./battle-stage.css";

/**
 * @typedef {import("../model/looks.js").StageRealm} StageRealm
 * @typedef {import("../model/events.js").StageEvent} StageEvent
 * @typedef {ReturnType<typeof import("./scene.js").createBattleScene>} BattleScene
 * @typedef {"loading" | "running" | "paused" | "lost" | "off"} StageState
 * @typedef {import("../model/foes.js").Foe} Foe
 */

// 아래는 이 모듈이 기억하는 상태입니다(모듈 변수: 앱 전체에 하나뿐).
// 그리는 canvas / 만들어진 장면 / 장면 묶음을 받는 중인 약속
/** @type {HTMLCanvasElement | null} */
let canvas = null;
/** @type {BattleScene | null} */
let scene = null;
/** @type {Promise<BattleScene | null> | null} */
let loading = null;

/** 묶음을 받지 못했거나 장면을 만들지 못하면 이번 탭에서는 다시 시도하지 않습니다. */
let broken = false;
// active: 전장 화면에 있는지 / lost: WebGL 맥락을 잃었는지 / played: 지금까지 띄운 연출 수 / realm: 지금 영역
let active = false;
let lost = false;
let played = 0;
/** @type {StageRealm} */
let realm = "sanctuary";
/** 지금 전투의 괴물들(모델이 있는 괴물만 3D로 섬) @type {Foe[]} */
let foes = [];

// 지금 상태를 canvas와 <body>에 적습니다. <body data-stage="3d">일 때 CSS가 본문 배경을 비쳐 보이게 합니다.
/** @param {StageState} state */
function mark(state) {
  if (!canvas) return;
  canvas.dataset.stageState = state;
  if (state === "running") document.body.dataset.stage = "3d";
  else delete document.body.dataset.stage;
}

// canvas가 없으면 만들어 body 끝에 붙입니다.
function ensureCanvas() {
  if (canvas?.isConnected) return canvas;
  canvas = document.createElement("canvas");
  canvas.className = "battle-stage";
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.stageEvents = "0";
  document.body.append(canvas);
  return canvas;
}

/** 지금 그려도 되면 그리고, 아니면 멈춥니다. */
function sync() {
  if (!scene) return;
  // 전장에 있고, 맥락이 살아 있고, 탭이 보일 때만 그립니다(안 보이는 탭에서 그리면 배터리만 씀).
  if (active && !lost && document.visibilityState !== "hidden") {
    scene.resize();
    scene.resume();
    mark("running");
  } else {
    scene.pause();
    mark(lost ? "lost" : active ? "paused" : "off");
  }
}

// 장면 묶음(Babylon 포함)을 받아 장면을 만듭니다. 여러 번 불러도 한 번만 받습니다(??=).
/** @returns {Promise<BattleScene | null>} */
function load() {
  loading ??= import("./scene.js")
    .then(({ createBattleScene }) => {
      const el = ensureCanvas();
      // 기기 정보로 처음 품질을 정합니다. (pointer: coarse)는 손가락처럼 굵은 포인터, 곧 터치 기기입니다.
      const device = { width: window.innerWidth, coarse: Boolean(window.matchMedia?.("(pointer: coarse)").matches) };
      const created = createBattleScene(el, {
        realm,
        quality: initialQuality(device),
        onQuality: (q) => {
          el.dataset.stageQuality = String(q.level);
        },
      });
      el.dataset.stageQuality = String(created.quality.level);
      // 그래픽 맥락을 잃었을 때(다른 탭이 GPU를 많이 쓸 때 등)와 되찾았을 때를 듣습니다.
      created.engine.onContextLostObservable.add(() => {
        lost = true;
        sync();
      });
      created.engine.onContextRestoredObservable.add(() => {
        lost = false;
        sync();
      });
      scene = created;
      return created;
    })
    // 받지 못하면 canvas를 치우고, 이 탭에서는 다시 시도하지 않습니다(2D로 계속 플레이).
    .catch(() => {
      broken = true;
      canvas?.remove();
      canvas = null;
      return null;
    });
  return loading;
}

// 전역 리스너는 한 번만 답니다.
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  // 탭이 숨거나 다시 보일 때, 창 크기가 바뀔 때
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("resize", () => scene?.resize());

  // 보는 중에 동작 줄이기를 켜면 바로 멈춥니다.
  window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", (event) => {
    if (event.matches) hideStage();
  });
}

/**
 * 전장 3D 배경을 켭니다. 켜지 못하면 false를 돌려주고 2D 화면 그대로 둡니다.
 * @param {{ realm: StageRealm, motion: string, foes?: Foe[] }} options foes: 먼 쪽 줄에 세울 괴물(없으면 비움)
 * @returns {boolean}
 */
// `realm: next`: 받은 realm을 next라는 이름으로 씁니다(모듈 변수 realm과 이름이 겹치지 않게).
export function showStage({ realm: next, motion, foes: list = [] }) {
  if (broken || !canUseStage({ motion, reduced: prefersReducedMotion(), webgl: hasWebGL })) {
    hideStage();
    return false;
  }
  if (isStageRealm(next)) realm = next;
  foes = list;
  active = true;
  listen();
  const el = ensureCanvas();
  el.dataset.stageRealm = realm;
  // 이미 장면이 있으면 영역만 바꾸고, 없으면 받기 시작합니다.
  if (scene) {
    scene.setRealm(realm);
    scene.setFoes(foes);
    sync();
  } else {
    mark("loading");
    void load().then((s) => {
      if (!s) return;
      s.setRealm(realm);
      s.setFoes(foes);
      sync();
    });
  }
  return true;
}

// 게임 이벤트에 맞춘 연출을 띄웁니다. 켜져 있지 않으면 버립니다.
/** @param {StageEvent[]} events */
export function playStage(events) {
  if (!events.length || !active || !scene || !canvas) return;
  scene.play(events);
  played += events.length;
  canvas.dataset.stageEvents = String(played);
}

/** 전장을 떠나면 그리기를 멈추고 `<canvas>`를 숨깁니다. (맥락은 다음 전투를 위해 남겨 둠) */
export function hideStage() {
  active = false;
  if (scene) sync();
  else if (canvas) mark("off");
}
