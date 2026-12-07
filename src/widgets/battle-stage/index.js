/**
 * battle-stage(전장 3D 배경) 위젯의 공개 API. Babylon.js를 쓰는 무거운 부분(ui/scene.js)은 여기서 내보내지 않고
 * stage.js·board.js가 필요할 때 받습니다. board.js는 피규어 게임의 3D 판(육각 칸과 색 막대)입니다.
 * @typedef {import("./model/events.js").StageEvent} StageEvent
 * @typedef {import("./model/looks.js").StageRealm} StageRealm
 */
export { stageEvent } from "./model/events.js";
export { hideBoard, showBoard } from "./ui/board.js";
export { hideStage, playStage, showStage } from "./ui/stage.js";
