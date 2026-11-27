/**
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
