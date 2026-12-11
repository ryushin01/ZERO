/**
 * localStorage를 감싼 저장소. 사생활 보호 모드처럼 저장소가 막혀도 게임은 그대로 돌아갑니다.
 *
 * localStorage는 문자열만 담을 수 있어 JSON으로 바꿔 넣고 꺼냅니다.
 * 브라우저 설정에 따라 localStorage를 건드리는 것만으로 오류가 날 수 있어 모든 접근을 try/catch로 감쌉니다.
 */
export const storage = {
  // 읽기. 값이 없거나 읽다가 실패하면 fallback(기본값)을 돌려줍니다.
  /** @template T @param {string} key @param {T} fallback @returns {T} */
  read(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      // getItem은 없는 열쇠에 null을 줍니다. 있으면 JSON 문자열을 원래 값으로 되돌립니다.
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      // 저장소가 막혔거나 저장된 글자가 JSON이 아니면 기본값으로 이어 갑니다.
      // (catch 뒤의 (error)는 쓰지 않을 때 생략할 수 있습니다)
      return fallback;
    }
  },
  // 쓰기
  /** @param {string} key @param {unknown} value */
  write(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 저장하지 못해도(용량 초과·막힘) 진행은 이어 갑니다.
    }
  },
  // 지우기
  /** @param {string} key */
  remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // 지우지 못해도 할 수 있는 일이 없어 넘어갑니다.
    }
  },
};

// 히든 카드 id가 yushin에서 ryushin으로 바뀌어, 그 전에 저장한 판·기록·피규어 판·듀얼·밸런스 패치에 옛 id가 남아 있을 수 있습니다.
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
