/**
 * 피규어 게임의 인트로: 블랙홀과 여섯 세계. 레퍼런스(zero.humanisedigital.com)를 그대로 옮긴 장면(lib/blackhole)을 이 게임의 화면에 잇습니다.
 *
 * - 흐름: 빛나는 원(문) → 들어가기 → 블랙홀과 여섯 세계 → 굴릴 때마다 다음 세계로 날아감 → 마지막 별에서 더 굴리면 모두 무너짐
 *   → 빛실로 감긴 원(영) → 누르거나 더 굴리면 피규어 게임. 건너뛰기는 언제나 됩니다.
 * - 장면과 자료는 인트로를 볼 때만 받습니다. 받지 못하거나 WebGL2가 없으면 인트로 없이 게임을 엽니다.
 * - 뒤의 화면은 인트로가 닫힐 때까지 inert로 둡니다.
 */
import { h, prefersReducedMotion, srOnly } from "#shared/lib/index.js";
import { focusHeading } from "#shared/ui/index.js";
import { createTexts, WORLD_BOARDS } from "../../model/intro-texts.js";
import { rememberBlackholeSkip } from "../../model/intro-visit.js";
import "./blackhole-intro.css";

/** 게임 화면이 드러나는 시간(ms). blackhole-intro.css의 .is-leaving과 같게 둡니다. */
const LEAVE = 700;
/** 움직임 줄이기에서 장면 사이를 흐리는 시간(ms) */
const FADE = 180;
const MONO = '"JetBrains Mono", "ZeroSerif", ui-monospace, monospace';

/** 이 브라우저가 장면을 그릴 수 있는지(WebGL2). 한 번 확인하고 기억합니다. */
let supported = /** @type {boolean | null} */ (null);
export function canShowBlackhole() {
  supported ??= Boolean(document.createElement("canvas").getContext("webgl2"));
  return supported;
}

/** 그래픽 장치 없이 프로세서로만 그리는지(점의 수를 크게 줄임) @param {WebGL2RenderingContext} gl */
function isSoftware(gl) {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(
    String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
  );
}

/** 왼쪽 세 점 가운데 하나(움직임·빛·모양을 키우는 손잡이) */
const dot = () =>
  h(
    "button",
    {
      type: "button",
      class: "bh__dot",
      role: "slider",
      "aria-label": "세기",
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": "0",
    },
    h("i"),
    h("span"),
  );

/**
 * @param {{ motion?: boolean, onClose?: (boardId: string | null) => void }} options
 *   motion: 움직임 설정 / onClose: 닫힐 때. 끝까지 봤으면 마지막으로 머문 세계의 판, 건너뛰었으면 null
 * @returns {() => void} 인트로를 바로 치우는 함수(화면을 떠날 때)
 */
export function mountBlackholeIntro({ motion = true, onClose }) {
  const calm = !motion || prefersReducedMotion();
  const phone = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 700;
  const behind = [...document.body.children].filter((el) => el instanceof HTMLElement && !el.hasAttribute("inert"));
  for (const el of behind) el.setAttribute("inert", "");

  /** @type {{ begin: () => void, dispose: () => void, probe: any } | null} */
  let scene = null;
  let closed = false;
  const stop = new AbortController();

  /** 인트로를 닫고 게임을 드러냅니다. @param {string | null} boardId @param {boolean} [now] 흐려짐 없이 바로 */
  function close(boardId, now = false) {
    if (closed) return;
    closed = true;
    stop.abort();
    for (const el of behind) el.removeAttribute("inert");
    document.documentElement.classList.remove("has-blackhole");
    const end = () => {
      scene?.dispose();
      root.remove();
    };
    if (now) {
      end();
      return;
    }
    root.classList.add("is-leaving");
    root.setAttribute("inert", "");
    onClose?.(boardId);
    const main = document.querySelector("main");
    if (main) focusHeading(main);
    window.setTimeout(end, calm ? FADE : LEAVE);
  }

  const remember = /** @type {HTMLInputElement} */ (
    h("input", { type: "checkbox", id: "bh-remember", onchange: () => rememberBlackholeSkip(remember.checked) })
  );
  const canvas = /** @type {HTMLCanvasElement} */ (
    h("canvas", { class: "bh__canvas", "data-bh": "c", "aria-hidden": "true" })
  );
  // data-bh: 장면이 찾는 이름표. 모양은 class로만 정합니다.
  const root = h(
    "section",
    { class: "bh gate", "aria-label": "피규어 게임 인트로" },
    h("div", { class: "bh__door", "data-bh": "pt", "aria-hidden": "true" }, h("i"), h("i"), h("b")),
    canvas,
    h("canvas", { class: "bh__lines", "data-bh": "dial", "aria-hidden": "true" }),
    h(
      "div",
      { class: "bh__words bh__words--at", "data-bh": "at" },
      h("p", { class: "bh__when", "data-bh": "when", style: { "--i": "0" } }),
      h("h2", { class: "bh__name", "data-bh": "nm", style: { "--i": "1" } }, "피규어 게임"),
      h("p", { class: "bh__note", "data-bh": "sp", style: { "--i": "2" } }),
    ),
    h(
      "div",
      { class: "bh__words bh__words--say", "data-bh": "say" },
      h("p", { class: "bh__line", "data-bh": "line", style: { "--i": "3" } }),
    ),
    h(
      "button",
      { type: "button", class: "bh__go", "data-bh": "go" },
      h("b", null, h("i"), "들어가기", h("span", null, "소리와 함께")),
    ),
    h(
      "button",
      { type: "button", class: "bh__view", "data-bh": "d3", "aria-pressed": "false", "aria-label": "입체로 보기" },
      h("span", null, "2D"),
      h("i"),
      h("span", null, "3D"),
    ),
    h(
      "div",
      { class: "bh__dots", "data-bh": "el", role: "group", "aria-label": "이 세계의 세기 바꾸기" },
      dot(),
      dot(),
      dot(),
    ),
    h(
      "button",
      { type: "button", class: "bh__sound", "data-bh": "snd", "aria-pressed": "false" },
      h("canvas", { "aria-hidden": "true" }),
      h("span"),
    ),
    h("div", { class: "bh__keys", "data-bh": "ky", "aria-hidden": "true" }),
    h(
      "div",
      { class: "bh__corner" },
      h(
        "button",
        { type: "button", class: "bh__skip", onclick: () => close(null) },
        "건너뛰기",
        srOnly(" (피규어 게임으로)"),
      ),
      h("label", { class: "bh__remember", for: "bh-remember" }, remember, "다음부터 바로 시작"),
    ),
    h("div", { class: "sr-only", "data-bh": "live", "aria-live": "polite" }),
    h(
      "p",
      { class: "sr-only" },
      "블랙홀 둘레의 여섯 세계를 차례로 지나는 인트로입니다. 아래 화살표로 다음 세계, 위 화살표로 이전 세계로 가고, 마지막 세계에서 더 가면 피규어 게임이 열립니다. Escape로 건너뜁니다.",
    ),
  );

  document.documentElement.classList.add("has-blackhole");
  document.body.prepend(root);
  // Escape: 입체 보기에서는 장면이 평면으로 바꾸고, 그 밖에는 건너뜁니다.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || (root.classList.contains("m3") && root.classList.contains("on"))) return;
      event.preventDefault();
      close(null);
    },
    { capture: true, signal: stop.signal },
  );

  const elements = new Map();
  /** 움직임 줄이기: 화면을 짧게 흐렸다가 바뀐 자리에서 다시 보입니다. @param {() => void} change @param {() => void} done */
  const fade = (change, done) => {
    root.classList.add("is-fading");
    window.setTimeout(() => {
      change();
      root.classList.remove("is-fading");
      window.setTimeout(done, FADE);
    }, FADE);
  };

  // 장면 묶음과 자료 주소는 여기서부터 받습니다. 하나라도 실패하면 인트로 없이 게임을 엽니다.
  void Promise.all([
    import("../../lib/blackhole/scene.js"),
    import("../../lib/blackhole/assets.js"),
    document.fonts?.load(`400 12px ${MONO}`, "가A1"),
  ])
    .then(([{ createScene }, assets]) => {
      if (closed) return;
      const gl = canvas.getContext("webgl2", {
        antialias: false,
        alpha: false,
        depth: false,
        powerPreference: "high-performance",
      });
      if (!gl) throw new Error("WebGL2를 쓸 수 없습니다.");
      canvas.addEventListener("webglcontextlost", () => close(null), { signal: stop.signal });
      scene = createScene({
        gl,
        root,
        phone,
        calm,
        soft: isSoftware(gl),
        font: MONO,
        text: createTexts(),
        el: (/** @type {string} */ name) => {
          if (!elements.has(name)) elements.set(name, root.querySelector(`[data-bh="${name}"]`));
          return elements.get(name);
        },
        canvas: () => document.createElement("canvas"),
        hands: assets.hands,
        json: assets.json,
        score: assets.score,
        scoreCut: assets.SCORE_CUT,
        worker: assets.createWorker,
        fade,
        onEnter: (/** @type {keyof typeof WORLD_BOARDS} */ world) => close(WORLD_BOARDS[world] ?? null),
      });
      // 개발 서버에서만: 원본과 수치를 견주는 창구
      if (import.meta.env.DEV) Object.assign(window, { __bh: scene.probe });
    })
    .catch((error) => {
      console.error(error);
      close(null);
    });

  return () => close(null, true);
}
