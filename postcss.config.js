// PostCSS(CSS를 읽어 고쳐 쓰는 도구) 설정. 게임(루트)과 백오피스(backoffice/) 두 Vite 빌드가 함께 씁니다
// (Vite가 위쪽 폴더로 올라가며 이 파일을 찾음).
// postcss-preset-env가 package.json의 browserslist(지원할 브라우저 목록)에 맞춰
// 최신 CSS 문법의 하위 호환 규칙과 벤더 접두사(-webkit- 등, autoprefixer)를 붙입니다.
// 지금 쓰는 color-mix()·논리 속성(margin-inline 등)·clamp()는 그대로 두고, 필요한 곳에만 대체 규칙을 덧붙입니다.
import postcssPresetEnv from "postcss-preset-env";

export default {
  plugins: [postcssPresetEnv()],
};
