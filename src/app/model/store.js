// 앱 전체 상태를 한곳에 모은 "스토어". 리덕스 같은 라이브러리 없이 직접 만든 아주 작은 것입니다.
// 원리: ① 값은 state 객체 하나에 둡니다 ② 값을 바꾸는 길은 set○○ 함수뿐입니다
//       ③ 바뀌면 구독자(화면 그리기 함수)를 불러 다시 그리게 합니다.
import { emptyRecords, migrateRun, normalizeRecords, recordRun } from "#features/run/index.js";
import { STORAGE_KEYS } from "#shared/config/index.js";
import { prefersReducedMotion, storage } from "#shared/lib/index.js";

/**
 * 앱 전체 상태. run은 바뀔 때마다 저장해 새로 고침해도 이어 할 수 있습니다.
 * ui는 화면을 다시 그려도 남아야 하는 화면별 임시 상태입니다. (고른 카드, 도감 거르기 등)
 */
export function createStore() {
  // 운영체제가 동작 줄이기면 움직임 설정의 기본값을 "off"로 둡니다.
  const prefersReduced = prefersReducedMotion();
  const savedRun = storage.read(STORAGE_KEYS.run, null);

  const state = {
    // 이전 버전의 저장도 지금 형식으로 옮겨 이어 할 수 있게 합니다. 읽을 수 없으면 null이 됩니다.
    run: migrateRun(savedRun),
    // 기본값을 먼저 적고 저장된 설정을 펼쳐(...) 덮습니다. 저장된 값이 있으면 그것이 이깁니다.
    settings: { motion: prefersReduced ? "off" : "on", ...storage.read(STORAGE_KEYS.settings, {}) },
    // 저장된 기록이 망가졌거나 옛 형식이어도 지금 형식으로 고쳐 읽습니다.
    records: normalizeRecords(storage.read(STORAGE_KEYS.records, null)),
    // 화면 이름 → 그 화면의 임시 상태. 저장하지 않으므로 새로 고치면 사라집니다.
    /** @type {Record<string, Record<string, any>>} */
    ui: {},
  };
  // 구독자 목록. Set은 같은 함수를 두 번 넣어도 한 번만 들어갑니다.
  /** @type {Set<() => void>} */
  const listeners = new Set();

  // 묶음(batch) 안에서는 알림을 모아 두었다가 끝날 때 한 번만 보냅니다.
  // batching: 지금 겹쳐 있는 묶음의 깊이, pending: 묶음 안에서 알림이 있었는지
  let batching = 0;
  let pending = false;
  // 구독자 모두에게 "바뀌었다"고 알립니다.
  const emit = () => {
    if (batching > 0) {
      pending = true;
      return;
    }
    listeners.forEach((fn) => fn());
  };

  // 다른 탭에서 판·기록·설정·듀얼이 바뀌면 이 탭도 같은 값으로 다시 그립니다.
  // 그러지 않으면 두 탭에서 이어 할 때 늦게 저장한 탭이 다른 탭의 진행을 덮어씁니다.
  // (storage 이벤트는 "다른 탭"이 localStorage를 바꿨을 때만 옵니다. key가 null이면 저장소를 통째로 비운 것입니다)
  if (typeof window !== "undefined") {
    window.addEventListener("storage", (event) => {
      const all = event.key === null;
      // 이 앱의 열쇠가 아니면(같은 주소의 다른 기능이 쓴 값) 무시합니다.
      if (!all && !Object.values(STORAGE_KEYS).includes(event.key)) return;
      if (all || event.key === STORAGE_KEYS.records)
        state.records = normalizeRecords(storage.read(STORAGE_KEYS.records, null));
      if (all || event.key === STORAGE_KEYS.run) state.run = migrateRun(storage.read(STORAGE_KEYS.run, null));
      if (all || event.key === STORAGE_KEYS.settings)
        state.settings = { motion: prefersReduced ? "off" : "on", ...storage.read(STORAGE_KEYS.settings, {}) };

      // 듀얼은 저장해 둔 것을 다시 읽게 합니다. 손을 펼친 차례였더라도 넘기기 화면부터 보여 줍니다.
      if ((all || event.key === STORAGE_KEYS.duel) && state.ui.duel)
        state.ui.duel = { ...state.ui.duel, duel: undefined };
      // 피규어 게임도 같습니다(다른 탭에서 둔 판을 다시 읽음).
      if ((all || event.key === STORAGE_KEYS.skirmish) && state.ui.skirmish)
        state.ui.skirmish = { ...state.ui.skirmish, skirmish: undefined };
      emit();
    });
  }

  return {
    state,
    // 구독하기. 돌려주는 함수를 부르면 구독이 풀립니다.
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /**
     * 여러 변경을 묶어 화면을 한 번만 다시 그립니다. 끝나면 바로(동기로) 그리므로,
     * 묶음 뒤에 이어지는 초점 옮기기는 새 화면을 봅니다.
     * @param {() => void} fn
     */
    batch(fn) {
      batching += 1;
      try {
        fn();
        // finally: fn이 오류를 던져도 반드시 실행됩니다. 깊이를 되돌리지 않으면 그 뒤로 화면이 영영 안 그려집니다.
      } finally {
        batching -= 1;
        // 가장 바깥 묶음이 끝났고 그동안 알림이 있었으면 이제 한 번 보냅니다.
        if (batching === 0 && pending) {
          pending = false;
          emit();
        }
      }
    },
    // 판을 바꿉니다(null이면 판을 지움). 타입의 import("...")는 다른 파일의 타입을 빌려 쓰는 JSDoc 문법입니다.
    /** @param {import("#features/run/index.js").Run | null} run */
    setRun(run) {
      // 덱에 들어온 신과 끝난 판의 결과를 여러 판에 걸친 기록에 반영합니다.
      // 다른 탭이 먼저 저장한 기록을 지우지 않도록, 저장된 최신 기록 위에 반영합니다.
      if (run) {
        const latest = normalizeRecords(storage.read(STORAGE_KEYS.records, state.records));
        const result = recordRun(latest, run);
        // recordRun은 바뀐 것이 없으면 받은 객체를 그대로 돌려줍니다. 객체가 달라졌을 때만 저장합니다.
        if (result.records !== latest) storage.write(STORAGE_KEYS.records, result.records);
        state.records = result.records;
        run = result.run;
      }
      state.run = run;
      if (run) storage.write(STORAGE_KEYS.run, run);
      else storage.remove(STORAGE_KEYS.run);
      emit();
    },
    // 설정의 일부만 바꿉니다. Partial<T>는 "T의 속성 중 일부만 있어도 됨"이라는 타입입니다.
    /** @param {Partial<typeof state.settings>} patch */
    setSettings(patch) {
      state.settings = { ...state.settings, ...patch };
      storage.write(STORAGE_KEYS.settings, state.settings);
      emit();
    },
    // 기록을 통째로 바꿉니다. (기록 파일 불러오기)
    /** @param {import("#features/run/index.js").Records} records */
    setRecords(records) {
      state.records = records;
      storage.write(STORAGE_KEYS.records, records);
      emit();
    },
    // 기록을 모두 지웁니다.
    resetRecords() {
      state.records = emptyRecords();
      storage.remove(STORAGE_KEYS.records);
      storage.remove(STORAGE_KEYS.duel);
      storage.remove(STORAGE_KEYS.skirmish);
      storage.remove(STORAGE_KEYS.skirmishStats);

      // 화면에 남아 있는 듀얼도 지워, 듀얼 화면으로 돌아가면 클래스 고르기부터 시작합니다.
      if (state.ui.duel) state.ui.duel = { ...state.ui.duel, duel: null };
      if (state.ui.skirmish) state.ui.skirmish = { ...state.ui.skirmish, skirmish: null };
      emit();
    },
    /**
     * 떠난 화면의 임시 상태를 지웁니다. 다시 그리지 않습니다.
     * 판의 화면은 전투·사건마다 새 열쇠(run:battle:12 등)를 쓰므로, 지우지 않으면 판을 거듭할수록 쌓입니다.
     * @param {string} key
     */
    dropUi(key) {
      delete state.ui[key];
    },
    // 화면의 임시 상태 일부를 바꿉니다. 기존 값을 펼치고 바뀐 값만 덮은 "새 객체"로 갈아 끼웁니다.
    /** @param {string} key @param {Record<string, any>} patch */
    setUi(key, patch) {
      state.ui[key] = { ...state.ui[key], ...patch };
      emit();
    },
  };
}
