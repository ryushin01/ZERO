// catalog(카드·무구·괴물·전장 목록: 원래 값과 패치를 덮은 값을 나란히) 엔티티의 공개 API
/**
 * @typedef {import("./model/catalog.js").CardRow} CardRow
 * @typedef {import("./model/catalog.js").ArmamentRow} ArmamentRow
 */
export {
  ARMAMENT_TOTAL,
  armamentRow,
  armamentRows,
  bossChoices,
  bossPool,
  CARD_PANTHEONS,
  CARD_TOTAL,
  cardRow,
  cardRows,
  enemyName,
  enemyRows,
  fieldName,
  fieldPicker,
  fieldRows,
  isBossOfAct,
  KNOWN_IDS,
  pantheonName,
  REALMS,
} from "./model/catalog.js";
