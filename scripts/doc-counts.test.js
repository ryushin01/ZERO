// 문서 속 수량 검사. 문서의 숫자가 데이터와 어긋나면 실패합니다(Ark 동기화로 인물 수가 바뀌었는데 README를 안 고친 경우 등).
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { applyCounts, countsFromData, DOC_FILES } from "./doc-counts.mjs";

describe("문서 속 수량", () => {
  // 데이터의 값으로 다시 써 봤을 때 글이 그대로면 맞는 것입니다.
  it("README와 문서에 표시한 수량이 데이터와 같습니다. 다르면 pnpm docs:counts로 고칩니다", async () => {
    const counts = await countsFromData();
    for (const file of DOC_FILES) {
      const text = readFileSync(join(process.cwd(), file), "utf8");
      expect(applyCounts(text, counts), file).toBe(text);
    }
  });

  // 표시(<!--count:…-->)를 빼먹고 숫자를 그냥 적으면 자동으로 고쳐지지 않으므로, 꼭 있어야 할 표시를 확인합니다.
  it("README의 Ark에 따라 바뀌는 수량은 모두 표시해 둡니다", () => {
    const readme = readFileSync(join(process.cwd(), "README.md"), "utf8");
    for (const name of ["figures", "pantheons", "armaments", "illustrations", "arkArt", "genealogies"])
      expect(readme, name).toContain(`<!--count:${name}-->`);
  });

  // toThrow: 함수가 오류를 던지는지. 던질 함수는 () => … 로 감싸 넘깁니다(바로 부르면 테스트가 받기 전에 터짐).
  it("모르는 수량 이름은 멈춥니다", () => {
    expect(() => applyCounts("<!--count:nothing-->1<!--/count-->", {})).toThrow("nothing");
  });
});
