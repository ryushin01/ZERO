/**
 * 피규어 게임의 3D 판을 켜고 끄는 조정자. 전장 배경(stage.js)과 같은 방식으로, Babylon은 처음 켤 때만 받습니다.
 *
 * - `<canvas>`는 패치(morph)가 닿지 않게 본문 밖(body 끝)에 두고, 화면이 비워 둔 자리(slot) 위에 겹쳐 놓습니다.
 * - 쓸 수 없으면(움직임 끔·동작 줄이기·WebGL 없음·묶음을 받지 못함) 아무것도 하지 않습니다. 놀이는 DOM 판만으로 됩니다.
 * - `<canvas>`는 보조 기술에 숨깁니다(aria-hidden). 칸을 누르면 화면에 알려 주기만 하고(onPick), 같은 일은 DOM 판의 버튼으로도 됩니다.
 * - `<canvas>`의 data-board-state는 상태 확인(E2E)용입니다.
 */
import { prefersReducedMotion } from "#shared/lib/index.js";
import { canUseStage, hasWebGL } from "../lib/support.js";
import "./board.css";

/**
 * @typedef {import("./board-scene.js").BoardLook} BoardLook
 * @typedef {ReturnType<typeof import("./board-scene.js").createBoardScene>} BoardScene
 */

/** @type {HTMLCanvasElement | null} */
let canvas = null;
/** @type {BoardScene | null} */
let scene = null;
/** @type {Promise<BoardScene | null> | null} */
let loading = null;
/** 묶음을 받지 못했거나 장면을 만들지 못하면 이번 탭에서는 다시 시도하지 않습니다. */
let broken = false;
let active = false;
let lost = false;
/** @type {HTMLElement | null} */
let slot = null;
/** @type {BoardLook | null} */
let look = null;
/** @type {(key: string) => void} */
let onPick = () => {};

/** @param {"loading" | "running" | "paused" | "lost" | "off"} state */
function mark(state) {
  if (canvas) canvas.dataset.boardState = state;
  // 화면의 CSS가 이 표시를 보고 3D 판이 놓일 자리를 펼칩니다.
  if (state === "running") document.body.dataset.board = "3d";
  else delete document.body.dataset.board;
}

function ensureCanvas() {
  if (canvas?.isConnected) return canvas;
  canvas = document.createElement("canvas");
  canvas.className = "skirmish-board";
  canvas.setAttribute("aria-hidden", "true");
  // 누른 자리의 칸을 찾아 화면에 알립니다.
  canvas.addEventListener("click", (event) => {
    const key = scene?.pick(event.offsetX, event.offsetY);
    if (key) onPick(key);
  });
  document.body.append(canvas);
  return canvas;
}

/** `<canvas>`를 화면이 비워 둔 자리 위에 겹쳐 놓습니다. */
function place() {
  if (!canvas || !slot?.isConnected) return;
  const rect = slot.getBoundingClientRect();
  canvas.style.left = `${rect.left + window.scrollX}px`;
  canvas.style.top = `${rect.top + window.scrollY}px`;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  scene?.resize();
}

/** 지금 그려도 되면 그리고, 아니면 멈춥니다. */
function sync() {
  if (!scene) return;
  if (active && !lost && document.visibilityState !== "hidden") {
    mark("running");
    place();
    if (look) scene.update(look);
    scene.resume();
  } else {
    scene.pause();
    mark(lost ? "lost" : active ? "paused" : "off");
  }
}

/** @returns {Promise<BoardScene | null>} */
function load() {
  loading ??= import("./board-scene.js")
    .then(({ createBoardScene }) => {
      const created = createBoardScene(ensureCanvas(), { onPick: (key) => onPick(key) });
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
    .catch(() => {
      broken = true;
      canvas?.remove();
      canvas = null;
      return null;
    });
  return loading;
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("resize", () => {
    if (active) place();
  });
  window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", (event) => {
    if (event.matches) hideBoard();
  });
}

/**
 * 3D 판을 켜고 지금 모습을 그립니다. 켜지 못하면 false를 돌려주고 아무것도 하지 않습니다.
 * @param {{ motion: string, slot: HTMLElement | null, look: BoardLook, onPick: (key: string) => void }} options
 * @returns {boolean}
 */
export function showBoard(options) {
  if (
    broken ||
    !options.slot ||
    !canUseStage({ motion: options.motion, reduced: prefersReducedMotion(), webgl: hasWebGL })
  ) {
    hideBoard();
    return false;
  }
  ({ slot, look, onPick } = options);
  active = true;
  listen();
  ensureCanvas();
  if (scene) sync();
  else {
    mark("loading");
    void load().then((created) => {
      if (created) sync();
    });
  }
  return true;
}

/** 판을 떠나면 그리기를 멈추고 `<canvas>`를 숨깁니다. */
export function hideBoard() {
  active = false;
  if (scene) sync();
  else if (canvas) mark("off");
}
