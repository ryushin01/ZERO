// 앱의 시작점. index.html의 <script type="module">이 이 파일을 불러옵니다.
// 여기서 하는 일: ① 글꼴·기본 CSS 불러오기 ② 오류 모니터링 켜기 ③ 앱 만들고 첫 화면 그리기
// ④ 입장 인트로 띄우기 ⑤ 급하지 않은 자료는 첫 화면 뒤로 미루기

// 영문·숫자 글꼴(Alegreya SC). CSS를 import하면 Vite가 한 CSS 파일로 묶어 줍니다. 쓰는 굵기만 가져옵니다.
import "@fontsource/alegreya-sc/400.css";
import "@fontsource/alegreya-sc/700.css";
import "@fontsource/alegreya-sc/800.css";

// 한글: 마루 부리(ZeroSerif) 중 화면에 쓰는 글자만 담은 파일(pnpm fonts로 만듦)
import "../styles/fonts/zero-serif.css";
// 디자인 토큰(색·글자 크기·간격 변수) → 기본 스타일 순서로 불러옵니다. 뒤의 것이 앞의 변수를 씁니다.
import "../styles/tokens.css";
import "../styles/base.css";
// `?url`: 파일 내용이 아니라 빌드된 파일의 주소(문자열)만 받습니다. 나중에 <link>로 붙이려는 것입니다.
import restFontsCss from "../styles/fonts/zero-serif-rest.css?url";
import { attachRestFonts } from "../styles/rest-fonts.js";

// `#entities/...`는 package.json의 imports에 적은 경로 별칭입니다. "../../entities"처럼 점을 세지 않아도 됩니다.
import { loadArkArt, loadKin, loadSummaries } from "#entities/figure/index.js";
import { afterLoadIdle, registerServiceWorker } from "#shared/lib/index.js";
import { mountIntro, shouldShowIntro } from "#widgets/intro/index.js";

import { initMonitoring } from "../monitoring/index.js";
import { createApp } from "../render/app.js";

// 가장 먼저 켭니다. 첫 화면을 그리다 난 오류도 잡으려는 것입니다.
initMonitoring();

// 처음 화면 주소로 들어오면 입장 인트로를 먼저 보입니다(처음 화면은 그 뒤에 그려 두고, 닫히면 드러남).
const showIntro = shouldShowIntro();

// 앱을 만들어 index.html의 두 자리(머리말, 본문)에 그립니다.
// `/** @type {HTMLElement} */ (...)`는 JSDoc 타입 단언입니다. getElementById는 "없을 수도 있음(null)"으로
// 알려져 있지만, index.html에 반드시 있는 요소라 HTMLElement라고 알려 줍니다.
const store = createApp({
  header: /** @type {HTMLElement} */ (document.getElementById("site-header")),
  main: /** @type {HTMLElement} */ (document.getElementById("main")),
});

// 움직임 설정이 꺼져 있으면 인트로도 정지 화면으로 보입니다.
if (showIntro) mountIntro({ motion: store.state.settings.motion !== "off" });

// 나머지 한글(화면 글자 파일에 없는 글자)은 첫 화면 뒤에 붙임
attachRestFonts(restFontsCss);

// 카드 상세에서만 쓰는 Ark 소장 자료·신 소개·계보는 첫 화면 묶음에서 빼고, 첫 화면 뒤 한가할 때 미리 받아 둠.
// Promise.all: 셋을 동시에 받습니다. void: "결과를 기다리지 않는다"는 표시.
// catch: 미리 받기에 실패해도(오프라인) 조용히 넘어갑니다. 실제로 열 때 다시 받습니다.
afterLoadIdle(() => void Promise.all([loadArkArt(), loadSummaries(), loadKin()]).catch(() => undefined), {
  delay: 2000,
});

// 한 번 방문한 뒤에는 인터넷이 끊겨도 열리게 서비스 워커를 등록합니다(운영 빌드에서만, 첫 화면 뒤 한가할 때).
registerServiceWorker();
