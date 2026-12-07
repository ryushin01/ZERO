// 단위 테스트 커버리지(coverage/coverage-summary.json)를 Markdown 표로 만듭니다.
// 전체와 로직 계층(vitest.config.js의 LOGIC_LAYERS)별 줄·문장·함수·분기 비율을 적습니다. CI는 이 표를 실행 요약에 씁니다.
import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";

import { LOGIC_LAYERS } from "../vitest.config.js";

// 커버리지의 네 가지 잣대. `as const`에 해당하는 @type {const}로 "이 네 글자만"이라는 타입을 줍니다.
const KEYS = /** @type {const} */ (["lines", "statements", "functions", "branches"]);
// 표 머리에 쓸 한글 이름
const LABEL = { lines: "줄", statements: "문장", functions: "함수", branches: "분기" };

/** @param {string} glob @param {string} path */
// 아주 작은 glob(**, *) 맞추기. glob을 정규식으로 바꿔 경로와 견줍니다.
export function matches(glob, path) {
  const pattern = glob
    // ① 정규식에서 뜻이 있는 글자(. + ^ 등)를 글자 그대로 보게 \를 붙입니다. ($&: 찾은 글자 자신)
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    // ② "**/"는 "폴더 0개 이상" ③ "**"는 "아무 글자나" ④ "*"는 "/를 뺀 아무 글자나"
    .replace(/\*\*\//g, "(?:.*/)?")
    .replace(/\*\*/g, ".*")
    .replace(/\*/g, "[^/]*");
  // ^…$: 경로 전체가 맞아야 합니다(일부만 맞는 것은 치지 않음).
  return new RegExp(`^${pattern}$`).test(path);
}

/**
 * @param {Record<string, Record<string, { total: number, covered: number }>>} summary coverage-summary.json
 * @param {string} root 저장소 위치
 */
// 커버리지 요약으로 표를 만듭니다.
// - summary: coverage-summary.json의 내용({ 파일 경로: { lines: { total, covered }, … }, total: … })
// - root: 저장소 위치(파일 경로를 저장소 기준 경로로 바꾸는 데 씀)
export function coverageTable(summary, root = process.cwd()) {
  // "total" 칸은 전체 합계라 빼고, 파일별 값만 씁니다.
  const files = Object.entries(summary).filter(([file]) => file !== "total");
  /** @param {Record<string, { total: number, covered: number }>[]} list */
  // 여러 파일의 값을 더해 잣대마다 백분율로 바꿉니다. 셀 것이 없으면(total 0) 100%로 봅니다.
  // reduce: 목록을 돌며 값을 하나로 모읍니다(여기서는 합계).
  const sum = (list) =>
    Object.fromEntries(
      KEYS.map((key) => {
        const total = list.reduce((n, item) => n + item[key].total, 0);
        const covered = list.reduce((n, item) => n + item[key].covered, 0);
        return [key, total ? (covered / total) * 100 : 100];
      }),
    );
  // 첫 줄은 전체, 그 아래에 로직 계층마다 한 줄
  const rows = [["전체", sum(files.map(([, v]) => v))]];
  for (const [name, globs] of Object.entries(LOGIC_LAYERS)) {
    // 이 계층의 glob 가운데 하나라도 맞는 파일만 고릅니다.
    const picked = files.filter(([file]) => globs.some((glob) => matches(glob, relative(root, file))));
    rows.push([`${name} (기준 80%)`, sum(picked.map(([, v]) => v))]);
  }
  // Markdown 표: 머리 줄, 정렬 줄(---: 은 오른쪽 정렬), 내용 줄. toFixed(1): 소수 첫째 자리까지
  return [
    `| 범위 | ${KEYS.map((key) => LABEL[key]).join(" | ")} |`,
    `| --- | ${KEYS.map(() => "---:").join(" | ")} |`,
    ...rows.map(([name, value]) => `| ${name} | ${KEYS.map((key) => `${value[key].toFixed(1)}%`).join(" | ")} |`),
  ].join("\n");
}

// coverage/coverage-summary.json이 있으면 요약 Markdown을 돌려줍니다. 없으면 빈 글(테스트를 돌리지 않았을 때).
export function coverageSummary(path = "coverage/coverage-summary.json") {
  if (!existsSync(path)) return "";
  return `### 단위 테스트 커버리지\n\n${coverageTable(JSON.parse(readFileSync(path, "utf8")))}\n`;
}

// 이 파일을 직접 실행했을 때만(node scripts/coverage-summary.mjs) 표를 찍습니다. 다른 파일이 가져올 때는 찍지 않습니다.
if (import.meta.url === `file://${process.argv[1]}`) console.log(coverageSummary() || "커버리지 결과가 없습니다.");
