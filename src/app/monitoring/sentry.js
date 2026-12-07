// Sentry(오류 수집 서비스)에서 쓰는 함수만 골라 다시 내보냅니다.
// 쓰는 함수만 다시 내보내야 리플레이·피드백 같은 기능이 번들에 들어가지 않습니다(트리 셰이킹).
export { captureException, captureMessage, init, withScope } from "@sentry/browser";
