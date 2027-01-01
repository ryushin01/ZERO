import { STORAGE_KEYS } from "#shared/config/index.js";
import { storage } from "#shared/lib/index.js";

/** 다음부터 블랙홀 인트로를 건너뛰기로 했는지 */
export const isBlackholeSkipped = () => storage.read(STORAGE_KEYS.skirmishIntro, null) === "skip";

/** 다음부터 건너뛰기를 저장하거나 지웁니다. @param {boolean} skip */
export function rememberBlackholeSkip(skip) {
  if (skip) storage.write(STORAGE_KEYS.skirmishIntro, "skip");
  else storage.remove(STORAGE_KEYS.skirmishIntro);
}
