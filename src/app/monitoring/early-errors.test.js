// @vitest-environment jsdom
// 오류 수집(Sentry)을 "늦게 받는" 동작 테스트. Sentry는 첫 화면을 느리게 하지 않으려고 페이지를 다 받은 뒤 한가할 때 받습니다.
// 그 사이에 난 오류를 놓치지 않는지, 페이지가 끝내 다 받아지지 않아도 10초에는 받는지 봅니다.
// 실제 Sentry를 부르지 않도록 모듈을 가짜로 바꿉니다(vi.mock).
import { afterEach, expect, it, vi } from "vitest";

// vi.mock은 파일 맨 위로 끌어올려져 먼저 실행됩니다. 그 안에서 쓸 값은 vi.hoisted로 함께 끌어올려야 합니다.
// 가짜 Sentry: 부른 기록을 남기는 함수들과, 등록된 이벤트 처리기(processors)를 모아 두는 배열
const sentry = vi.hoisted(() => {
  /** @type {((event: any) => any)[]} */
  const processors = [];
  return {
    processors,
    init: vi.fn(),
    captureException: vi.fn(),
    captureMessage: vi.fn(),
    withScope: vi.fn((callback) => callback({ addEventProcessor: (processor) => processors.push(processor) })),
  };
});
// "./sentry.js"를 가져오면 위의 가짜가 나오게 합니다. web-vitals도 아무 일도 하지 않는 가짜로 바꿉니다.
vi.mock("./sentry.js", () => sentry);
vi.mock("web-vitals", () => ({ onCLS() {}, onINP() {}, onLCP() {}, onFCP() {}, onTTFB() {} }));

// 테스트마다: 진짜 시계로, 바꿔치기 되돌리기, 환경 변수 되돌리기, 모듈 기억 지우기(모듈이 처음 읽힐 때 DSN을 읽으므로)
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

// 큰 그림 때문에 load가 늦어지는 경우: 10초 기한에는 한가할 때를 기다리지 않고 바로 받아야 합니다.
it("load가 10초 안에 오지 않으면 한가할 때를 기다리지 않고 10초에 Sentry를 받는다", async () => {
  vi.useFakeTimers();
  // 문서가 아직 받는 중인 것처럼 꾸밉니다(getter를 바꿔치기).
  vi.spyOn(document, "readyState", "get").mockReturnValue("loading");

  // 한가한 때가 오지 않는 브라우저: 기한에 다시 requestIdleCallback을 기다리면 받지 못합니다.
  const original = window.requestIdleCallback;
  window.requestIdleCallback = vi.fn(() => 0);
  // DSN이 있는 것처럼 환경 변수를 넣고, 그 뒤에 모듈을 불러옵니다(동적 import).
  vi.stubEnv("VITE_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1");
  const { initMonitoring } = await import("./index.js");
  sentry.init.mockClear();

  try {
    initMonitoring();
    // 9초까지는 받지 않고, 10초가 되면 한 번 받습니다. finally에서 바꿔치기한 전역을 꼭 되돌립니다.
    await vi.advanceTimersByTimeAsync(9_000);
    expect(sentry.init).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalledTimes(1));
  } finally {
    if (original) window.requestIdleCallback = original;
    else delete window.requestIdleCallback;
  }
});

// 정상적인 경우: load가 오면 기한을 거두고 한가할 때를 기다립니다.
it("load가 10초 안에 오면 기한을 거두고 한가할 때를 기다린다", async () => {
  vi.useFakeTimers();
  vi.spyOn(document, "readyState", "get").mockReturnValue("loading");

  // 한가할 때 부를 함수를 모아 두었다가 직접 부릅니다.
  const idleCallbacks = [];
  const original = window.requestIdleCallback;
  window.requestIdleCallback = vi.fn((callback) => idleCallbacks.push(callback));
  vi.stubEnv("VITE_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1");
  const { initMonitoring } = await import("./index.js");
  sentry.init.mockClear();

  try {
    initMonitoring();
    await vi.advanceTimersByTimeAsync(9_000);
    window.dispatchEvent(new Event("load"));

    // 10초가 지나도 한가할 때가 오기 전에는 받지 않습니다.
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sentry.init).not.toHaveBeenCalled();
    for (const callback of idleCallbacks) callback();
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalledTimes(1));
  } finally {
    if (original) window.requestIdleCallback = original;
    else delete window.requestIdleCallback;
  }
});

// 받기 전에 난 오류는 모아 두었다가, 받은 뒤 "처리되지 않은 오류"(handled: false)로 표시해 보냅니다.
it("Sentry를 받기 전에 난 오류도 준비되면 처리되지 않은 오류로 보낸다", async () => {
  vi.stubEnv("VITE_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1");
  const { initMonitoring } = await import("./index.js");

  initMonitoring();
  const error = new Error("첫 화면 오류");
  window.dispatchEvent(new ErrorEvent("error", { error }));

  await vi.waitFor(() => expect(sentry.captureException).toHaveBeenCalledWith(error));
  const event = { exception: { values: [{ mechanism: { type: "generic", handled: true } }] } };
  for (const process of sentry.processors) process(event);
  expect(event.exception.values[0].mechanism).toEqual({ type: "onerror", handled: false });
});

// 개인 정보 보호: 콘솔 기록·세션·사용자 행동 기록(브레드크럼)을 모으는 연동은 끄고, 오류 잡기만 남깁니다.
it("콘솔·세션·브레드크럼 연동은 끈다", async () => {
  vi.stubEnv("VITE_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1");
  const { initMonitoring } = await import("./index.js");

  initMonitoring();
  await vi.waitFor(() => expect(sentry.init).toHaveBeenCalled());
  const { integrations } = sentry.init.mock.calls.at(-1)[0];
  const kept = integrations(["Console", "BrowserSession", "Breadcrumbs", "GlobalHandlers"].map((name) => ({ name })));
  expect(kept.map(({ name }) => name)).toEqual(["GlobalHandlers"]);

  // 감싼 콜백의 인수는 보내지 않습니다(사용자가 입력한 값이 섞일 수 있음).
  const { beforeSend } = sentry.init.mock.calls.at(-1)[0];
  expect(beforeSend({ extra: { arguments: ["secret"], __serialized__: { email: "a@b.c" }, other: 1 } })).toEqual({
    extra: { other: 1 },
  });
});
