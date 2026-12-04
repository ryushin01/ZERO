import postcssPresetEnv from "postcss-preset-env";

/**
 * PostCSS: 게임(루트)과 백오피스(backoffice/) 두 Vite 빌드가 함께 씁니다(Vite가 위쪽 폴더에서 이 파일을 찾음).
 * postcss-preset-env가 package.json의 browserslist에 맞춰 최신 CSS 문법의 하위 호환과 벤더 접두사(autoprefixer)를 처리합니다.
 * 지금 쓰는 color-mix()·논리 속성·clamp()는 그대로 두고, 필요한 곳에만 대체 규칙을 덧붙입니다.
 */
export default {
  plugins: [postcssPresetEnv()],
};
