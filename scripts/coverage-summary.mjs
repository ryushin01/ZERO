// 단위 테스트 커버리지(coverage/coverage-summary.json)를 Markdown 표로 만듭니다.
// 전체와 로직 계층(vitest.config.js의 LOGIC_LAYERS)별 줄·문장·함수·분기 비율을 적습니다. CI는 이 표를 실행 요약에 씁니다.
import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";

import { LOGIC_LAYERS } from "../vitest.config.js";

const KEYS = /** @type {const} */ (["lines", "statements", "functions", "branches"]);
const LABEL = { lines: "줄", statements: "문장", functions: "함수", branches: "분기" };

/** 아주 작은 glob(**, *) 맞추기 @param {string} glob @param {string} path */
export function matches(glob, path) {
  const pattern = glob
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\//g, "(?:.*/)?")
    .replace(/\*\*/g, ".*")
    .replace(/\*/g, "[^/]*");
  return new RegExp(`^${pattern}$`).test(path);
}

/**
 * @param {Record<string, Record<string, { total: number, covered: number }>>} summary coverage-summary.json
 * @param {string} root 저장소 위치
 */
export function coverageTable(summary, root = process.cwd()) {
  const files = Object.entries(summary).filter(([file]) => file !== "total");
  /** @param {Record<string, { total: number, covered: number }>[]} list */
  const sum = (list) =>
    Object.fromEntries(
      KEYS.map((key) => {
        const total = list.reduce((n, item) => n + item[key].total, 0);
        const covered = list.reduce((n, item) => n + item[key].covered, 0);
        return [key, total ? (covered / total) * 100 : 100];
      }),
    );
  const rows = [["전체", sum(files.map(([, v]) => v))]];
  for (const [name, globs] of Object.entries(LOGIC_LAYERS)) {
    const picked = files.filter(([file]) => globs.some((glob) => matches(glob, relative(root, file))));
    rows.push([`${name} (기준 80%)`, sum(picked.map(([, v]) => v))]);
  }
  return [
    `| 범위 | ${KEYS.map((key) => LABEL[key]).join(" | ")} |`,
    `| --- | ${KEYS.map(() => "---:").join(" | ")} |`,
    ...rows.map(([name, value]) => `| ${name} | ${KEYS.map((key) => `${value[key].toFixed(1)}%`).join(" | ")} |`),
  ].join("\n");
}

/** coverage/coverage-summary.json이 있으면 요약 Markdown을 돌려줍니다. */
export function coverageSummary(path = "coverage/coverage-summary.json") {
  if (!existsSync(path)) return "";
  return `### 단위 테스트 커버리지\n\n${coverageTable(JSON.parse(readFileSync(path, "utf8")))}\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(coverageSummary() || "커버리지 결과가 없습니다.");
