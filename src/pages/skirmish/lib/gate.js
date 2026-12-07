// 피규어 게임의 가림막: 시험 중인 놀이라 비밀번호를 아는 사람만 들어오게 합니다.
// 서버가 없는 정적 사이트라 진짜 잠금은 아닙니다. 코드에는 비밀번호의 해시만 두지만, 화면 코드는 누구나 받을 수 있으므로
// 마음먹으면 돌아 들어올 수 있습니다. "구경을 막는 문" 정도로만 씁니다.
import { STORAGE_KEYS } from "#shared/config/index.js";
import { storage } from "#shared/lib/index.js";

/** 비밀번호의 SHA-256 해시(앞에 "zero-skirmish:"를 붙여 계산). 비밀번호 자체는 저장소 어디에도 적지 않습니다. */
export const PASS_HASH = "4357d0ba90cb04319f1ae2108c3ec9fb8a2122a5a4a7121145426415a6c66a33";

/**
 * 글자를 해시(16진수 64자)로 바꿉니다. crypto.subtle은 브라우저에 들어 있는 암호 도구로, 결과를 Promise로 돌려줍니다.
 * @param {string} text @returns {Promise<string>}
 */
export async function hashPass(text) {
  // TextEncoder로 글자를 바이트로 바꾼 뒤 해시를 계산합니다.
  const bytes = new TextEncoder().encode(`zero-skirmish:${text.trim()}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  // 바이트 하나를 16진수 두 자리로 적어 이어 붙입니다.
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** 이 브라우저에서 이미 문을 열었는지(맞힌 해시를 브라우저 저장소에 남겨 둠) */
export const isUnlocked = () => String(storage.read(STORAGE_KEYS.skirmishPass, "")) === PASS_HASH;

/**
 * 비밀번호가 맞으면 문을 열고 true를 돌려줍니다.
 * @param {string} text @returns {Promise<boolean>}
 */
export async function unlock(text) {
  const hash = await hashPass(text);
  if (hash !== PASS_HASH) return false;
  storage.write(STORAGE_KEYS.skirmishPass, hash);
  return true;
}
