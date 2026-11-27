import "@fontsource/neuton/300.css";
import "@fontsource/neuton/400.css";
import "@fontsource/neuton/700.css";
import "@fontsource/neuton/800.css";
// 한글: 마루 부리(ZeroSerif) 중 화면에 쓰는 글자만 담은 파일(pnpm fonts로 만듦)
import "../styles/fonts/zero-serif.css";
import "../styles/tokens.css";
import "../styles/base.css";
import restFontsCss from "../styles/fonts/zero-serif-rest.css?url";
import { attachRestFonts } from "../styles/rest-fonts.js";

import { loadArkArt, loadKin, loadSummaries } from "#entities/figure/index.js";
import { afterLoadIdle } from "#shared/lib/index.js";
import { mountIntro, shouldShowIntro } from "#widgets/intro/index.js";

import { initMonitoring } from "../monitoring/index.js";
import { createApp } from "../render/app.js";

initMonitoring();

// 처음 화면 주소로 들어오면 입장 인트로를 먼저 보입니다(처음 화면은 그 뒤에 그려 두고, 닫히면 드러남).
const showIntro = shouldShowIntro();

const store = createApp({
  header: /** @type {HTMLElement} */ (document.getElementById("site-header")),
  main: /** @type {HTMLElement} */ (document.getElementById("main")),
});

if (showIntro) mountIntro({ motion: store.state.settings.motion !== "off" });

// 나머지 한글(화면 글자 파일에 없는 글자)은 첫 화면 뒤에 붙임
attachRestFonts(restFontsCss);

// 카드 상세에서만 쓰는 Ark 소장 자료·신 소개·계보는 첫 화면 묶음에서 빼고, 첫 화면 뒤 한가할 때 미리 받아 둠
afterLoadIdle(() => void Promise.all([loadArkArt(), loadSummaries(), loadKin()]).catch(() => undefined), {
  delay: 2000,
});
