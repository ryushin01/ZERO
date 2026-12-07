// skirmish(피규어 게임) 화면 슬라이스의 공개 API.
// 지금은 규칙 엔진만 있습니다(화면은 다음 단계에서 더함). 그래서 아직 어느 화면에서도 이 슬라이스로 들어올 수 없습니다.
export { ARMY_PANTHEONS, ARMY_POINTS, armyPoints, recommendArmy, validateArmy } from "./model/army.js";
export { BOARDS, getBoard } from "./model/boards.js";
export { createSkirmish, isSkirmishUsable } from "./model/skirmish.js";
