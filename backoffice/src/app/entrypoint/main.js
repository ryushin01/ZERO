// 운영 백오피스의 시작점. backoffice/index.html이 이 파일을 불러옵니다.
// 게임과 따로 빌드하는 별도 앱이라(backoffice/vite.config.js) 게임의 진입점·CSS를 가져오지 않습니다.
// CSS는 글꼴 → 토큰(변수) → 기본 → 액자 틀 → 화면 블록 순으로 쌓습니다(뒤의 것이 앞의 것을 씀).
import "../styles/fonts.css";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/frame.css";
import "../styles/blocks.css";

import { startDayNight } from "#bo/features/day-night/index.js";
import { registerServiceWorker } from "#shared/lib/index.js";
import { startApp } from "../render/app.js";

// 앱을 띄우고(본문 그리기·이벤트 듣기), 스크롤에 따른 낮·밤 전환을 켭니다.
startApp();
startDayNight();

// 게임과 같은 서비스 워커(/sw.js)를 등록합니다. 백오피스로 먼저 들어와도 다음부터는 인터넷 없이 열립니다.
registerServiceWorker();
