// 피규어 게임의 판(전장) 정의. 판은 글자 그림으로 적습니다: 한 줄이 판의 한 줄, 한 글자가 한 칸입니다.
// 이렇게 두면 코드를 읽는 사람이 판의 생김새를 눈으로 볼 수 있고, 판을 고치기도 쉽습니다.
//
// 설계 문서의 전장 20곳입니다. 판마다 고유한 맛은 지형(얼음·늪·빈 공간·샘 등)과 판 전체의 보정(mods)으로 냅니다.
// 새 판은 가운데를 기준으로 좌우가 같게 그려, 어느 쪽에서 시작해도 비슷하게 했습니다.

/**
 * 지형의 종류와 규칙
 * - plain 평지 / forest 숲(원거리 공격을 받을 때 방어 주사위 +1) / water 물(들어가는 데 이동 2, 비행은 1)
 * - high 높은 곳(여기서 쏘면 사거리 +1) / wall 벽(지날 수 없고 시야를 막음)
 * - shrine 신전(차지하는 목표 칸) / rift 공허의 균열(괴물이 나오는 칸) / lava 용암(여기서 차례를 끝내면 체력 2 잃음)
 * - swamp 늪(들어가는 데 이동 2, 여기서 차례를 끝내면 침식 1) / void 빈 공간(날 수 있어야 지남, 시야는 막지 않음)
 * - snare 얽힘(얼음·유사·덩굴: 들어가면 그 차례 이동이 끝남) / spring 샘(여기서 차례를 끝내면 체력 1 회복)
 * @typedef {"plain" | "forest" | "water" | "high" | "wall" | "shrine" | "rift" | "lava" | "swamp" | "void" | "snare" | "spring"} Terrain
 * @typedef {{ label: string, mark: string, note: string }} TerrainInfo
 * @typedef {{
 *   id: string, name: string, realm: string, difficulty: "쉬움" | "보통" | "어려움", summary: string,
 *   rows: string[], act: 1 | 2 | 3, spawnEvery: number, mods?: { move?: number, range?: number },
 * }} BoardDef
 * - mods: 판 전체의 보정(move 모든 유닛의 이동, range 원거리 유닛의 사거리)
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
  m: "swamp",
  v: "void",
  q: "snare",
  d: "spring",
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
  swamp: { label: "늪", mark: "沼", note: "들어가는 데 이동 2, 여기서 차례를 끝내면 침식 1" },
  void: { label: "빈 공간", mark: "空", note: "날 수 있어야 지남(시야는 막지 않음)" },
  snare: { label: "얽힘", mark: "縛", note: "얼음·유사·덩굴. 들어가면 그 차례 이동이 끝남" },
  spring: { label: "샘", mark: "泉", note: "여기서 차례를 끝내면 체력 1 회복" },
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
    id: "glacier",
    name: "빙하",
    realm: "성역",
    difficulty: "보통",
    summary:
      "얼음 벌판과 크레바스. 얼음에 들어가면 미끄러져 그 차례 이동이 끝나고, 크레바스는 날지 못하면 건너지 못합니다.",
    act: 2,
    spawnEvery: 2,
    rows: [
      "............",
      "..q..ss..q..",
      "..vv....vv..",
      ".q...qq...q.",
      "..s.r..r.s..",
      ".q...qq...q.",
      "..vv....vv..",
      "..q..ss..q..",
      "............",
      "............",
    ],
  },
  {
    id: "desert",
    name: "사막 피라미드",
    realm: "성역",
    difficulty: "보통",
    summary: "모래 언덕과 피라미드 계단. 모래바람에 원거리 사거리가 1 줄고, 유사에 들어가면 이동이 끝납니다.",
    act: 2,
    spawnEvery: 3,
    mods: { range: -1 },
    rows: [
      "............",
      "..q......q..",
      "..hh.ss.hh..",
      ".s.hh..hh.s.",
      "...qr..rq...",
      ".s.hh..hh.s.",
      "..hh.ss.hh..",
      "..q......q..",
      "............",
      "............",
    ],
  },
  {
    id: "jungle",
    name: "정글 신전",
    realm: "성역",
    difficulty: "쉬움",
    summary: "빽빽한 밀림과 계단식 신전. 숲이 많아 원거리 공격이 잘 막히고, 덩굴에 들어가면 이동이 끝납니다.",
    act: 3,
    spawnEvery: 2,
    rows: [
      "ff.f...f.ff",
      "f.q.s.s.q.f",
      ".f.hh.hh.f.",
      "..fq...qf..",
      "s..hr.rh..s",
      "..fq...qf..",
      ".f.hh.hh.f.",
      "f.q.s.s.q.f",
      "ff.f...f.ff",
    ],
  },
  {
    id: "swamp",
    name: "독 늪",
    realm: "성역",
    difficulty: "보통",
    summary: "늪 사이의 좁은 둑길. 늪은 들어가는 데 이동 2가 들고, 늪에서 차례를 끝내면 침식 1을 받습니다.",
    act: 2,
    spawnEvery: 2,
    rows: [
      "...m...m...",
      ".s.mm.mm.s.",
      "..m..m..m..",
      ".mm.s.s.mm.",
      "...mr.rm...",
      ".mm.s.s.mm.",
      "..m..m..m..",
      ".s.mm.mm.s.",
      "...m...m...",
      "...........",
    ],
  },
  {
    id: "sea",
    name: "폭풍 바다",
    realm: "성역",
    difficulty: "어려움",
    summary: "배 갑판 세 척과 판자 다리. 바다는 날지 못하면 건너지 못해 좁은 다리에서 맞붙습니다.",
    act: 3,
    spawnEvery: 2,
    rows: [
      "..vv....vv..",
      "..vvs..svv..",
      "...v....v...",
      "..s..rr..s..",
      "..v......v..",
      "..vvs..svv..",
      "..vv....vv..",
    ],
  },
  {
    id: "labyrinth",
    name: "미궁",
    realm: "성역",
    difficulty: "어려움",
    summary: "벽이 많은 미로. 벽이 시야와 길을 막아 돌아가야 하고, 신전이 미로 곳곳에 흩어져 있습니다.",
    act: 2,
    spawnEvery: 2,
    rows: [
      ".............",
      "..#.#.#.#.#..",
      ".s#...#...#s.",
      "..#.#...#.#..",
      "....#.s.#....",
      ".##.......##.",
      "...#.#r#.#...",
      ".##.......##.",
      "....#.s.#....",
      "..#.#...#.#..",
      ".s#...#...#s.",
      "..#.#.#.#.#..",
      ".............",
    ],
  },
  {
    id: "crystal",
    name: "수정 동굴",
    realm: "성역",
    difficulty: "보통",
    summary: "수정 기둥 숲과 지하 호수. 어두워 원거리 사거리가 1 줍니다.",
    act: 2,
    spawnEvery: 2,
    mods: { range: -1 },
    rows: [
      "..........",
      ".#.s..s.#.",
      "..#....#..",
      ".s.wwww.s.",
      "...wrrw...",
      ".s.wwww.s.",
      "..#....#..",
      ".#.s..s.#.",
      "..........",
    ],
  },
  {
    id: "plains",
    name: "전쟁터 평원",
    realm: "성역",
    difficulty: "쉬움",
    summary: "넓은 평원과 전차 길. 길이 트여 모든 유닛의 이동이 1 늡니다.",
    act: 1,
    spawnEvery: 2,
    mods: { move: 1 },
    rows: [
      "...............",
      "..f...s.s...f..",
      "...............",
      ".s...h...h...s.",
      "......r.r......",
      ".s...h...h...s.",
      "...............",
      "..f...s.s...f..",
      "...............",
    ],
  },
  {
    id: "cloud",
    name: "구름 위 궁전",
    realm: "신역",
    difficulty: "보통",
    summary: "떠 있는 구름 계단. 구름 사이 빈 하늘은 날지 못하면 건너지 못하고, 높이 떠 있어 원거리 사거리가 1 늡니다.",
    act: 2,
    spawnEvery: 3,
    mods: { range: 1 },
    rows: [
      "...v..v...",
      ".s.v..v.s.",
      "...hvvh...",
      ".v..rr..v.",
      ".v..ss..v.",
      "...hvvh...",
      ".s.v..v.s.",
      "...v..v...",
    ],
  },
  {
    id: "yggdrasil",
    name: "세계수",
    realm: "신역",
    difficulty: "보통",
    summary: "가지 여러 층과 뿌리. 높은 가지에서 쏘면 멀리 닿고, 이슬이 맺힌 샘에서 차례를 끝내면 체력 1을 되찾습니다.",
    act: 2,
    spawnEvery: 2,
    rows: [
      ".............",
      "..h..s.s..h..",
      ".#hd#...#dh#.",
      "..hh..h..hh..",
      ".s.d.h.h.d.s.",
      "..#..hrh..#..",
      ".s.d.h.h.d.s.",
      "..hh..h..hh..",
      ".#hd#...#dh#.",
      "..h..s.s..h..",
      ".............",
    ],
  },
  {
    id: "underworld",
    name: "저승",
    realm: "신역",
    difficulty: "어려움",
    summary: "망자의 강과 나룻터. 강이 판을 가르고, 강 가운데 늪에서는 침식을 받습니다.",
    act: 3,
    spawnEvery: 2,
    rows: [
      "...ww..ww...",
      "..sw....ws..",
      "...w.ss.w...",
      "...w....w...",
      "..m.wrrw.m..",
      "...w....w...",
      "...w.ss.w...",
      "..sw....ws..",
      "...ww..ww...",
    ],
  },
  {
    id: "deep",
    name: "심해",
    realm: "신역",
    difficulty: "어려움",
    summary: "해저 협곡과 산호. 물이 많아 걸음이 무겁고, 깊은 물속이라 원거리 사거리가 1 줍니다.",
    act: 3,
    spawnEvery: 2,
    mods: { range: -1 },
    rows: [
      "..w.w.w.w..",
      ".w.s.w.s.w.",
      "..w.w.w.w..",
      ".s.w...w.s.",
      "..w..w..w..",
      "ws.w.r.w.sw",
      "..w..w..w..",
      ".s.w...w.s.",
      "..w.w.w.w..",
      ".w.s.w.s.w.",
      "..w.w.w.w..",
    ],
  },
  {
    id: "moon",
    name: "달의 궁전",
    realm: "신역",
    difficulty: "보통",
    summary: "둥근 궁전 마당. 중력이 낮아 모든 유닛의 이동이 1 늡니다.",
    act: 2,
    spawnEvery: 3,
    mods: { move: 1 },
    rows: [
      ".........",
      "..s...s..",
      ".h..h..h.",
      "....s....",
      "s..drd..s",
      "....s....",
      ".h..h..h.",
      "..s...s..",
      ".........",
    ],
  },
  {
    id: "bifrost",
    name: "무지개 다리",
    realm: "신역",
    difficulty: "보통",
    summary: "길고 좁은 다리. 다리 밖의 빈 하늘은 날지 못하면 건너지 못합니다.",
    act: 2,
    spawnEvery: 3,
    rows: ["vvv.........vvv", "...s..v.v..s...", "......srs......", "...s..v.v..s...", "vvv.........vvv"],
  },
  {
    id: "cosmos",
    name: "우주",
    realm: "아우터 유니버스",
    difficulty: "어려움",
    summary: "떠 있는 바위섬과 빈 공간. 중력이 낮아 이동이 1, 별빛 아래라 원거리 사거리가 1 늡니다.",
    act: 3,
    spawnEvery: 2,
    mods: { move: 1, range: 1 },
    rows: [
      "...vvvv...",
      ".s..vv..s.",
      "..v....v..",
      "v..s..s..v",
      "...vrrv...",
      "...vrrv...",
      "v..s..s..v",
      "..v....v..",
      ".s..vv..s.",
      "...vvvv...",
    ],
  },
  {
    id: "outer",
    name: "외우주",
    realm: "아우터 유니버스",
    difficulty: "어려움",
    summary: "넓게 끊긴 섬들. 빈 공간은 날지 못하면 건너지 못하고, 공허가 스민 늪에서는 침식을 받습니다.",
    act: 3,
    spawnEvery: 3,
    rows: [
      "...vv.....vv...",
      "..s.v.m.m.v.s..",
      "..vv...m...vv..",
      "...v.sv.vs.v...",
      ".m...vv.vv...m.",
      "..vv..srs..vv..",
      ".m...vv.vv...m.",
      "...v.sv.vs.v...",
      "..vv...m...vv..",
      "..s.v.m.m.v.s..",
      "...vv.....vv...",
    ],
  },
  {
    id: "chaos",
    name: "카오스",
    realm: "아우터 유니버스",
    difficulty: "어려움",
    summary: "작고 뒤틀린 판. 온갖 지형이 뒤섞여 있습니다.",
    act: 3,
    spawnEvery: 2,
    rows: [
      "..f.m.f..",
      "..q.s.q..",
      ".h.v.v.h.",
      "s.l...l.s",
      "..dvrvd..",
      "s.l...l.s",
      ".h.v.v.h.",
      "..q.s.q..",
      "..f.m.f..",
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
