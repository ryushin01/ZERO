// @vitest-environment jsdom
// 저장소(store.js) 테스트. store는 앱의 상태 하나(판·기록·설정·화면 임시 상태)를 들고, 바뀌면 구독자(화면)를 부릅니다.
// 브라우저 저장소(localStorage)에도 저장하므로 "탭을 두 개 열었을 때" 서로의 저장을 망치지 않는지가 중요합니다.
// 테스트에서는 createStore()를 두 번 불러 두 탭을 흉내 냅니다(같은 jsdom의 localStorage를 함께 씀).
import { beforeEach, describe, expect, it } from "vitest";

import { createRun } from "#features/run/index.js";

import { createStore } from "./store.js";

describe("createStore", () => {
  // 테스트마다 저장소를 비웁니다.
  beforeEach(() => localStorage.clear());

  it("다른 탭이 먼저 저장한 서가 복원 기록을 지우지 않습니다", () => {
    // 두 탭이 같은 (빈) 기록에서 시작해 각자 다른 판을 시작합니다. 나중에 저장한 탭이 먼저 저장한 탭의 서가 기록을 지우면 안 됩니다.
    const tabA = createStore();
    const tabB = createStore();
    tabA.setRun(createRun({ seed: 1, guide: "greek" }));
    tabB.setRun(createRun({ seed: 2, guide: "norse" }));
    // 두 판의 길잡이 카드 넷이 모두 기록에 남아 있어야 합니다(저장 직전에 저장소의 최신 기록과 합침).
    const saved = JSON.parse(localStorage.getItem("zero:records"));
    expect(saved.seen).toHaveLength(4);
    expect(saved.seen).toEqual(expect.arrayContaining(tabA.state.records.seen.slice(0, 2)));
  });

  // 브라우저는 다른 탭이 저장소를 바꾸면 storage 이벤트를 보냅니다. 테스트에서는 그 이벤트를 직접 일으킵니다(dispatchEvent).
  it("다른 탭의 기록 변경을 storage 이벤트로 받아옵니다", () => {
    const tab = createStore();
    localStorage.setItem("zero:records", JSON.stringify({ runs: 3, wins: 1, bestFloor: 9, seen: ["zeus"], daily: {} }));
    window.dispatchEvent(new StorageEvent("storage", { key: "zero:records" }));
    expect(tab.state.records).toMatchObject({ runs: 3, seen: ["zeus"] });
  });

  // 탭 B가 옛 판을 들고 있다가 저장하면 탭 A의 진행을 덮어쓰게 됩니다. 그래서 다른 탭이 판을 바꾸면 이 탭도 그 판으로 바꿉니다.
  it("다른 탭이 판을 바꾸면 이 탭도 그 판으로 다시 그려, 늦게 저장한 탭이 덮어쓰지 않게 합니다", () => {
    const tabA = createStore();
    const tabB = createStore();
    let renders = 0;
    // 구독: 상태가 바뀔 때마다 불리는 함수. 다시 그린 횟수를 셉니다.
    tabB.subscribe(() => (renders += 1));
    const run = createRun({ seed: 5, guide: "greek" });
    tabA.setRun(run);

    // 브라우저는 저장한 탭이 아니라 다른 탭에만 storage 이벤트를 보냅니다.
    window.dispatchEvent(new StorageEvent("storage", { key: "zero:run" }));
    expect(tabB.state.run?.seed).toBe(5);
    expect(renders).toBe(1);

    tabA.setRun(null);
    window.dispatchEvent(new StorageEvent("storage", { key: "zero:run" }));
    expect(tabB.state.run).toBeNull();
  });

  // 설정, 듀얼(다른 탭이 바꾸면 이 탭이 들고 있던 듀얼을 버려 저장소의 것을 다시 읽게 함),
  // 저장소 전체 비우기(key가 null인 이벤트)도 따라갑니다.
  it("다른 탭의 설정과 듀얼 변경, 저장소 전체 비우기도 받아옵니다", () => {
    const tab = createStore();
    localStorage.setItem("zero:settings", JSON.stringify({ motion: "off" }));
    window.dispatchEvent(new StorageEvent("storage", { key: "zero:settings" }));
    expect(tab.state.settings.motion).toBe("off");

    tab.setUi("duel", { duel: { players: [{}, {}] }, classes: ["knight", "mage"] });
    window.dispatchEvent(new StorageEvent("storage", { key: "zero:duel" }));
    expect(tab.state.ui.duel?.duel).toBeUndefined();
    expect(tab.state.ui.duel?.classes).toEqual(["knight", "mage"]);

    tab.setRun(createRun({ seed: 6, guide: "norse" }));
    localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(tab.state.run).toBeNull();
    expect(tab.state.records.seen).toEqual([]);
  });

  // 같은 출처의 다른 값이 바뀐 것에는 반응하지 않습니다.
  it("상관없는 저장소 열쇠의 변경은 다시 그리지 않습니다", () => {
    const tab = createStore();
    let renders = 0;
    tab.subscribe(() => (renders += 1));
    window.dispatchEvent(new StorageEvent("storage", { key: "other-app" }));
    expect(renders).toBe(0);
  });

  // batch: 여러 값을 바꿔도 끝날 때 한 번만 다시 그립니다(겹쳐 써도 가장 바깥이 끝날 때 한 번). 묶음 밖에서는 바꿀 때마다 그립니다.
  it("묶음 갱신은 끝날 때 한 번만 다시 그리고, 끝나자마자(동기로) 그립니다", () => {
    const store = createStore();
    let renders = 0;
    store.subscribe(() => (renders += 1));
    store.batch(() => {
      store.setUi("run", { selected: null });
      store.setRun(createRun({ seed: 8, guide: "greek" }));
      store.batch(() => store.setUi("run", { selected: "c1" }));
      expect(renders).toBe(0);
    });
    expect(renders).toBe(1);
    store.setUi("run", { selected: null });
    expect(renders).toBe(2);
  });

  // 화면을 떠나면 그 화면의 임시 상태(고른 카드 등)를 지웁니다. 보이지 않는 화면의 일이라 다시 그리지 않습니다.
  it("떠난 화면의 임시 상태를 지우되 다시 그리지 않습니다", () => {
    const store = createStore();
    let renders = 0;
    store.setUi("run:battle:3", { selected: "c1" });
    store.subscribe(() => (renders += 1));
    store.dropUi("run:battle:3");
    expect(store.state.ui["run:battle:3"]).toBeUndefined();
    expect(renders).toBe(0);
  });

  // 기록 지우기는 저장된 듀얼도 함께 지웁니다. 고른 클래스는 남깁니다.
  it("기록을 지우면 저장해 둔 듀얼과 화면에 남은 듀얼도 지웁니다", () => {
    const store = createStore();
    localStorage.setItem("zero:duel", JSON.stringify({ players: [{}, {}] }));
    store.setUi("duel", { duel: { players: [{}, {}] }, classes: ["knight", "mage"] });
    store.resetRecords();
    expect(localStorage.getItem("zero:duel")).toBeNull();
    expect(store.state.ui.duel?.duel).toBeNull();
    expect(store.state.ui.duel?.classes).toEqual(["knight", "mage"]);
  });
});
