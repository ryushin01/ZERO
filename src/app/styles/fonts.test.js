// @vitest-environment node
// 화면 글자 파일 검사. 글꼴 만들기 스크립트를 --check로 실행해 "소스에 쓴 글자가 글꼴 파일에 모두 있는지" 확인합니다.
// 새 문구를 넣고 pnpm fonts를 잊으면 그 글자만 다른 글꼴로 보이는데, 이 테스트가 먼저 알려 줍니다.
import { execFileSync } from "node:child_process";

import { expect, test } from "vitest";

// 글꼴 도구를 새 프로세스로 띄우므로, 다른 테스트와 함께 돌아 느릴 때도 넉넉히 기다립니다(30초).
test("화면 글자 파일에 소스의 한글·기호가 모두 들어 있습니다 (빠졌으면 pnpm fonts)", { timeout: 30_000 }, () => {
  const output = execFileSync("node", ["scripts/build-fonts.mjs", "--check"], { encoding: "utf8" });
  expect(output).toContain("OK");
});
