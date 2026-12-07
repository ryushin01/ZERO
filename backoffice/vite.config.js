// Vite 설정(운영 백오피스, /backoffice/). 게임과 묶음을 나누어 쓰지 않도록 따로 빌드합니다.
// 한 번에 빌드하면 둘이 함께 쓰는 모듈이 공용 묶음이 되어, 게임 첫 화면이 원래 따로 받던 코드까지 먼저 받게 됩니다.
// 개발 서버는 게임 설정(pnpm dev) 하나로 /backoffice/까지 띄웁니다.
// fileURLToPath: "file:///…" 주소를 운영체제 경로로 바꿉니다. import.meta.url은 이 파일의 주소입니다.
import { fileURLToPath } from "node:url";

import { defineConfig } from "vite";

export default defineConfig({
  // root: 이 빌드의 뿌리 폴더(backoffice/). 여기 있는 index.html이 진입 문서가 됩니다.
  root: fileURLToPath(new URL(".", import.meta.url)),
  // base: 배포했을 때 이 앱이 놓이는 주소. 묶음 파일을 /backoffice/assets/… 로 가리키게 됩니다.
  base: "/backoffice/",

  // 그림·글꼴 등 공용 파일은 게임 빌드가 dist에 넣은 것(/illust 등)을 같은 출처에서 씁니다. 그래서 따로 복사하지 않습니다.
  publicDir: false,
  build: {
    target: "es2022",
    // 결과물을 게임 결과물(dist) 안의 backoffice 폴더에 둡니다. 한 번에 배포하려는 것입니다.
    outDir: fileURLToPath(new URL("../dist/backoffice", import.meta.url)),

    // 빌드 전에 결과 폴더를 비우지 않습니다. 비우면 게임 빌드 결과(dist)까지 지워질 수 있습니다.
    emptyOutDir: false,

    // 크기 예산(.size-limit.js)이 백오피스 진입 묶음을 찾도록 매니페스트를 남깁니다.
    manifest: true,
    // 게임과 같은 규칙: 글꼴은 CSS에 넣지 않고 파일로 둡니다.
    assetsInlineLimit: (filePath) => (/\.woff2?$/.test(filePath) ? false : undefined),
  },
});
