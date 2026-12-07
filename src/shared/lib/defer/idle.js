/**
 * 페이지를 다 받은 뒤(load) delay만큼 기다렸다가 브라우저가 한가할 때 fn을 부릅니다.
 * 첫 화면 그리기와 겹치지 않게 나중에 해도 되는 일(나머지 글꼴, 카드 상세 자료 미리 받기)에 씁니다.
 * requestIdleCallback(브라우저가 쉴 때 불러 주는 예약)이 없는 브라우저(Safari 등)는 기다린 뒤 바로 부릅니다.
 * 취소 함수를 돌려줍니다.
 * @param {() => void} fn
 * @param {{ delay?: number, timeout?: number }} [options] delay: load 뒤 기다리는 시간, timeout: 한가하지 않아도 부를 기한
 * @returns {() => void}
 */
// 둘째 매개변수는 "객체 구조 분해 + 기본값"입니다. 옵션을 통째로 생략해도(= {}) 기본값으로 동작합니다.
export function afterLoadIdle(fn, { delay = 1000, timeout = 2000 } = {}) {
  // 예약 번호들. 취소할 때 쓰려고 적어 둡니다.
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {number | undefined} */
  let idle;
  // 취소됐는지. 이미 예약이 실행 직전이어도 fn을 부르지 않게 한 번 더 막습니다.
  let cancelled = false;
  const run = () => {
    if (!cancelled) fn();
  };
  // delay만큼 기다린 뒤, 한가할 때를 기다릴 수 있으면 기다리고 아니면 바로 부릅니다.
  const schedule = () => {
    timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(run, { timeout });
      else run();
    }, delay);
  };
  // 이미 다 받은 뒤에 불렸으면 바로 예약하고, 아니면 load 이벤트를 한 번만({ once: true }) 기다립니다.
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  // 취소 함수: 걸어 둔 예약을 모두 거둡니다.
  return () => {
    cancelled = true;
    clearTimeout(timer);
    window.removeEventListener("load", schedule);
    if (idle !== undefined) window.cancelIdleCallback(idle);
  };
}
