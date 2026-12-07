// 커버리지 요약 표(coverage-summary.mjs) 테스트
import { describe, expect, it } from "vitest";

import { coverageTable, matches } from "./coverage-summary.mjs";

// 네 잣대(줄·문장·함수·분기)가 모두 같은 값인 파일 한 줄을 만듭니다.
const item = (covered, total) =>
  Object.fromEntries(["lines", "statements", "functions", "branches"].map((k) => [k, { covered, total }]));

describe("커버리지 요약 표", () => {
  // **는 폴더 여러 단계, *는 한 단계의 이름. ui 폴더의 같은 파일 이름은 맞지 않아야 합니다.
  it("glob은 **와 *를 경로 단위로 맞춥니다", () => {
    expect(matches("src/features/run/**/*.js", "src/features/run/model/combat.js")).toBe(true);
    expect(matches("src/features/run/**/*.js", "src/features/run/index.js")).toBe(true);
    expect(matches("src/pages/*/model/stage-events.js", "src/pages/duel/model/stage-events.js")).toBe(true);
    expect(matches("src/pages/*/model/stage-events.js", "src/pages/duel/ui/stage-events.js")).toBe(false);
  });

  // 파일 둘(90%와 0%)이면 전체 45%, 게임 규칙 계층은 90%
  it("전체와 로직 계층별 비율을 표로 적습니다", () => {
    const table = coverageTable(
      {
        total: item(0, 0),
        "/r/src/features/run/model/combat.js": item(9, 10),
        "/r/src/pages/title/ui/title-page.js": item(0, 10),
      },
      "/r",
    );
    expect(table).toContain("| 전체 | 45.0% | 45.0% | 45.0% | 45.0% |");
    expect(table).toContain("| 게임 규칙 (기준 80%) | 90.0% |");
  });
});
