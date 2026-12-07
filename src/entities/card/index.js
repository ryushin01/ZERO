/**
 * card(카드) 엔티티의 공개 API. 자료(model)·그림(lib)·앞면 부품(ui)을 한곳에서 내보냅니다.
 * @typedef {import("./model/build.js").CardDef} CardDef
 */
export { ASPECT_DOMAINS, ASPECTS } from "./model/aspects.js";
export {
  BASE_FIGURE_CARDS,
  BASIC_CARDS,
  FIGURE_CARDS,
  getCard,
  hasCard,
  isReleased,
  patchCard,
} from "./model/build.js";
export { describeCard, describeEffect, KEYWORDS, RARITY_LABEL, TYPE_LABEL } from "./model/describe.js";
export { HIDDEN_ART, HIDDEN_CARDS } from "./model/hidden.js";
export { cardFace } from "./ui/card-face.js";
export { cardArt } from "./lib/illustration.js";
