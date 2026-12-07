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
//
// spawnSync: 다른 프로그램(pnpm)을 실행하고 끝날 때까지 기다립니다. appendFileSync: 파일 끝에 글을 덧붙입니다.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

import { coverageSummary } from "./coverage-summary.mjs";

// GitHub Actions는 환경 변수 CI=true를 넣어 줍니다. Boolean()으로 참·거짓으로 바꿉니다.
const CI = Boolean(process.env.CI);
// 로컬에서만 Lighthouse 결과를 폴더에 남기는 옵션(CI에서는 설정 파일대로 임시 공개 저장소에 올림)
const LOCAL_LH = CI ? [] : ["--upload.target=filesystem", "--upload.outputDir=.lighthouseci/reports"];

/** @type {Record<string, string[][]>} */
// 단계 이름 → 차례로 돌릴 pnpm 스크립트 목록. 안쪽 배열은 [스크립트 이름, ...추가 인수]입니다.
const STAGES = {
  static: [["format:check"], ["lint"], ["lint:css"], ["lint:fsd"], ["typecheck"], ["test:coverage"]],
  build: [["build"], ["size"]],
  e2e: [["test:e2e"]],
  "lighthouse:desktop": [["lhci", ...LOCAL_LH]],
  "lighthouse:mobile": [["lhci:mobile", ...LOCAL_LH]],
};
// lighthouse 단계는 데스크톱과 휴대폰을 이어 돌립니다.
STAGES.lighthouse = [...STAGES["lighthouse:desktop"], ...STAGES["lighthouse:mobile"]];
// 단계를 고르지 않았을 때 돌리는 순서
const ALL = ["static", "build", "e2e", "lighthouse"];

// process.argv: [node 경로, 이 파일 경로, ...넘겨받은 인수]. 앞의 둘을 떼어 냅니다.
const args = process.argv.slice(2);
// -로 시작하지 않는 것은 단계 이름, -로 시작하는 것은 그 단계 명령에 넘길 옵션입니다.
const names = args.filter((arg) => !arg.startsWith("-"));
const extra = args.filter((arg) => arg.startsWith("-"));
const chosen = names.length ? names : ALL;
// 오타 같은 모르는 단계가 있으면 쓸 수 있는 단계를 알려 주고 멈춥니다(종료 코드 2: 잘못 쓴 명령).
const unknown = chosen.filter((name) => !STAGES[name]);
if (unknown.length) {
  console.error(`모르는 단계: ${unknown.join(", ")} (쓸 수 있는 단계: ${Object.keys(STAGES).join(", ")})`);
  process.exit(2);
}

/** @type {[string, number][]} */
// 단계마다 걸린 시간을 모아 끝에 표로 보여 줍니다.
const timings = [];
for (const stage of chosen) {
  // 구조 분해: 첫 칸은 스크립트 이름, 나머지는 인수 목록으로 받습니다.
  for (const [script, ...rest] of STAGES[stage]) {
    // 넘겨받은 --옵션은 E2E·Lighthouse 단계의 명령(Playwright·Lighthouse)에만 붙입니다.
    const passthrough = stage === "e2e" || stage.startsWith("lighthouse") ? extra : [];

    // pnpm run은 스크립트 이름 뒤의 인수를 그대로 넘깁니다. ("--"를 넣으면 Playwright가 파일 이름으로 읽어 조각 나누기가 안 됨)
    const command = ["run", script, ...rest, ...passthrough];
    console.log(`\n▶ pnpm ${command.join(" ")}`);
    const started = Date.now();
    // stdio: "inherit" — 실행한 명령의 출력을 이 터미널에 그대로 보여 줍니다.
    const result = spawnSync("pnpm", command, { stdio: "inherit", env: process.env });
    timings.push([`${stage}: ${script}`, Date.now() - started]);
    // 커버리지를 쟀으면 표를 GitHub 실행 요약에 적습니다(실패했더라도 어디가 모자란지 보이게 먼저 적음).
    if (script === "test:coverage") writeSummary(coverageSummary());
    // 종료 코드가 0이 아니면 실패. 지금까지의 시간표를 보여 주고 같은 코드로 끝냅니다(뒤 단계는 돌리지 않음).
    if (result.status !== 0) {
      report();
      console.error(`\n✖ ${script} 실패`);
      process.exit(result.status ?? 1);
    }
  }
}
report();
console.log("\n✔ 모든 검사를 통과했습니다.");

// 걸린 시간을 터미널과 GitHub 실행 요약에 적습니다. 함수 선언은 끌어올려져(hoisting) 위쪽에서도 부를 수 있습니다.
function report() {
  const lines = timings.map(([name, ms]) => `| ${name} | ${(ms / 1000).toFixed(1)}초 |`);
  // padEnd(36): 이름을 36칸으로 맞춰 오른쪽 숫자가 줄지어 보이게 합니다.
  console.log(`\n${timings.map(([name, ms]) => `${name.padEnd(36)} ${(ms / 1000).toFixed(1)}초`).join("\n")}`);
  writeSummary(["### 검사 시간", "", "| 단계 | 시간 |", "| --- | --- |", ...lines, ""].join("\n"));
}

/** @param {string} markdown */
// GitHub Actions에서만: GITHUB_STEP_SUMMARY가 가리키는 파일에 Markdown을 덧붙이면 실행 요약 화면에 나옵니다.
function writeSummary(markdown) {
  if (process.env.GITHUB_STEP_SUMMARY && markdown) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
}
