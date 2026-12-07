/**
 * 첫 화면 묶음에서 빼고 필요할 때 받는 모듈(긴 글을 담은 JSON 등).
 * 여러 번 불러도 한 번만 받고, 받지 못했으면 다음에 다시 받을 수 있게 합니다.
 *
 *   const kin = lazyModule(() => import("../data/kin.json"));
 *   await kin.load();   // 처음 한 번만 네트워크로 받음
 *   kin.get();          // 받은 값(아직이면 null). 화면을 그릴 때 기다리지 않고 꺼내 씀
 *
 * @template T
 * @param {() => Promise<{ default: T }>} importer 동적 import
 */
export function lazyModule(importer) {
  // 받은 값
  /** @type {T | null} */
  let value = null;
  // 받는 중인 약속(Promise). 같은 것을 동시에 두 번 받지 않게 기억해 둡니다.
  /** @type {Promise<T> | null} */
  let loading = null;
  return {
    /** @returns {Promise<T>} */
    load() {
      // `??=`: loading이 비어 있을 때만 오른쪽을 실행해 넣습니다. 이미 받는 중이면 그 약속을 그대로 돌려줍니다.
      loading ??= importer()
        // JSON·기본 내보내기는 module.default에 들어 있습니다. 값을 기억하면서 그대로 돌려줍니다.
        .then((module) => (value = module.default))
        .catch((error) => {
          // 실패하면 기억을 지워 다음 load()가 다시 받게 하고, 오류는 부른 쪽에 그대로 전합니다.
          loading = null;
          throw error;
        });
      return loading;
    },

    // 이미 받은 값. 아직 받지 않았으면 null
    get: () => value,
  };
}
