// Vite 설정(게임). Vite는 개발 서버와 번들링(여러 파일을 배포용 묶음으로 합치기)만 맡습니다.
// 프레임워크 플러그인이 없어 설정이 짧습니다. 백오피스는 backoffice/vite.config.js로 따로 빌드합니다.
// defineConfig: 설정 객체를 그대로 돌려주는 도우미. 편집기가 옵션 이름을 자동 완성해 주려고 씁니다.
import { defineConfig } from "vite";

// export default: 이 파일의 대표 값. Vite가 이 값을 읽습니다.
export default defineConfig({
  build: {
    // 빌드 결과가 쓸 수 있는 문법의 상한. es2022면 최신 브라우저 문법(?? 연산자, 최상위 await 등)을 낮추지 않고 그대로 둡니다.
    target: "es2022",

    // 매니페스트(dist/.vite/manifest.json): "원본 파일 → 해시가 붙은 결과 파일" 대응표.
    // 첫 화면에서 받는 묶음을 크기 예산(.size-limit.js)이 찾도록 남깁니다.
    manifest: true,

    // 작은 파일을 CSS·JS 안에 base64 글자로 넣을지 정하는 옵션. 함수로 주면 파일마다 정할 수 있습니다.
    // 한글 글꼴 조각(대부분 4KB 미만)은 넣지 않고 파일로 둡니다(false). 넣으면 쓰지 않는 글자까지 CSS에 실려 첫 화면이 무거워집니다.
    // undefined를 돌려주면 Vite의 기본 규칙(4KB 미만이면 넣음)을 따릅니다.
    assetsInlineLimit: (filePath) => (/\.woff2?$/.test(filePath) ? false : undefined),
  },
  // pnpm preview(빌드 결과물을 그대로 띄워 보는 서버)의 포트
  preview: { port: 4173 },
});
