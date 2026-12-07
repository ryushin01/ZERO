/**
 * 운영체제의 "동작 줄이기" 설정이 켜져 있는지.
 * 멀미·어지럼을 겪는 사람이 켜 두는 설정이라, 켜져 있으면 움직임을 멈추거나 줄입니다.
 * - typeof window !== "undefined": 브라우저가 아닌 곳(테스트·빌드)에서 불러도 오류가 나지 않게 합니다.
 * - matchMedia?.(...): matchMedia가 없는 환경이면 `?.`가 호출을 건너뛰고 undefined를 냅니다.
 * - Boolean(...): undefined도 false로 바꿔 언제나 true/false만 돌려줍니다.
 */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
