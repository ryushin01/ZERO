// 판 정의 테스트(데이터 검사). 판을 고치다 줄 길이가 어긋나거나 시작 자리가 모자라면 여기서 걸립니다.
import { describe, expect, it } from "vitest";

import { BOARDS, cellsOf, getBoard, hasBoard, sizeOf, startCells, terrainAt, TERRAINS } from "./boards.js";

describe("판", () => {
  it("판마다 줄의 길이가 같고, 모르는 글자가 없습니다", () => {
    for (const board of BOARDS) {
      const { cols, rows } = sizeOf(board);
      expect(
        board.rows.every((row) => row.length === cols),
        board.id,
      ).toBe(true);
      for (let r = 0; r < rows; r += 1)
        for (let c = 0; c < cols; c += 1)
          expect(TERRAINS[terrainAt(board, { c, r })], `${board.id} ${c},${r}`).toBeDefined();
    }
  });

  it("판마다 균열이 하나 이상, 신전이 넷 이상 있고, 양쪽 시작 구역에 여섯 칸 이상이 있습니다", () => {
    for (const board of BOARDS) {
      expect(cellsOf(board, "rift").length, board.id).toBeGreaterThanOrEqual(1);
      expect(cellsOf(board, "shrine").length, board.id).toBeGreaterThanOrEqual(4);
      expect(startCells(board, 0).length, board.id).toBeGreaterThanOrEqual(6);
      expect(startCells(board, 1).length, board.id).toBeGreaterThanOrEqual(6);
    }
  });

  it("판 밖의 칸은 지형이 없고, 없는 판은 꺼내면 오류를 냅니다", () => {
    expect(terrainAt(getBoard("ruins"), { c: -1, r: 0 })).toBeNull();
    expect(terrainAt(getBoard("ruins"), { c: 0, r: 99 })).toBeNull();
    expect(hasBoard("ruins")).toBe(true);
    expect(hasBoard("nowhere")).toBe(false);
    expect(() => getBoard("nowhere")).toThrow(/알 수 없는 판/);
  });
});
