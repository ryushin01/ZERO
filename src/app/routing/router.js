/**
 * 해시 주소로 화면을 고릅니다. 정적 호스팅 어디서나 새로 고침과 뒤로 가기가 됩니다.
 *
 * 해시(#) 뒤의 글자는 서버로 보내지 않습니다. 그래서 서버 설정 없이도 브라우저 안에서만 주소를 나눌 수 있습니다.
 *   #/          처음 화면
 *   #/new       길잡이 신화 고르기
 *   #/new/daily 오늘의 신화
 *   #/run       진행 중인 판
 *   #/codex     도감
 *   #/guide     도움말
 *   #/duel      2인 듀얼
 *   #/skirmish  피규어 게임(비밀번호 가림막 뒤)
 */
// 알고 있는 화면 이름. 여기에 없는 주소는 "not-found"(404 화면)가 됩니다.
const ROUTES = ["title", "new", "run", "codex", "guide", "duel", "skirmish"];

/**
 * 해시 주소를 { name: 화면 이름, params: 나머지 조각 }으로 나눕니다.
 *   "#/new/daily" → { name: "new", params: ["daily"] }
 * 매개변수 기본값(hash = window.location.hash) 덕분에 테스트에서는 주소를 직접 넣어 볼 수 있습니다.
 */
export function parseRoute(hash = window.location.hash) {
  // 맨 앞의 "#"나 "#/"를 떼고, "?" 뒤(쿼리)는 버립니다.
  const path = hash.replace(/^#\/?/, "").split("?")[0];
  // "/"로 나눠 빈 조각을 걸러 낸 뒤, 첫 조각은 name으로 나머지는 params 배열로 받습니다(구조 분해 + 나머지).
  const [name = "", ...params] = path.split("/").filter(Boolean);
  // 조각이 없으면 처음 화면
  if (name === "") return { name: "title", params: [] };
  return { name: ROUTES.includes(name) ? name : "not-found", params };
}

// 다른 화면으로 옮깁니다. 주소를 바꾸면 브라우저가 hashchange 이벤트를 내고, 앱이 그것을 듣고 다시 그립니다.
/** @param {string} hash */
export function navigate(hash) {
  // 같은 주소로 "이동"하면 hashchange가 나지 않습니다. 그래도 다시 그리도록 이벤트를 직접 만들어 보냅니다.
  if (window.location.hash === hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else window.location.hash = hash;
}
