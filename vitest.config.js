// Vitest(단위 테스트 실행기) 설정. pnpm test와 pnpm test:coverage가 읽습니다.
import { defineConfig } from "vitest/config";

// 로직 계층: 화면 없이 도는 게임 규칙·밸런스 패치·전장 연출 이벤트. 경로마다 커버리지가 80% 아래로 내려가지 않게 합니다.
// 화면(ui)은 E2E·axe·시각 회귀가 맡습니다. 커버리지 요약(scripts/coverage-summary.mjs)도 이 묶음으로 나눠 적습니다.
// 값은 glob(경로 무늬)입니다. **는 "하위 폴더 모두", *는 "이름 아무거나"를 뜻합니다.
export const LOGIC_LAYERS = {
  "게임 규칙": [
    "src/features/run/**/*.js",
    "src/entities/card/model/**/*.js",
    "src/pages/duel/model/duel.js",
    "src/pages/duel/model/classes.js",
  ],
  "밸런스 패치": ["src/shared/lib/balance/**/*.js", "backoffice/src/features/balance-draft/**/*.js"],
  "전장 연출 이벤트": ["src/widgets/battle-stage/model/**/*.js", "src/pages/*/model/stage-events.js"],
};

// 로직 계층의 기준. lines(줄)·statements(문장)·functions(함수)·branches(갈림길: if의 양쪽 등)가 각각 80% 이상 실행돼야 합니다.
const LOGIC = { lines: 80, statements: 80, functions: 80, branches: 80 };

export default defineConfig({
  test: {
    // 기본 환경은 node(브라우저 없음)라 빠릅니다. 화면(document·localStorage)이 필요한 테스트 파일만
    // 맨 위에 `// @vitest-environment jsdom`을 적어 가짜 브라우저(jsdom)에서 돕니다.
    environment: "node",
    // 테스트 파일을 찾는 곳: 소스 옆에 둔 *.test.js
    include: ["src/**/*.test.js", "backoffice/src/**/*.test.js", "scripts/**/*.test.js"],
    coverage: {
      // 커버리지(테스트가 실행한 코드의 비율)를 재는 방법. v8은 Node.js에 든 측정 기능을 씁니다.
      provider: "v8",
      // 재는 대상(실행 소스)과 빼는 것(테스트·스토리 파일 자체, 레퍼런스에서 그대로 옮긴 블랙홀 장면 엔진)
      // 장면 엔진은 WebGL로만 돌아 단위 시험이 닿지 않아 E2E와 원본 대조(docs/skirmish-intro.md)가 맡습니다.
      include: ["src/**/*.js", "backoffice/src/**/*.js"],
      exclude: ["**/*.test.js", "**/*.stories.js", "src/pages/skirmish/lib/blackhole/{base,scene}.js"],
      // 결과 형식: 터미널 요약, 요약 JSON(실행 요약 표가 읽음), 전체 JSON
      reporter: ["text-summary", "json-summary", "json"],
      // 기준에 못 미치면 pnpm test:coverage가 실패합니다.
      thresholds: {
        // 전체: 기준선(2026-11-27에 잰 값을 내림). 테스트를 빼거나 시험하지 않는 코드를 크게 더하면 실패합니다.
        lines: 52,
        statements: 53,
        functions: 50,
        branches: 52,
        // 로직 계층의 경로마다 80% 기준을 겁니다.
        // flatMap으로 [경로, 기준] 쌍의 목록을 만들고, Object.fromEntries로 { 경로: 기준 } 객체로 바꿔 펼칩니다(...).
        ...Object.fromEntries(Object.values(LOGIC_LAYERS).flatMap((globs) => globs.map((glob) => [glob, LOGIC]))),
      },
    },
  },
});
