// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 3D 층 조정자를 검사합니다. Babylon 장면(scene.js)은 jsdom에서 그릴 수 없으므로 가짜로 바꾸고,
 * 사용자가 겪는 결과(`<canvas>`가 생기는지, 숨는지, 2D 화면이 그대로인지)를 봅니다.
 */

const observable = () => {
  /** @type {(() => void)[]} */
  const list = [];
  return { add: (fn) => list.push(fn), notify: () => list.forEach((fn) => fn()) };
};

const fake = {
  engine: { onContextLostObservable: observable(), onContextRestoredObservable: observable() },
  setRealm: vi.fn(),
  play: vi.fn(),
  resume: vi.fn(),
  pause: vi.fn(),
  resize: vi.fn(),
  quality: { level: 0, slow: 0 },
};

vi.mock("./scene.js", () => ({ createBattleScene: () => fake }));

/** WebGL이 있는 것처럼(또는 없는 것처럼) 꾸밉니다. @param {boolean} ok */
function stubWebGL(ok) {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    /** @type {any} */ (() => (ok ? { getExtension: () => null } : null)),
  );
}

/** 모듈 상태(받아 둔 장면)를 테스트마다 새로 시작합니다. */
async function load() {
  vi.resetModules();
  return import("../index.js");
}

const stageCanvas = () => /** @type {HTMLCanvasElement | null} */ (document.querySelector("canvas.battle-stage"));
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** @param {DocumentVisibilityState} state */
function setVisibility(state) {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  document.body.innerHTML = '<main id="main"><h1>전투</h1></main>';
  setVisibility("visible");
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("2D 대체", () => {
  it("WebGL이 없으면 <canvas>를 만들지 않고 2D 화면 그대로 둡니다", async () => {
    stubWebGL(false);
    const { showStage } = await load();
    expect(showStage({ realm: "sanctuary", motion: "on" })).toBe(false);
    await settle();
    expect(stageCanvas()).toBeNull();
    expect(document.body.dataset.stage).toBeUndefined();
    expect(document.querySelector("h1")?.textContent).toBe("전투");
  });

  it("움직임을 끄면 3D를 켜지 않습니다", async () => {
    stubWebGL(true);
    const { showStage } = await load();
    expect(showStage({ realm: "sanctuary", motion: "off" })).toBe(false);
    expect(stageCanvas()).toBeNull();
  });

  it("동작 줄이기가 켜져 있으면 3D를 켜지 않습니다", async () => {
    stubWebGL(true);
    vi.stubGlobal("matchMedia", (/** @type {string} */ q) => ({
      matches: q.includes("reduce"),
      addEventListener: () => undefined,
    }));
    const { showStage } = await load();
    expect(showStage({ realm: "sanctuary", motion: "on" })).toBe(false);
    expect(stageCanvas()).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("3D 층", () => {
  it("전장에 들어가면 화면 낭독기에 숨긴 장식 <canvas>를 본문 밖에 깔고 그리기 시작합니다", async () => {
    stubWebGL(true);
    const { showStage } = await load();
    expect(showStage({ realm: "outer", motion: "on" })).toBe(true);
    await settle();
    const canvas = stageCanvas();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    expect(canvas?.closest("main")).toBeNull();
    expect(canvas?.dataset.stageState).toBe("running");
    expect(canvas?.dataset.stageRealm).toBe("outer");
    expect(fake.setRealm).toHaveBeenCalledWith("outer");
    expect(fake.resume).toHaveBeenCalled();
  });

  it("게임 이벤트를 장면에 넘기고, 전장을 떠나면 멈추고 숨깁니다", async () => {
    stubWebGL(true);
    const { hideStage, playStage, showStage, stageEvent } = await load();
    showStage({ realm: "divine", motion: "on" });
    await settle();
    const events = [stageEvent("card", "near"), stageEvent("hit", "far", { amount: 6 })];
    playStage(events);
    expect(fake.play).toHaveBeenCalledWith(events);
    expect(stageCanvas()?.dataset.stageEvents).toBe("2");

    hideStage();
    expect(fake.pause).toHaveBeenCalled();
    expect(stageCanvas()?.dataset.stageState).toBe("off");
    playStage(events);
    expect(fake.play).toHaveBeenCalledTimes(1);
  });

  it("탭이 숨으면 그리기를 멈추고, 다시 보이면 이어 그립니다", async () => {
    stubWebGL(true);
    const { showStage } = await load();
    showStage({ realm: "sanctuary", motion: "on" });
    await settle();
    setVisibility("hidden");
    expect(stageCanvas()?.dataset.stageState).toBe("paused");
    expect(fake.pause).toHaveBeenCalled();
    setVisibility("visible");
    expect(stageCanvas()?.dataset.stageState).toBe("running");
  });

  it("WebGL 맥락을 잃으면 멈추고, 되살아나면 다시 그립니다", async () => {
    stubWebGL(true);
    const { showStage } = await load();
    showStage({ realm: "sanctuary", motion: "on" });
    await settle();
    fake.engine.onContextLostObservable.notify();
    expect(stageCanvas()?.dataset.stageState).toBe("lost");
    fake.engine.onContextRestoredObservable.notify();
    expect(stageCanvas()?.dataset.stageState).toBe("running");
  });

  it("보는 중에 움직임을 끄면 다음 그리기에서 3D를 멈춥니다", async () => {
    stubWebGL(true);
    const { showStage } = await load();
    showStage({ realm: "sanctuary", motion: "on" });
    await settle();
    expect(showStage({ realm: "sanctuary", motion: "off" })).toBe(false);
    expect(stageCanvas()?.dataset.stageState).toBe("off");
  });
});
