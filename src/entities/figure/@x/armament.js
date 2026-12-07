/**
 * 무구 엔티티가 Ark 유물의 주인(이름·계열·관장 영역)을 읽는 교차 공개 API.
 * FSD에서는 같은 층(엔티티끼리)의 직접 import를 막습니다. 꼭 필요하면 `@x/<읽는 쪽 이름>.js`를 따로 두어
 * "누가 무엇을 읽는지"를 파일 이름으로 드러냅니다.
 * @typedef {import("../model/figures.js").Figure} Figure
 */
export { getFigure } from "../model/figures.js";
