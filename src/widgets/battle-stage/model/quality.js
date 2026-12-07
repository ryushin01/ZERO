/**
 * 프레임이 떨어지면 품질을 낮춥니다. 1초마다 초당 프레임을 재고, 기준 아래가 두 번 이어지면 한 단계 내립니다.
 * 단계마다 하드웨어 배율(그리는 해상도를 나누는 값)과 입자 수 배율이 정해져 있습니다.
 * 다시 올리지는 않습니다. (오르내리기를 되풀이하면 화면이 자꾸 바뀌므로)
 *
 * @typedef {{ level: number, slow: number }} QualityState
 */

/** 단계별 하드웨어 배율과 입자 배율 */
export const QUALITY_LEVELS = [
  { scaling: 1, particles: 1 },
  { scaling: 1.5, particles: 0.6 },
  { scaling: 2, particles: 0.35 },
];

/** 이 아래면 느리다고 봅니다. */
export const SLOW_FPS = 45;

/**
 * 처음 단계. 좁은 화면이나 터치(굵은 포인터) 기기(휴대폰)는 한 단계 낮게 시작합니다.
 * @param {{ width: number, coarse: boolean }} device
 * @returns {QualityState}
 */
export const initialQuality = ({ width, coarse }) => ({ level: coarse || width < 720 ? 1 : 0, slow: 0 });

/**
 * 잰 프레임 수로 다음 품질 상태를 정합니다(순수 함수).
 * @param {QualityState} state @param {number} fps
 * @returns {QualityState}
 */
export function nextQuality(state, fps) {
  // 0이거나 숫자가 아닌 측정값(NaN)은 무시합니다. `!(fps > 0)`은 NaN도 걸러 냅니다.
  if (!(fps > 0)) return state;
  // 충분히 빠르면 "느림" 횟수를 0으로 되돌립니다(바뀔 게 없으면 같은 객체를 그대로 돌려줌).
  if (fps >= SLOW_FPS) return state.slow ? { ...state, slow: 0 } : state;
  const slow = state.slow + 1;
  // 느림이 두 번 이어지지 않았거나 이미 가장 낮은 단계면 횟수만 적어 둡니다.
  if (slow < 2 || state.level >= QUALITY_LEVELS.length - 1) return { ...state, slow };
  return { level: state.level + 1, slow: 0 };
}
