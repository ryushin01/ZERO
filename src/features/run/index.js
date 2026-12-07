/**
 * features/run의 공개 API. "한 판"을 이루는 규칙(전투, 판 흐름, 사건, 오늘의 신화, 기록, 난이도)을 내보냅니다.
 * 여기 함수들은 화면(DOM)을 전혀 모르는 순수 함수라, 브라우저 없이도 테스트할 수 있습니다.
 * @typedef {import("./model/run.js").Run} Run
 * @typedef {import("./model/combat.js").CombatState} CombatState
 * @typedef {import("./model/combat.js").CardInstance} CardInstance
 * @typedef {import("./model/records.js").Records} Records
 */
export {
  canPlay,
  chainOf,
  endTurn,
  HAND_SIZE,
  livingEnemies,
  onTerrain,
  playCard,
  previewCard,
} from "./model/combat.js";
export { EVENTS, getEvent } from "./model/events.js";
export {
  bossFor,
  cancelPick,
  chooseEvent,
  canWearGear,
  closeGear,
  createRun,
  currentField,
  fieldsFor,
  enterNode,
  equipArm,
  equippedArms,
  equipPartner,
  GUIDE_PANTHEONS,
  guideCards,
  guideName,
  guideOptions,
  isPartnerCard,
  isRun,
  migrateRun,
  openGear,
  leaveReward,
  pickableCards,
  requestPick,
  resolvePick,
  rest,
  restAmount,
  skipToMap,
  sortDeck,
  START_HP,
  takeArmament,
  takeCard,
  takeRelic,
  updateCombat,
} from "./model/run.js";
export { baseDailySeed, dailyKey, dailyLabel, dailySeed, shareText } from "./model/daily.js";
export {
  emptyRecords,
  HISTORY_LIMIT,
  normalizeRecords,
  readRecordsFile,
  recordRun,
  recordsFile,
} from "./model/records.js";
export { clampOblivion, OBLIVION_MAX, OBLIVION_RULES, oblivionRules } from "./model/oblivion.js";
export { canUseArmament, previewArmament, useArmament } from "./model/combat.js";
// 효과 수치 계산(힘·약화·주인 보너스). 2인 듀얼이 한 판과 같은 식을 쓰도록 내보냅니다.
export { armEffects, scaleEffects } from "./model/scale.js";
