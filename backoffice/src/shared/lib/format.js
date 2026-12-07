// 화면에 보일 글자 모양을 만드는 작은 함수들(백분율, 천 단위 쉼표, 날짜).
/** 0~1 비율을 백분율 글로 (0.1234 → 12.3%) @param {number} ratio */
export const percent = (ratio) => `${(ratio * 100).toFixed(1)}%`;

/** 천 단위 쉼표 @param {number} value */
export const count = (value) => value.toLocaleString("ko-KR");

/** 2026-11-27 → 11월 27일 (금) @param {string} key */
export function dayLabel(key) {
  const [year, month, day] = key.split("-").map(Number);
  // 요일: 문자열을 배열처럼 번호로 읽습니다("일월화수목금토"[0] → "일"). 시간대에 흔들리지 않게 UTC로 계산합니다.
  const weekday = "일월화수목금토"[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${month}월 ${day}일 (${weekday})`;
}

/** key 날짜에서 days일 뒤 @param {string} key @param {number} days */
export function addDays(key, days) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}
