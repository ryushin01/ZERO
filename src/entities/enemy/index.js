// enemy(괴물) 엔티티의 공개 API
/** @typedef {import("./model/enemies.js").EnemyDef} EnemyDef */
export {
  BASE_ENCOUNTERS,
  BASE_ENEMIES,
  ENCOUNTERS,
  ENEMIES,
  getEnemy,
  hasEnemy,
  isBossOf,
  isNemesis,
} from "./model/enemies.js";
export { describeAction, intentKind } from "./model/intent.js";
export { enemyArt } from "./lib/illustration.js";
