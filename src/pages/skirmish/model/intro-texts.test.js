// 블랙홀 인트로의 글: 세계마다 실제 판의 이름이 붙고, 세계 사이에 흐르는 때가 한국어로 적히는지
import { describe, expect, it } from "vitest";

import { hasBoard } from "./boards.js";
import { createTexts, WORLD_BOARDS } from "./intro-texts.js";

describe("블랙홀 인트로의 글", () => {
  const texts = createTexts();

  it("모든 세계가 실제로 있는 판과 짝지어진다", () => {
    for (const id of Object.values(WORLD_BOARDS)) expect(hasBoard(id)).toBe(true);
    expect(texts.worlds[9]).toMatchObject({ k: "심해", w: "신역", sp: "난이도 어려움" });
  });

  it("원본이 바꾸는 세계마다 이름과 한 줄이 비어 있지 않다", () => {
    for (const world of Object.values(texts.worlds)) {
      expect(world.k).not.toBe("");
      // 한 줄은 마침표 하나로 끝나는 첫 문장만 씁니다.
      expect(world.l).toMatch(/[^.]\.$/);
    }
  });

  it.each([
    [13.8e9, "138억 년 전"],
    [4.25e9, "43억 년 전"],
    [6.6e7, "6,600만 년 전"],
    [8e6, "800만 년 전"],
    [67800, "6.8만 년 전"],
    [1234, "1,230 년 전"],
    [0, "지금"],
    [-1e14, "100조 년 뒤"],
  ])("흐르는 때 %d → %s", (value, label) => {
    expect(texts.years(value)).toBe(label);
  });
});
