// CI와 같은 검사를 한 명령으로 돌립니다. CI(.github/workflows/ci.yml)도 이 스크립트를 단계별로 부릅니다.
//
//   pnpm check                     전부(정적 검사 → 빌드·크기 → E2E → Lighthouse 데스크톱·휴대폰)
//   pnpm check static build        고른 단계만
//   pnpm check e2e --shard=1/2     뒤의 --옵션은 그 단계 명령(Playwright 등)에 넘깁니다
//
// 단계: static(형식·린트·FSD·타입·단위 테스트와 커버리지 기준) · build(앱·백오피스·Storybook 빌드, 크기 예산)
//       e2e(Playwright: 화면·axe·오프라인·성능·시각 회귀) · lighthouse(데스크톱·휴대폰), lighthouse:desktop, lighthouse:mobile
// Lighthouse는 CI 밖에서는 결과를 내 컴퓨터(.lighthouseci/reports, 저장소에 넣지 않는 폴더)에만 남깁니다.
// (outputDir을 주지 않으면 보고서가 저장소 맨 위에 쌓여 실수로 커밋되기 쉽습니다)
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

import { coverageSummary } from "./coverage-summary.mjs";

const CI = Boolean(process.env.CI);
const LOCAL_LH = CI ? [] : ["--upload.target=filesystem", "--upload.outputDir=.lighthouseci/reports"];

/** @type {Record<string, string[][]>} */
const STAGES = {
  static: [["format:check"], ["lint"], ["lint:css"], ["lint:fsd"], ["typecheck"], ["test:coverage"]],
  build: [["build"], ["size"]],
  e2e: [["test:e2e"]],
  "lighthouse:desktop": [["lhci", ...LOCAL_LH]],
  "lighthouse:mobile": [["lhci:mobile", ...LOCAL_LH]],
};
STAGES.lighthouse = [...STAGES["lighthouse:desktop"], ...STAGES["lighthouse:mobile"]];
const ALL = ["static", "build", "e2e", "lighthouse"];

const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith("-"));
const extra = args.filter((arg) => arg.startsWith("-"));
const chosen = names.length ? names : ALL;
const unknown = chosen.filter((name) => !STAGES[name]);
if (unknown.length) {
  console.error(`모르는 단계: ${unknown.join(", ")} (쓸 수 있는 단계: ${Object.keys(STAGES).join(", ")})`);
  process.exit(2);
}

/** @type {[string, number][]} */
const timings = [];
for (const stage of chosen) {
  for (const [script, ...rest] of STAGES[stage]) {
    // 넘겨받은 --옵션은 그 단계의 마지막 명령(Playwright·Lighthouse)에만 붙입니다.
    const passthrough = stage === "e2e" || stage.startsWith("lighthouse") ? extra : [];
    // pnpm run은 스크립트 이름 뒤의 인수를 그대로 넘깁니다. ("--"를 넣으면 Playwright가 파일 이름으로 읽어 조각 나누기가 안 됨)
    const command = ["run", script, ...rest, ...passthrough];
    console.log(`\n▶ pnpm ${command.join(" ")}`);
    const started = Date.now();
    const result = spawnSync("pnpm", command, { stdio: "inherit", env: process.env });
    timings.push([`${stage}: ${script}`, Date.now() - started]);
    if (script === "test:coverage") writeSummary(coverageSummary());
    if (result.status !== 0) {
      report();
      console.error(`\n✖ ${script} 실패`);
      process.exit(result.status ?? 1);
    }
  }
}
report();
console.log("\n✔ 모든 검사를 통과했습니다.");

function report() {
  const lines = timings.map(([name, ms]) => `| ${name} | ${(ms / 1000).toFixed(1)}초 |`);
  console.log(`\n${timings.map(([name, ms]) => `${name.padEnd(36)} ${(ms / 1000).toFixed(1)}초`).join("\n")}`);
  writeSummary(["### 검사 시간", "", "| 단계 | 시간 |", "| --- | --- |", ...lines, ""].join("\n"));
}

/** @param {string} markdown */
function writeSummary(markdown) {
  if (process.env.GITHUB_STEP_SUMMARY && markdown) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
}
