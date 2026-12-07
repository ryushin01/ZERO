// Storybook 설정. Storybook은 컴포넌트(카드 앞면, 버튼 등)를 따로 떼어 보여 주는 도구입니다(pnpm storybook).
// 배포본(dist/storybook)은 앱과 같은 주소에서 열리므로 /illust/·/art/ 그림을 앱의 것으로 씁니다.
// pnpm build가 STORYBOOK_SHARED_PUBLIC=1을 넘깁니다.
const shared = Boolean(process.env.STORYBOOK_SHARED_PUBLIC);

/** @type {import("@storybook/html-vite").StorybookConfig} */
const config = {
  // 스토리 파일을 찾는 곳(컴포넌트 옆의 *.stories.js)
  stories: ["../src/**/*.stories.js"],
  // 접근성 검사(axe)를 스토리마다 돌리는 애드온
  addons: ["@storybook/addon-a11y"],
  // 프레임워크 없는 HTML + Vite 조합
  framework: "@storybook/html-vite",

  // public을 또 복사하면 그림 수십 MB가 두 벌 올라가므로, 배포본에서만 빼고 로컬에서는 그대로 둡니다.
  // staticDirs와 앱의 Vite 설정(publicDir) 양쪽에서 복사하므로 둘 다 끕니다.
  staticDirs: shared ? [] : ["../public"],
  viteFinal: (vite) => (shared ? { ...vite, publicDir: false } : vite),
};

export default config;
