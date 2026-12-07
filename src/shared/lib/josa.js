/**
 * 낱말 뒤에 받침에 맞는 조사를 붙입니다.
 *   withJosa("하르피이아", "이/가") → "하르피이아가"
 *   withJosa("7", "을/를") → "7을"
 * 카드·괴물 이름이 문장에 끼어들 때 "제우스이(가)"처럼 어색해지지 않게 합니다.
 * 한글이 아닌 끝(괄호, 기호)은 건너뛰고, 숫자는 읽는 소리로 판단합니다.
 */
/** @type {Record<string, string>} */
// 숫자를 읽을 때의 받침: 0 영(ㅇ), 1 일(ㄹ), 3 삼(ㅁ), 6 육(ㄱ), 7 칠(ㄹ), 8 팔(ㄹ). 나머지는 받침 없음
const DIGIT_FINAL = { 0: "ㅇ", 1: "ㄹ", 2: "", 3: "ㅁ", 4: "", 5: "", 6: "ㄱ", 7: "ㄹ", 8: "ㄹ", 9: "" };

// 마지막 소리의 받침을 찾습니다. 없으면 "", 알 수 없으면(영문 등) null
/** @param {string} word */
function finalSound(word) {
  // 낱말의 끝에서부터 거꾸로 한 글자씩 봅니다.
  for (let i = word.length - 1; i >= 0; i -= 1) {
    const ch = word[i];
    if (/[0-9]/.test(ch)) return DIGIT_FINAL[ch];
    // 한글 완성형 글자는 유니코드에서 "가"(0xAC00)부터 11,172자가 초성·중성·종성 순으로 줄지어 있습니다.
    // "가"부터 몇 번째 글자인지 구하고,
    const code = ch.charCodeAt(0) - 0xac00;
    if (code >= 0 && code < 11172) {
      // 28(받침 없음 1 + 받침 27가지)로 나눈 나머지가 받침 번호입니다. 0이면 받침 없음, 8이면 ㄹ
      const index = code % 28;
      if (index === 0) return "";
      return index === 8 ? "ㄹ" : "받침";
    }
    // 영문으로 끝나면 어떻게 읽을지 알 수 없습니다.
    if (/[a-zA-Z]/.test(ch)) return null;
  }
  return null;
}

/**
 * @param {string | number} word
 * @param {"이/가" | "을/를" | "은/는" | "과/와" | "으로/로" | "이었/였"} pair 받침이 있을 때/없을 때
 */
/** 낱말에 조사를 붙여 돌려줍니다. */
export function withJosa(word, pair) {
  const text = String(word);
  // "이/가"를 "/"로 나눠 받침이 있을 때 쓸 것과 없을 때 쓸 것으로 나눕니다.
  const [withFinal, withoutFinal] = pair.split("/");
  const sound = finalSound(text);
  // 받침을 알 수 없으면 "Zeus이(가)"처럼 둘 다 적습니다.
  if (sound === null) return `${text}${withFinal}(${withoutFinal})`;

  // '으로'는 ㄹ 받침 뒤에서도 '로'가 됩니다. (칼로, 물로)
  if (pair === "으로/로" && sound === "ㄹ") return `${text}${withoutFinal}`;
  // 받침이 있으면(빈 문자열이 아니면) 앞의 것, 없으면 뒤의 것을 붙입니다.
  return `${text}${sound ? withFinal : withoutFinal}`;
}
