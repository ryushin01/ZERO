/**
 * 해시 주소로 화면을 고릅니다. (/backoffice/#/cards/zeus)
 *   #/            입장(데모 관리자로 둘러보기)
 *   #/dashboard   대시보드
 *   #/cards       카드 목록 · #/cards/<id> 카드 편집
 *   #/armaments   무구 목록 · #/armaments/<id> 무구 편집
 *   #/metrics     밸런스 지표
 *   #/daily       오늘의 신화 일정
 *   #/world       전장·괴물·보스
 *   #/duels       2인 듀얼 현황
 *   #/skirmish    피규어 게임 설정
 *   #/assets      그림·모델 교체 현황(읽기 전용)
 *   #/data        내보내기·가져오기·초기화
 */
// 아는 화면 이름. 게임의 라우터와 같은 방식(해시 주소)입니다.
const ROUTES = ["dashboard", "cards", "armaments", "metrics", "daily", "world", "duels", "skirmish", "assets", "data"];

// 해시 주소를 { name, params }로 나눕니다. 예: "#/cards/zeus" → { name: "cards", params: ["zeus"] }
export function parseRoute(hash = window.location.hash) {
  const path = hash.replace(/^#\/?/, "").split("?")[0];
  const [name = "", ...params] = path.split("/").filter(Boolean).map(decodeURIComponent);
  if (name === "") return { name: "entry", params: [] };
  if (name === "cards" && params.length) return { name: "card", params };
  if (name === "armaments" && params.length) return { name: "armament", params };
  return { name: ROUTES.includes(name) ? name : "not-found", params };
}

/** @param {string} hash */
export function navigate(hash) {
  if (window.location.hash === hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else window.location.hash = hash;
}
