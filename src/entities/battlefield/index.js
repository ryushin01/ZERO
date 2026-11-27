/**
 * @typedef {import("./model/battlefields.js").Battlefield} Battlefield
 * @typedef {import("./model/battlefields.js").Realm} Realm
 */
export { battlefieldArt } from "./lib/illustration.js";
export {
  BASE_BATTLEFIELDS,
  BATTLEFIELDS,
  battlefieldsOf,
  describeField,
  getBattlefield,
  hasBattlefield,
  isFieldEnabled,
  REALMS,
  realmOfAct,
  TERRAIN_RATE,
} from "./model/battlefields.js";
export { battlefieldCard } from "./ui/battlefield-card.js";
