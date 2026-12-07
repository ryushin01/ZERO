/**
 * faction(세력) 엔티티의 공개 API. 타입도 여기서 다시 내보내 다른 층이 안쪽 파일 경로를 몰라도 되게 합니다.
 * @typedef {import("./model/factions.js").Faction} Faction
 * @typedef {import("./model/factions.js").Perks} Perks
 * @typedef {import("./model/factions.js").PerkKind} PerkKind
 */
export { describePerk, factionOf, factionStatus, perksOf, TIERS } from "./model/factions.js";
