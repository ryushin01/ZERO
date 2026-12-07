import { afterLoadIdle } from "#shared/lib/index.js";

// 페이지를 다 받은 뒤 기다리는 시간(ms). 첫 화면 그리기와 겹치지 않게 합니다.
// 숫자를 이름 붙은 상수로 두면 "1000이 뭐지?" 하고 찾아볼 일이 없습니다.
const DELAY_MS = 1000;
// 브라우저가 계속 바빠도 이 시간이 지나면 붙입니다.
const IDLE_TIMEOUT_MS = 2000;

/**
 * 화면 글자 파일에 없는 한글을 위한 글꼴 조각 CSS를 페이지를 다 받고 한가할 때 붙입니다.
 * 조각 파일은 그 글자를 화면에 쓸 때만 받습니다(CSS의 unicode-range). 취소 함수를 돌려줍니다.
 * @param {string} href
 * @returns {() => void}
 */
export function attachRestFonts(href) {
  // 붙인 <link>. 취소할 때 떼려고 기억합니다.
  /** @type {HTMLLinkElement | undefined} */
  let link;
  const cancel = afterLoadIdle(
    () => {
      const element = document.createElement("link");
      element.rel = "stylesheet";
      element.href = href;

      // print(인쇄용)로 걸어 가장 낮은 우선순위로 받고, 다 받은 뒤 화면에 적용합니다.
      // (화면용 CSS는 다 받을 때까지 그리기를 막지만, 인쇄용은 막지 않는다는 점을 이용한 기법)
      element.media = "print";
      element.onload = () => {
        element.media = "all";
      };
      document.head.append(element);
      link = element;
    },
    { delay: DELAY_MS, timeout: IDLE_TIMEOUT_MS },
  );
  // 취소 함수: 예약을 거두고, 이미 붙였으면 뗍니다.
  return () => {
    cancel();
    link?.remove();
  };
}
