/**
 * 시드로 재현할 수 있는 난수 (mulberry32).
 *
 * Math.random()은 부를 때마다 다른 값이 나와 "같은 판을 다시 만들기"가 안 됩니다.
 * 이 파일의 난수는 시작 숫자(시드)가 같으면 언제나 같은 순서로 값이 나옵니다. 그래서
 * - 오늘의 신화: 날짜를 시드로 써서 모든 사람이 같은 판을 받고
 * - 새로 고침: 저장해 둔 난수 상태에서 이어 굴리고
 * - 테스트: 시드를 고정해 결과를 예상할 수 있습니다.
 * 상태를 숫자 하나로 들고 다니므로 저장과 테스트가 쉽습니다.
 */

// 난수 한 번 굴리기(순수 함수: 같은 상태를 넣으면 언제나 같은 결과).
// 아래 연산은 mulberry32라는 공개된 알고리즘으로, 숫자의 비트를 뒤섞어 고르게 흩어진 값을 만듭니다.
/** @param {number} state @returns {[number, number]} [0~1 난수, 다음 상태] */
export function next(state) {
  // `| 0`: 32비트 정수로 자릅니다. 자바스크립트 숫자는 실수라서, 정수처럼 넘치면 되돌아오게 하려는 것입니다.
  const s = (state + 0x6d2b79f5) | 0;
  let t = s;
  // Math.imul: 32비트 정수 곱셈. `^`는 비트 XOR, `>>>`는 부호 없는 오른쪽 밀기
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  // `>>> 0`으로 음수를 양의 32비트 정수로 바꾼 뒤 2^32(4294967296)로 나눠 0 이상 1 미만으로 만듭니다.
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

/**
 * 상태를 안에 품은 난수 생성기. `rng.state`로 다음 상태를 꺼내 저장합니다.
 * @param {number} seed
 */
export function createRng(seed) {
  // 함수 안의 변수라 밖에서는 직접 못 바꿉니다(클로저). 아래 메서드들만 이 값을 읽고 바꿉니다.
  let state = seed | 0;
  const rng = {
    // get: rng.state처럼 괄호 없이 읽을 때 실행되는 "읽기 전용 속성"
    get state() {
      return state;
    },

    // 0 이상 1 미만의 실수
    float() {
      const [value, nextState] = next(state);
      state = nextState;
      return value;
    },

    // min 이상 max 이하의 정수
    int(min, max) {
      return min + Math.floor(rng.float() * (max - min + 1));
    },
    // 목록에서 하나 고르기. @template T는 "어떤 타입의 목록이든 그 타입 하나를 돌려준다"는 뜻입니다.
    /** @template T @param {readonly T[]} list @returns {T} */
    pick(list) {
      return list[Math.floor(rng.float() * list.length)];
    },
    // 섞기
    /** @template T @param {readonly T[]} list @returns {T[]} 새 배열 */
    shuffle(list) {
      // 받은 배열은 건드리지 않고 복사본을 섞습니다.
      const copy = [...list];
      // 피셔-예이츠 섞기: 뒤에서부터 한 칸씩, 그 앞쪽(자기 포함)에서 무작위로 고른 칸과 맞바꿉니다.
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng.float() * (i + 1));
        // 구조 분해로 두 칸의 값을 임시 변수 없이 맞바꿉니다.
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
    /** @template T @param {readonly T[]} list @param {number} count @returns {T[]} 겹치지 않게 count개 */
    sample(list, count) {
      // 섞은 뒤 앞에서 count개를 자르면 겹치지 않는 무작위 뽑기가 됩니다.
      return rng.shuffle(list).slice(0, count);
    },
    // 가중치 뽑기. { battle: 6, event: 3 }이면 battle이 event보다 두 배 자주 나옵니다.
    /** @template {string} K @param {Record<K, number>} weights @returns {K} */
    weighted(weights) {
      const entries = /** @type {[K, number][]} */ (Object.entries(weights));
      // reduce로 가중치를 모두 더합니다. [, w]는 쌍의 첫 값(이름)을 건너뛰고 둘째 값만 받는 구조 분해입니다.
      const total = entries.reduce((sum, [, w]) => sum + w, 0);
      // 0 ~ 합계 사이의 한 점을 찍고, 가중치를 차례로 빼다가 0 아래로 내려가는 칸이 당첨입니다.
      let roll = rng.float() * total;
      for (const [key, weight] of entries) {
        roll -= weight;
        if (roll < 0) return key;
      }
      // 실수 계산 오차로 끝까지 안 걸리면 마지막 항목을 돌려줍니다. at(-1)은 "뒤에서 첫 번째"입니다.
      return entries.at(-1)[0];
    },
  };
  return rng;
}

/** 새 판의 시드. 여기만 Math.random을 씁니다(판마다 달라야 하므로). 2 ** 31은 2의 31제곱입니다. */
export function randomSeed() {
  return Math.floor(Math.random() * 2 ** 31);
}

/**
 * 상태 객체 안의 난수 상태(`rng`)로 한 번 굴리고, 다음 상태를 다시 넣어 둡니다.
 * 한 판·전투·듀얼이 모두 이 방식으로 난수를 이어 씁니다.
 *
 *   const card = rollWith(run, (rng) => rng.pick(cards));
 *   // run.rng가 다음 상태로 바뀌어 있어, 저장했다가 불러와도 같은 순서로 이어집니다.
 *
 * @template T
 * @param {{ rng: number }} holder
 * @param {(rng: ReturnType<typeof createRng>) => T} fn
 * @returns {T}
 */
export function rollWith(holder, fn) {
  const rng = createRng(holder.rng);
  const result = fn(rng);
  holder.rng = rng.state;
  return result;
}
