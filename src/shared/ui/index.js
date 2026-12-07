// shared/ui의 공개 API. 여러 화면이 함께 쓰는 UI 도우미(대화상자, 초점 옮기기)를 내보냅니다.
export { closeDialogs, openDialog } from "./dialog.js";
export { fillWhenLoaded } from "./deferred.js";
export { focusHeading } from "./focus.js";
