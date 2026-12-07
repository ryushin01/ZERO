/**
 * 게임 화면(pages/duel) 안쪽의 순수 모델을 백오피스가 읽는 단 한 곳.
 * 게임의 듀얼 화면 묶음(화면·CSS·전장 3D)을 끌어오지 않으려고 화면의 공개 API 대신 모델 파일을 직접 가져옵니다.
 */
// (FSD에서 다른 화면의 안쪽 파일을 직접 가져오는 것은 예외입니다. 그 예외를 이 파일 한 곳에 모아 둡니다)
export { CLASS_GROUPS, CLASSES, DUEL_HP, getClass, hasClass } from "#pages/duel/model/classes.js";
export { isDuelUsable } from "#pages/duel/model/duel.js";
