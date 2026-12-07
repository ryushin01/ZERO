// armament(무구) 엔티티의 공개 API. 무구 = 전투에서 에너지를 써서 휘두르는 신화 속 무기와 도구입니다.
/** @typedef {import("./model/armaments.js").ArmamentDef} ArmamentDef */
export { armamentArt } from "./lib/illustration.js";
export {
  ARMAMENT_SLOTS,
  ARMAMENTS,
  BASE_ARMAMENTS,
  getArmament,
  hasArmament,
  HIDDEN_ARMAMENTS,
  isArmamentReleased,
  isOncePerBattle,
  patchArmament,
} from "./model/armaments.js";
export { bonusText, describeArmament, describeArmEffect, describeArmEffectShort } from "./model/describe.js";
export { armamentLore, loadArmamentLore } from "./model/lore.js";
export { armamentCard } from "./ui/armament-card.js";
