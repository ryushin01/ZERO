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
 * @param {QualityState} state @param {number} fps
 * @returns {QualityState}
 */
export function nextQuality(state, fps) {
  if (!(fps > 0)) return state;
  if (fps >= SLOW_FPS) return state.slow ? { ...state, slow: 0 } : state;
  const slow = state.slow + 1;
  if (slow < 2 || state.level >= QUALITY_LEVELS.length - 1) return { ...state, slow };
  return { level: state.level + 1, slow: 0 };
}
