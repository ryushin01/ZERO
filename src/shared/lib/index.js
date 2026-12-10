// shared/lib의 공개 API. 다른 층은 파일을 직접 가져오지 않고 이 파일에서만 가져옵니다(FSD 규칙).
// 무엇이 밖에서 쓰이는지 한눈에 보이고, 안쪽 파일을 옮겨도 가져오는 쪽을 고칠 필요가 없습니다.
// (밸런스 패치 balance/는 일부러 여기서 내보내지 않습니다. 첫 화면 묶음이 커지지 않게 쓰는 곳이 바로 가져옵니다)
export { announce } from "./announce.js";
export { describeCombatEffect } from "./rules/combat-effect.js";
export { BEATS, elementOf, elementRate, ELEMENTS, elementText, isElement, rateNote } from "./rules/element.js";
export { h, srOnly, svg } from "./dom.js";
export { fillWhenLoaded } from "./defer/fill.js";
export { afterLoadIdle } from "./defer/idle.js";
export { registerServiceWorker } from "./defer/service-worker.js";
export { lazyModule } from "./defer/lazy.js";
export { prefersReducedMotion } from "./motion.js";
export { morphChildren } from "./morph.js";
export { createRng, randomSeed, rollWith } from "./rng.js";
export { renameLegacyIds } from "./legacy-id.js";
export { storage } from "./storage.js";
export { withJosa } from "./josa.js";
