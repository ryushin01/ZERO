/**
 * 낮→밤 진행률(0~1). 트리거(Works 구역) 윗변이 화면 아래쪽(START)에 닿을 때 0, 위쪽(END)까지 올라오면 1입니다.
 * 위로 되돌리면 같은 식으로 0까지 돌아갑니다(스크롤 위치만으로 정해지는 값이라 상태가 없습니다).
 * @param {number} top 트리거 윗변의 화면 위치(px)
 * @param {number} viewport 화면 높이(px)
 * @param {boolean} [reduced] 동작 줄이기: 보간 없이 중간 지점에서 바로 바뀝니다.
 */
// 순수 함수로 떼어 두어 DOM 없이 테스트합니다(숫자를 넣으면 0~1이 나옴).
export function nightProgress(top, viewport, reduced = false) {
  const start = viewport * 0.9;
  const end = viewport * 0.4;
  if (reduced) return top <= (start + end) / 2 ? 1 : 0;
  const t = Math.min(1, Math.max(0, (start - top) / (start - end)));
  return t * t * (3 - 2 * t); // smoothstep: 닿는 순간과 끝 무렵이 부드럽게
}
