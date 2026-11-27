import { h, prefersReducedMotion, srOnly, svg } from "#shared/lib/index.js";

import { startDust } from "../lib/dust.js";
import { createDrone } from "../lib/drone.js";
import { rememberIntroSkip } from "../model/visit.js";

import "./intro.css";

/** 입장 연출이 끝나는 시각(ms): 화면이 사라지기 시작(1800) + 사라지는 시간(600). intro.css와 같게 둡니다. */
export const ENTER_DURATION = 2400;

/** 소리 막대 아이콘(장식) */
const soundIcon = () =>
  svg(
    "svg",
    { width: "14", height: "12", viewBox: "0 0 14 12", "aria-hidden": "true", focusable: "false" },
    svg("rect", { x: "0", y: "3", width: "2.2", height: "6", rx: "1.1" }),
    svg("rect", { x: "5", y: "1", width: "2.2", height: "10", rx: "1.1" }),
    svg("rect", { x: "10", y: "2.5", width: "2.2", height: "7", rx: "1.1" }),
  );

/** 거친 입자 무늬를 작은 canvas로 만들어 data: 주소로 씁니다(그림 파일 없음). */
function grainUrl() {
  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return "";
  const image = context.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    image.data[i] = v;
    image.data[i + 1] = v;
    image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  try {
    return `url(${canvas.toDataURL("image/png")})`;
  } catch {
    return "";
  }
}

/**
 * 입장 인트로: 태초의 공허 「영(零)」으로 열리는 틈. 입장하면 틈 속으로 다가가다 빛에 잠기며 처음 화면이 나타납니다.
 * 뒤의 게임 화면은 인트로가 닫힐 때까지 inert로 둡니다.
 * @param {{ motion?: boolean, onClose?: () => void }} [options] motion: 움직임 설정(끄면 정지 화면)
 * @returns {HTMLElement}
 */
export function mountIntro({ motion = true, onClose } = {}) {
  const still = !motion || prefersReducedMotion();
  const drone = createDrone();
  const behind = [...document.body.children].filter((el) => el instanceof HTMLElement && !el.hasAttribute("inert"));
  for (const el of behind) el.setAttribute("inert", "");

  /** @type {() => void} */
  let stopDust = () => undefined;
  let closed = false;
  let soundOn = false;

  const close = () => {
    if (closed) return;
    closed = true;
    stopDust();
    drone.stop(0.3);
    section.remove();
    for (const el of behind) el.removeAttribute("inert");
    document.documentElement.classList.remove("has-intro");
    // 처음 화면의 제목으로 초점을 옮겨 화면 낭독기가 새 화면을 알게 합니다.
    const heading = /** @type {HTMLElement | null} */ (document.querySelector("main h1"));
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
    onClose?.();
  };

  const enter = () => {
    if (section.dataset.state === "entering") return;
    if (remember.checked) rememberIntroSkip(true);
    if (still) {
      close();
      return;
    }
    section.dataset.state = "entering";
    drone.stop(1.2);
    window.setTimeout(close, ENTER_DURATION);
  };

  const skip = () => {
    if (remember.checked) rememberIntroSkip(true);
    close();
  };

  const remember = /** @type {HTMLInputElement} */ (
    h("input", {
      type: "checkbox",
      class: "intro__check",
      id: "intro-remember",
      onchange: () => rememberIntroSkip(remember.checked),
    })
  );

  const soundLabel = h("span", { lang: "en" }, "TAP TO ENABLE SOUND");
  const sound = h(
    "button",
    {
      type: "button",
      class: "intro__sound",
      "aria-pressed": "false",
      onclick: () => {
        soundOn = !soundOn;
        if (soundOn) drone.start();
        else drone.stop();
        sound.setAttribute("aria-pressed", String(soundOn));
        sound.classList.toggle("is-on", soundOn);
        soundLabel.textContent = soundOn ? "SOUND ON" : "TAP TO ENABLE SOUND";
      },
    },
    h("span", { class: "intro__sound-icon" }, soundIcon()),
    soundLabel,
    srOnly(" (낮은 울림 소리)"),
  );

  const canvas = /** @type {HTMLCanvasElement} */ (h("canvas", { class: "intro__dust", "aria-hidden": "true" }));

  const section = h(
    "section",
    {
      class: ["intro", still && "intro--still"],
      "aria-label": "ZERO 입장",
      "data-state": "idle",
      style: { "--intro-grain": grainUrl() },
      onkeydown: (/** @type {KeyboardEvent} */ event) => {
        if (event.key === "Escape") skip();
      },
    },
    h(
      "div",
      { class: "intro__scene", "aria-hidden": "true" },
      h(
        "div",
        { class: "intro__gate" },
        h("div", { class: "intro__wall intro__wall--left" }),
        h("div", { class: "intro__wall intro__wall--right" }),
        h("div", { class: "intro__door" }),
        h("div", { class: "intro__floor" }),
      ),
      h("div", { class: "intro__bloom-wrap" }, h("div", { class: "intro__bloom" })),
      h("div", { class: "intro__slit" }),
      h("div", { class: "intro__core" }),
    ),
    h("div", { class: "intro__vignette", "aria-hidden": "true" }),
    h("div", { class: "intro__shade", "aria-hidden": "true" }),
    canvas,
    h("div", { class: "intro__flash", "aria-hidden": "true" }),
    h("div", { class: "intro__dim", "aria-hidden": "true" }),
    h(
      "button",
      { type: "button", class: "intro__enter", "aria-describedby": "intro-enter-hint", onclick: enter },
      h("span", { class: "intro__line", lang: "en" }, "STEP INTO THE VOID."),
      h("span", { class: "intro__cta-wrap" }, h("span", { class: "intro__cta", lang: "en" }, "ENTER")),
    ),
    h("span", { id: "intro-enter-hint", class: "sr-only" }, "태초의 공허를 지나 ZERO 처음 화면으로 들어갑니다."),
    h(
      "div",
      { class: "intro__corner" },
      h("button", { type: "button", class: "intro__skip", onclick: skip }, "건너뛰기"),
      h(
        "label",
        { class: "intro__remember", for: "intro-remember" },
        remember,
        h("span", { class: "intro__box", "aria-hidden": "true" }),
        "다음부터 바로 시작",
      ),
    ),
    sound,
    h("div", { class: "intro__grain", "aria-hidden": "true" }),
  );

  document.documentElement.classList.add("has-intro");
  document.body.prepend(section);
  stopDust = startDust(canvas, { still });
  // 뒤 화면이 inert라 Tab을 누르면 입장 단추부터 갑니다. (레퍼런스처럼 처음에는 초점 표시 없이 둠)
  return section;
}
