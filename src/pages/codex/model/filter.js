/**
 * 도감 거르기. 이름(한글·영문), 별칭, 관장 영역, 신화 계열 이름에서 찾습니다.
 * 화면(DOM)과 떼어 순수 함수로 두어 단위 테스트로 확인합니다.
 * @typedef {import("#entities/card/index.js").CardDef} CardDef
 */
import { getPantheon } from "#entities/figure/index.js";

/**
 * 조건에 맞는 카드만 남깁니다. 조건을 주지 않은 칸은 "all"(거르지 않음)입니다.
 * @param {CardDef[]} cards
 * @param {{ query?: string, continent?: string, aspect?: string, element?: string, seenOnly?: boolean, seen?: string[], source?: string }} filters
 */
export function filterCards(
  cards,
  { query = "", continent = "all", aspect = "all", element = "all", seenOnly = false, seen = [], source = "all" },
) {
  // 앞뒤 공백을 떼고 소문자로 맞춰, 대소문자와 상관없이 찾습니다.
  const q = query.trim().toLowerCase();
  return cards.filter((card) => {
    // 조건을 하나씩 확인해 맞지 않으면 바로 뺍니다(일찍 돌아가기).
    if (seenOnly && !seen.includes(card.id)) return false;
    if (source !== "all" && card.source !== source) return false;
    if (continent !== "all" && card.continent !== continent) return false;
    if (aspect !== "all" && card.aspect !== aspect && card.secondary !== aspect) return false;
    // 속성(상성)으로 거르기
    if (element !== "all" && card.element !== element) return false;
    // 찾는 말이 없으면 여기까지 통과한 카드는 모두 남깁니다.
    if (!q) return true;
    const pantheon = card.pantheonSlug ? (getPantheon(card.pantheonSlug)?.name ?? "") : "";
    // 이름·영문 이름·별칭·계열 이름·관장 영역 가운데 하나라도 찾는 말을 담고 있으면 남깁니다.
    return [card.name, card.nameEn, card.epithet, pantheon, ...card.domains].some((text) =>
      text.toLowerCase().includes(q),
    );
  });
}
