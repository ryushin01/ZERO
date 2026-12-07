// 피규어 게임의 판(전장) 정의. 판은 글자 그림으로 적습니다: 한 줄이 판의 한 줄, 한 글자가 한 칸입니다.
// 이렇게 두면 코드를 읽는 사람이 판의 생김새를 눈으로 볼 수 있고, 판을 고치기도 쉽습니다.
//
// 처음 범위는 세 곳입니다(설계 문서의 20곳 가운데). 나머지는 같은 모양으로 더하면 됩니다.

/**
 * 지형의 종류와 규칙
 * - plain 평지 / forest 숲(원거리 공격을 받을 때 방어 주사위 +1) / water 물(들어가는 데 이동 2, 비행은 1)
 * - high 높은 곳(여기서 쏘면 사거리 +1) / wall 벽(지날 수 없고 시야를 막음)
 * - shrine 신전(차지하는 목표 칸) / rift 공허의 균열(괴물이 나오는 칸) / lava 용암(여기서 차례를 끝내면 체력 2 잃음)
 * @typedef {"plain" | "forest" | "water" | "high" | "wall" | "shrine" | "rift" | "lava"} Terrain
 * @typedef {{ label: string, mark: string, note: string }} TerrainInfo
 * @typedef {{
 *   id: string, name: string, realm: string, difficulty: "쉬움" | "보통" | "어려움", summary: string,
 *   rows: string[], act: 1 | 2 | 3, spawnEvery: number,
 * }} BoardDef
 * - rows: 글자 그림 / act: 원정에서 나오는 괴물의 장(카드 게임의 1~3장) / spawnEvery: 균열에서 괴물이 나오는 라운드 간격
 */

/** 글자 → 지형 */
const TERRAIN_OF = /** @type {Record<string, Terrain>} */ ({
  ".": "plain",
  f: "forest",
  w: "water",
  h: "high",
  "#": "wall",
  s: "shrine",
  r: "rift",
  l: "lava",
});

/** 지형의 이름·칸에 적는 한 글자·규칙 설명. 색만으로 구분하지 않도록 글자 표시(mark)를 함께 둡니다. */
export const TERRAINS = /** @type {Record<Terrain, TerrainInfo>} */ ({
  plain: { label: "평지", mark: "", note: "특별한 규칙 없음" },
  forest: { label: "숲", mark: "林", note: "원거리 공격을 받을 때 방어 주사위 +1" },
  water: { label: "물", mark: "水", note: "들어가는 데 이동 2(비행은 1)" },
  high: { label: "높은 곳", mark: "高", note: "여기서 쏘면 사거리 +1" },
  wall: { label: "벽", mark: "壁", note: "지날 수 없고 시야를 막음" },
  shrine: { label: "신전", mark: "殿", note: "차례를 끝낼 때 서 있으면 차지함" },
  rift: { label: "공허의 균열", mark: "零", note: "괴물이 나오는 칸" },
  lava: { label: "용암", mark: "炎", note: "여기서 차례를 끝내면 체력 2 잃음" },
});

/** @type {BoardDef[]} */
export const BOARDS = [
  {
    id: "ruins",
    name: "성역의 폐허",
    realm: "성역",
    difficulty: "쉬움",
    summary: "들판과 무너진 신전. 공통 지형만 있어 처음 두기 좋은 판입니다.",
    act: 1,
    spawnEvery: 3,
    rows: [
      "...f...h...",
      "..f..s..f..",
      "...#...#...",
      ".f...w...f.",
      "..s.wrw.s..",
      ".f...w...f.",
      "...#...#...",
      "..f..s..f..",
      "...h...f...",
    ],
  },
  {
    id: "lava",
    name: "용암 지대",
    realm: "성역",
    difficulty: "보통",
    summary: "용암 강이 판을 가릅니다. 식은 바위 두 곳으로만 안전하게 건넙니다.",
    act: 2,
    spawnEvery: 3,
    rows: [
      "..f...l...f..",
      "...s..l..s...",
      ".h....l....h.",
      "......ll.....",
      "..f....r..f..",
      ".....ll......",
      ".h....l....h.",
      "...s..l..s...",
      "..f...l...f..",
    ],
  },
  {
    id: "threshold",
    name: "영(零)의 문턱",
    realm: "이차원의 균열",
    difficulty: "어려움",
    summary: "가장 작은 판. 판이 좁아 처음부터 맞붙고, 가운데 균열에서 괴물이 나옵니다.",
    act: 3,
    spawnEvery: 2,
    rows: ["..f...f..", ".s.....s.", "...w.w...", "..#.r.#..", "...w.w...", ".s.....s.", "..f...f.."],
  },
];

const BY_ID = new Map(BOARDS.map((board) => [board.id, board]));

/** 있는 판인지(저장된 판을 검사할 때 씀) @param {unknown} id */
export const hasBoard = (id) => typeof id === "string" && BY_ID.has(id);

/** @param {string} id @returns {BoardDef} */
export function getBoard(id) {
  const board = BY_ID.get(id);
  if (!board) throw new Error(`알 수 없는 판: ${id}`);
  return board;
}

/** 판의 크기 @param {BoardDef} board */
export const sizeOf = (board) => ({ cols: board.rows[0].length, rows: board.rows.length });

/**
 * 그 칸의 지형. 판 밖이면 null
 * @param {BoardDef} board @param {import("./hex.js").Cell} cell @returns {Terrain | null}
 */
export function terrainAt(board, cell) {
  const ch = board.rows[cell.r]?.[cell.c];
  return ch === undefined ? null : TERRAIN_OF[ch];
}

/**
 * 그 지형의 칸을 모두 찾습니다(신전·균열의 자리 등).
 * @param {BoardDef} board @param {Terrain} terrain @returns {import("./hex.js").Cell[]}
 */
export function cellsOf(board, terrain) {
  const cells = [];
  board.rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (TERRAIN_OF[ch] === terrain) cells.push({ c, r });
    });
  });
  return cells;
}

/**
 * 시작 구역: 한쪽은 왼쪽 두 열, 다른 쪽은 오른쪽 두 열의 빈 평지·숲·높은 곳.
 * 가운데 줄에 가까운 칸부터 돌려줘, 지휘관이 가운데에 서게 합니다.
 * @param {BoardDef} board @param {0 | 1} side @returns {import("./hex.js").Cell[]}
 */
export function startCells(board, side) {
  const { cols, rows } = sizeOf(board);
  const columns = side === 0 ? [0, 1] : [cols - 1, cols - 2];
  const middle = (rows - 1) / 2;
  const cells = [];
  for (const c of columns)
    for (let r = 0; r < rows; r += 1) {
      const terrain = terrainAt(board, { c, r });
      if (terrain === "plain" || terrain === "forest" || terrain === "high") cells.push({ c, r });
    }
  // toSorted: 원본을 바꾸지 않고 정렬한 새 배열을 돌려줍니다.
  return cells.toSorted(
    (a, b) => Math.abs(a.r - middle) - Math.abs(b.r - middle) || columns.indexOf(a.c) - columns.indexOf(b.c),
  );
}
