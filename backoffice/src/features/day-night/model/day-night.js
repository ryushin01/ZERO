import { prefersReducedMotion } from "#shared/lib/index.js";

import { nightProgress } from "./progress.js";

/** 트리거 표시. 이 속성을 가진 요소(대시보드의 Works 구역)에 닿으면 낮→밤으로 바뀝니다. */
export const TRIGGER = "[data-night-trigger]";

/**
 * 스크롤 위치로 `--night`(0~1)를 정해 `<html>`에 씁니다. 색 보간은 CSS(color-mix)가 하므로
 * 여기서는 숫자 하나만 바꿉니다. 스크롤은 passive + rAF로 한 프레임에 한 번만 읽고, 값이 같으면 쓰지 않습니다.
 * @returns {() => void} 해제 함수
 */
export function startDayNight() {
  const root = document.documentElement;
  const main = document.getElementById("main");
  // 예약한 프레임 번호(0이면 예약 없음)와 마지막으로 쓴 값
  let frame = 0;
  let last = -1;

  // 트리거의 위치를 읽어 --night 값을 정하고, 달라졌을 때만 씁니다.
  function apply() {
    frame = 0;
    const trigger = document.querySelector(TRIGGER);
    const value = trigger
      ? nightProgress(trigger.getBoundingClientRect().top, window.innerHeight, prefersReducedMotion())
      : 0;
    const rounded = Math.round(value * 1000) / 1000;
    if (rounded === last) return;
    last = rounded;
    root.style.setProperty("--night", String(rounded));
    root.dataset.tone = rounded >= 0.5 ? "night" : "day";
  }

  // 스크롤 이벤트는 아주 자주 오므로, 이미 예약돼 있으면 또 예약하지 않습니다(한 프레임에 한 번).
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(apply);
  };

  // AbortController: 리스너를 등록할 때 signal을 함께 넘기면, 나중에 abort() 한 번으로 모두 해제됩니다.
  // (등록한 함수를 하나씩 removeEventListener로 다시 적지 않아도 되고, 빠뜨릴 일이 없습니다)
  const listeners = new AbortController();
  const { signal } = listeners;
  window.addEventListener("scroll", schedule, { passive: true, signal });
  window.addEventListener("resize", schedule, { passive: true, signal });
  window.addEventListener("hashchange", schedule, { signal });
  // 화면이 바뀌면(본문 다시 그리기) 트리거가 생기거나 사라지므로 다시 잽니다.
  const observer = new MutationObserver(schedule);
  if (main) observer.observe(main, { childList: true });
  apply();

  return () => {
    listeners.abort();
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
  };
}
