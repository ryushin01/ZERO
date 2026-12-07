/**
 * 화면 낭독기에 알릴 말을 공용 라이브 영역(`role="status"`)으로 보냅니다.
 *
 * 라이브 영역: 내용이 바뀌면 화면 낭독기가 알아서 읽어 주는 요소입니다. 눈으로 보면 바로 아는 변화
 * ("피해 6", "턴이 끝났습니다")를 화면을 보지 않는 사용자에게도 전합니다.
 *
 * 영역은 index.html에 처음부터 두고 내용만 바꿉니다. 알릴 때 새로 만들면 일부 화면 낭독기가 첫 알림을 읽지 않습니다.
 * `role="status"`가 이미 polite(하던 말을 끝내고 읽음) 라이브 영역이므로 aria-live를 또 적지 않습니다.
 */

// 찾아 둔 라이브 영역(한 번 찾으면 다시 쓰려고 모듈 변수로 둠)
let region = /** @type {HTMLElement | null} */ (null);
// 예약해 둔 알림의 번호. 새 알림이 오면 앞의 예약을 취소하는 데 씁니다.
let timer = 0;

// 라이브 영역을 찾아 돌려줍니다. 없으면 만듭니다.
function ensureRegion() {
  // 이미 찾았고 아직 문서에 붙어 있으면 그대로 씁니다. (`?.`는 region이 null이면 건너뜀)
  if (region?.isConnected) return region;
  region = document.querySelector("[data-announcer]");
  if (region) return region;

  // index.html 밖(Storybook·테스트)에서는 처음 알릴 때 만듭니다.
  region = document.createElement("div");
  region.className = "sr-only";
  region.setAttribute("role", "status");
  // dataset.announcer = ""는 data-announcer 속성을 값 없이 붙입니다(위의 querySelector가 찾는 표시).
  region.dataset.announcer = "";
  document.body.append(region);
  return region;
}

// 알리기. 문장 여러 개를 배열로 주면 빈 것을 빼고 이어 읽습니다.
/** @param {string | string[]} message */
export function announce(message) {
  const text = Array.isArray(message) ? message.filter(Boolean).join(" ") : message;
  // 읽을 말이 없으면 아무것도 하지 않습니다.
  if (!text) return;
  const target = ensureRegion();

  // 같은 문장이 이어져도 다시 읽도록 비웠다가 채웁니다. (내용이 "바뀌어야" 낭독기가 읽기 때문)
  target.textContent = "";
  // 60ms 안에 알림이 또 오면 앞의 것은 버리고 마지막 것만 읽습니다.
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    target.textContent = text;
  }, 60);
}
