import { STORAGE_KEYS } from "#shared/config/index.js";
import { storage } from "#shared/lib/index.js";

/** 다음 방문부터 인트로를 건너뛰기로 했는지 */
export const isIntroSkipped = () => storage.read(STORAGE_KEYS.intro, null) === "skip";

// 다음 방문부터 인트로 건너뛰기를 저장하거나 지웁니다.
/** @param {boolean} skip */
export function rememberIntroSkip(skip) {
  if (skip) storage.write(STORAGE_KEYS.intro, "skip");
  else storage.remove(STORAGE_KEYS.intro);
}

/**
 * 인트로를 보일지: 처음 화면 주소(#/ 또는 주소 없음)로 들어왔고, 건너뛰기로 하지 않았을 때만 보입니다.
 * 도감 같은 다른 주소로 바로 들어오거나 새로 고치면(이어 하기) 인트로 없이 그 화면을 엽니다.
 * @param {string} [hash]
 */
export const shouldShowIntro = (hash = window.location.hash) => (hash === "" || hash === "#/") && !isIntroSkipped();
