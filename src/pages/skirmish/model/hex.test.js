// 육각 칸 계산 테스트. 손으로 그려 확인할 수 있는 작은 경우들로 이웃·거리·직선을 봅니다.
import { describe, expect, it } from "vitest";

import { cellName, distance, keyOf, lineBetween, neighbors } from "./hex.js";

describe("육각 칸", () => {
  it("칸마다 이웃이 여섯이고, 이웃과의 거리는 1입니다(짝수 줄·홀수 줄 모두)", () => {
    for (const cell of [
      { c: 3, r: 2 },
      { c: 3, r: 3 },
    ]) {
      const around = neighbors(cell);
      expect(new Set(around.map(keyOf)).size).toBe(6);
      for (const next of around) expect(distance(cell, next), keyOf(next)).toBe(1);
    }
  });

  it("이웃 관계는 서로 같습니다(내가 너의 이웃이면 너도 나의 이웃)", () => {
    const cell = { c: 2, r: 5 };
    for (const next of neighbors(cell)) expect(neighbors(next).map(keyOf)).toContain(keyOf(cell));
  });

  it("같은 줄에서는 열의 차이가, 줄을 건너면 지그재그로 간 걸음 수가 거리입니다", () => {
    expect(distance({ c: 0, r: 0 }, { c: 4, r: 0 })).toBe(4);
    expect(distance({ c: 0, r: 0 }, { c: 0, r: 2 })).toBe(2);
    expect(distance({ c: 0, r: 0 }, { c: 3, r: 2 })).toBe(4);
    expect(distance({ c: 5, r: 5 }, { c: 5, r: 5 })).toBe(0);
  });

  it("직선은 양 끝을 포함해 거리 + 1칸이고, 이어진 칸끼리는 이웃입니다", () => {
    const a = { c: 0, r: 0 };
    const b = { c: 5, r: 3 };
    const line = lineBetween(a, b);
    expect(line).toHaveLength(distance(a, b) + 1);
    expect(keyOf(line[0])).toBe(keyOf(a));
    expect(keyOf(line.at(-1))).toBe(keyOf(b));
    for (let i = 1; i < line.length; i += 1) expect(distance(line[i - 1], line[i])).toBe(1);
  });

  it("칸 이름은 열을 글자로, 줄을 1부터 셉니다", () => {
    expect(cellName({ c: 0, r: 0 })).toBe("A1");
    expect(cellName({ c: 3, r: 4 })).toBe("D5");
  });
});
