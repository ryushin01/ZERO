// @vitest-environment jsdom
// 3D 층 조정자(widgets/battle-stage) 테스트. Babylon 장면(scene.js)은 jsdom에서 그릴 수 없으므로 가짜로 바꾸고,
// 사용자가 겪는 결과(`<canvas>`가 생기는지, 숨는지, 2D 화면이 그대로인지)를 봅니다.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Babylon의 "알림 창구"(Observable)를 흉내 낸 가짜: add로 듣는 함수를 등록하고, notify로 모두 부릅니다.
const observable = () => {
  /** @type {(() => void)[]} */
  const list = [];
  return { add: (fn) => list.push(fn), notify: () => list.forEach((fn) => fn()) };
};

// 가짜 장면. 조정자가 장면의 어떤 함수를 불렀는지(setRealm, play, pause…)를 기록합니다.
const fake = {
  engine: { onContextLostObservable: observable(), onContextRestoredObservable: observable() },
  setRealm: vi.fn(),
  setFoes: vi.fn(),
  play: vi.fn(),
  resume: vi.fn(),
  pause: vi.fn(),
  resize: vi.fn(),
  quality: { level: 0, slow: 0 },
};

// 진짜 장면 모듈 대신 가짜를 돌려주게 합니다. 덕분에 Babylon(수백 kB)을 읽지 않고 테스트가 돕니다.
vi.mock("./scene.js", () => ({ createBattleScene: () => fake }));

/** @param {boolean} ok */
// WebGL이 있는 것처럼(또는 없는 것처럼) 꾸밉니다: 캔버스의 getContext가 값을 주면 "있음", null이면 "없음"
function stubWebGL(ok) {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    /** @type {any} */ (() => (ok ? { getExtension: () => null } : null)),
  );
}

// 모듈 상태(받아 둔 장면)를 테스트마다 새로 시작합니다.
async function load() {
  vi.resetModules();
  return import("../index.js");
}

// 3D 캔버스를 찾는 도우미와, 쌓인 약속이 끝나기를 기다리는 도우미
const stageCanvas = () => /** @type {HTMLCanvasElement | null} */ (document.querySelector("canvas.battle-stage"));
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** @param {DocumentVisibilityState} state */
// 탭의 보임 상태를 바꾸고 그 이벤트를 일으킵니다.
function setVisibility(state) {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

// 테스트마다: 전투 화면처럼 본문을 만들고, 탭을 보이는 상태로 두고, 가짜 함수들의 기록을 지웁니다.
beforeEach(() => {
  document.body.innerHTML = '<main id="main"><h1>전투</h1></main>';
  setVisibility("visible");
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// 3D를 켤 수 없을 때는 아무것도 하지 않아야 합니다(게임은 2D 그대로).
describe("2D 대체", () => {
  // showStage가 false를 돌려주고, 캔버스도 body의 표시도 없으며 본문은 그대로입니다.
  it("WebGL이 없으면 <canvas>를 만들지 않고 2D 화면 그대로 둡니다", async () => {
    stubWebGL(false);
    const { showStage } = await load();
    expect(showStage({ realm: "sanctuary", motion: "on" })).toBe(false);
    await settle();
    expect(stageCanvas()).toBeNull();
    expect(document.body.dataset.stage).toBeUndefined();
    expect(document.querySelector("h1")?.textContent).toBe("전투");
  });

  // 게임 설정에서 움직임을 끈 경우
  it("움직임을 끄면 3D를 켜지 않습니다", async () => {
    stubWebGL(true);
    const { showStage } = await load();
    expect(showStage({ realm: "sanctuary", motion: "off" })).toBe(false);
    expect(stageCanvas()).toBeNull();
  });

  // 운영체제 설정: matchMedia를 "reduce 질의에는 참"이라고 답하는 가짜로 바꿉니다.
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

// 3D를 켤 수 있을 때
describe("3D 층", () => {
  // 캔버스는 꾸밈이라 낭독기에 숨기고(aria-hidden), 본문(main) 밖에 둡니다(morph가 본문을 다시 그릴 때 지워지지 않게).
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

  // 괴물 모델(public/enemies)을 세울 수 있게 전투의 괴물들을 장면에 넘깁니다. 듀얼처럼 괴물이 없으면 빈 목록입니다.
  it("전투의 괴물 목록을 장면에 넘기고, 괴물이 없는 화면에서는 비웁니다", async () => {
    stubWebGL(true);
    const { showStage } = await load();
    const foes = [{ id: "hydra", down: false, boss: false }];
    showStage({ realm: "sanctuary", motion: "on", foes });
    await settle();
    expect(fake.setFoes).toHaveBeenLastCalledWith(foes);
    showStage({ realm: "sanctuary", motion: "on" });
    expect(fake.setFoes).toHaveBeenLastCalledWith([]);
  });

  // 연출 이벤트를 장면에 넘기고 횟수를 캔버스에 적습니다(E2E가 그 속성을 봄). 떠난 뒤에는 넘기지 않습니다.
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

  // 보이지 않는 탭에서는 그리지 않습니다.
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

  // 가짜 엔진의 알림을 직접 일으켜, 맥락을 잃었을 때와 되살아났을 때의 상태를 봅니다.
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

  // 전투 중에 설정을 바꿔도 다음 그리기에서 3D가 멈춥니다.
  it("보는 중에 움직임을 끄면 다음 그리기에서 3D를 멈춥니다", async () => {
    stubWebGL(true);
    const { showStage } = await load();
    showStage({ realm: "sanctuary", motion: "on" });
    await settle();
    expect(showStage({ realm: "sanctuary", motion: "off" })).toBe(false);
    expect(stageCanvas()?.dataset.stageState).toBe("off");
  });
});
