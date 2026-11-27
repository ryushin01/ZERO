/**
 * 데모 관리자 입장. 실제 계정이 없는 공개 데모라 이 탭의 세션 저장소에 표시만 남깁니다.
 * 세션 저장소가 막힌 브라우저에서는 메모리에만 두어, 새로 고치면 다시 입장합니다.
 */
const KEY = "zero:backoffice-session";
let memory = false;

export function hasSession() {
  if (memory) return true;
  try {
    return window.sessionStorage.getItem(KEY) === "demo-admin";
  } catch {
    return false;
  }
}

/** @param {boolean} on */
export function setSession(on) {
  memory = on;
  try {
    if (on) window.sessionStorage.setItem(KEY, "demo-admin");
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // 메모리 표시만으로 이어 갑니다.
  }
}
