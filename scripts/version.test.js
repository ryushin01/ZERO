// 고정 버전 검사. 누군가(사람이든 도구든) 버전을 올리면 이 테스트가 막습니다.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// ZERO의 버전은 1.2.3으로 고정합니다. 기능이 바뀌어도 버전은 올리지 않습니다. (docs/DEVELOPMENT.md의 '버전')
const FIXED = "1.2.3";

/** @param {string} path */
// 저장소 기준 경로의 파일을 읽습니다. 테스트는 저장소 맨 위에서 돕니다(process.cwd()).
const read = (path) => readFileSync(join(process.cwd(), path), "utf8");

describe("고정 버전", () => {
  // 두 곳의 표기가 같은지
  it("package.json과 README 배지의 버전이 1.2.3입니다", () => {
    expect(JSON.parse(read("package.json")).version).toBe(FIXED);
    expect(read("README.md")).toContain(`badge/version-${FIXED}-`);
  });

  // 변경 기록의 제목(## …)을 위에서부터 보면 1.2.3 항목이 나올 때까지는 모두 날짜 제목이어야 합니다.
  it("변경 기록은 1.2.3 항목 위로 버전 대신 날짜 제목만 씁니다", () => {
    const headings = read("CHANGELOG.md")
      .split("\n")
      .filter((line) => line.startsWith("## "));
    const fixedAt = headings.findIndex((line) => line.startsWith(`## ${FIXED} `));
    expect(fixedAt).toBeGreaterThanOrEqual(0);
    for (const line of headings.slice(0, fixedAt)) expect(line).toMatch(/^## \d{4}-\d{2}-\d{2}/);
  });
});
