import { defineConfig } from "vitest/config";

/**
 * 로직 계층: 화면 없이 도는 게임 규칙·밸런스 패치·전장 연출 이벤트. 경로마다 80% 아래로 내려가지 않게 합니다.
 * 화면(ui)은 E2E·axe·시각 회귀가 맡습니다. 커버리지 요약(scripts/coverage-summary.mjs)도 이 묶음으로 나눠 적습니다.
 */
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

const LOGIC = { lines: 80, statements: 80, functions: 80, branches: 80 };

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.js", "backoffice/src/**/*.test.js", "scripts/**/*.test.js"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.js", "backoffice/src/**/*.js"],
      exclude: ["**/*.test.js", "**/*.stories.js"],
      reporter: ["text-summary", "json-summary", "json"],
      thresholds: {
        // 전체: 기준선(2026-11-27에 잰 값을 내림). 테스트를 빼거나 시험하지 않는 코드를 크게 더하면 실패합니다.
        lines: 52,
        statements: 53,
        functions: 50,
        branches: 52,
        ...Object.fromEntries(Object.values(LOGIC_LAYERS).flatMap((globs) => globs.map((glob) => [glob, LOGIC]))),
      },
    },
  },
});
