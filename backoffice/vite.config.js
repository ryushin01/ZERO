import { fileURLToPath } from "node:url";

import { defineConfig } from "vite";

/**
 * 운영 백오피스(/backoffice/) 빌드. 게임과 묶음을 나누어 쓰지 않도록 따로 빌드합니다.
 * (한 번에 빌드하면 둘이 함께 쓰는 모듈이 공용 묶음이 되어, 게임 첫 화면이 원래 따로 받던 코드까지 먼저 받게 됩니다.)
 * 개발 서버는 게임 설정(pnpm dev) 하나로 /backoffice/까지 띄웁니다.
 */
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "/backoffice/",
  // 그림·글꼴 등 공용 파일은 게임 빌드가 dist에 넣은 것(/illust 등)을 같은 출처에서 씁니다.
  publicDir: false,
  build: {
    target: "es2022",
    outDir: fileURLToPath(new URL("../dist/backoffice", import.meta.url)),
    // 게임 빌드 결과(dist)를 지우지 않습니다.
    emptyOutDir: false,
    // 크기 예산(.size-limit.js)이 백오피스 진입 묶음을 찾도록 매니페스트를 남깁니다.
    manifest: true,
    assetsInlineLimit: (filePath) => (/\.woff2?$/.test(filePath) ? false : undefined),
  },
});
