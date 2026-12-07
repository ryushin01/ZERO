// 모든 스토리에 공통으로 적용하는 설정. 앱과 같은 글꼴·색 토큰·기본 스타일을 불러와 실제 화면과 같게 보입니다.
import "@fontsource/alegreya-sc/400.css";
import "@fontsource/alegreya-sc/700.css";
import "@fontsource/alegreya-sc/800.css";
import "../src/app/styles/fonts/zero-serif.css";
import "../src/app/styles/fonts/zero-serif-rest.css";
import "../src/app/styles/tokens.css";
import "../src/app/styles/base.css";

/** @type {import("@storybook/html-vite").Preview} */
// @type 주석: 편집기와 tsc가 이 객체의 모양을 Storybook의 Preview 타입으로 검사하게 합니다.
const preview = {
  parameters: {
    // 접근성 위반이 있으면 그 스토리를 실패로 표시합니다.
    a11y: { test: "error" },
    // 컴포넌트를 화면 가운데에 놓습니다.
    layout: "centered",
  },
  // 도구 막대에 "표면" 고르기를 더합니다. 게임은 어두운 표면(전투)과 밝은 표면(도감 등)을 함께 씁니다.
  globalTypes: {
    surface: {
      description: "표면",
      toolbar: { title: "표면", items: ["dark", "light"], dynamicTitle: true },
    },
  },
  // 처음에는 어두운 표면
  initialGlobals: { surface: "dark" },
  // 데코레이터: 스토리를 그리기 전에 실행하는 함수. 여기서 문서 언어와 표면을 맞춥니다.
  decorators: [
    (story, context) => {
      // 화면 낭독기가 한국어로 읽게 합니다.
      document.documentElement.lang = "ko";
      // 스토리가 정한 표면이 있으면 그것을, 없으면 도구 막대에서 고른 것을 씁니다. CSS가 body[data-surface]를 보고 색을 바꿉니다.
      document.body.dataset.surface = context.parameters.surface ?? context.globals.surface ?? "dark";
      return story();
    },
  ],
};

export default preview;
