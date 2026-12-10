/**
 * 바뀐 id를 옛 저장값에서 새 이름으로 옮깁니다.
 * 히든 카드 id가 yushin에서 ryushin으로 바뀌어, 그 전에 저장한 판·기록·피규어 판·듀얼·밸런스 패치에 옛 id가 남아 있을 수 있습니다.
 */

/**
 * 저장값 안의 옛 id를 모두 새 id로 바꾼 사본을 돌려줍니다. 옛 id가 없으면 받은 값을 그대로 돌려줍니다.
 * @template T @param {T} saved @returns {T}
 */
export function renameLegacyIds(saved) {
  const text = JSON.stringify(saved);
  // 값(배열 항목)과 열쇠(통계·패치의 칸 이름) 모두 따옴표째 바꿔, 다른 낱말 속의 "yushin"은 건드리지 않습니다.
  if (text === undefined || !text.includes('"yushin"')) return saved;
  return JSON.parse(text.replaceAll('"yushin"', '"ryushin"'));
}
