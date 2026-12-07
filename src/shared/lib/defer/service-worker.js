import { afterLoadIdle } from "./idle.js";

/**
 * 서비스 워커(/sw.js)를 등록합니다. 서비스 워커는 페이지와 따로 도는 스크립트로, 한 번 방문한 뒤에는
 * 인터넷이 끊겨도 받아 둔 파일로 게임이 열리게 합니다(본문: scripts/sw/worker.js).
 * - 운영 빌드에서만 등록합니다. 개발 서버에는 sw.js가 없고, 받아 둔 옛 파일이 수정한 코드를 가리면 곤란합니다.
 * - 첫 화면을 다 그린 뒤 한가할 때 등록합니다. 등록하면 모든 화면의 코드를 미리 받기 시작하므로 첫 화면과 겹치지 않게 합니다.
 * - 실패해도(지원하지 않는 브라우저, 사생활 보호 모드) 게임은 그대로 돕니다. 그래서 오류는 조용히 넘깁니다.
 * @param {{ enabled?: boolean }} [options] enabled: 등록할지(기본: 운영 빌드일 때만). 테스트에서 켭니다.
 * @returns {() => void} 아직 등록하지 않았으면 취소하는 함수
 */
export function registerServiceWorker({ enabled = import.meta.env.PROD } = {}) {
  // "serviceWorker" in navigator: 이 브라우저가 서비스 워커를 지원하는지 확인(기능 감지)
  if (!enabled || !("serviceWorker" in navigator)) return () => undefined;
  return afterLoadIdle(() => void navigator.serviceWorker.register("/sw.js").catch(() => undefined), { delay: 3000 });
}
