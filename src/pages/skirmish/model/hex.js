// 육각 칸 계산. 피규어 게임의 판은 육각 칸을 줄 단위로 어긋나게 놓은 모양입니다(홀수 줄이 반 칸 오른쪽으로 밀림, "odd-r").
// 칸의 자리는 { c: 열, r: 줄 }로 적습니다. 거리·직선은 계산하기 쉬운 "정육면체 좌표"(x + y + z = 0)로 바꿔서 구합니다.

/**
 * @typedef {{ c: number, r: number }} Cell 칸의 자리(열, 줄). 왼쪽 위가 (0, 0)
 */

/** 칸을 글자 열쇠로("3,2"). Map·Set·객체의 열쇠로 씁니다. @param {Cell} cell */
export const keyOf = (cell) => `${cell.c},${cell.r}`;

/** 화면에 읽어 줄 칸 이름("D5": 열은 A부터, 줄은 1부터) @param {Cell} cell */
export const cellName = (cell) => `${String.fromCharCode(65 + cell.c)}${cell.r + 1}`;

/** 두 칸이 같은 칸인지 @param {Cell} a @param {Cell} b */
export const sameCell = (a, b) => a.c === b.c && a.r === b.r;

// 이웃 여섯 칸으로 가는 걸음. 짝수 줄과 홀수 줄은 대각선 쪽 열이 한 칸 다릅니다(홀수 줄이 밀려 있어서).
const STEPS_EVEN = [
  [1, 0],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [0, 1],
  [-1, 1],
];
const STEPS_ODD = [
  [1, 0],
  [-1, 0],
  [1, -1],
  [0, -1],
  [1, 1],
  [0, 1],
];

/** 이웃 여섯 칸(판 밖인지는 보지 않음) @param {Cell} cell @returns {Cell[]} */
export function neighbors(cell) {
  // r & 1: 줄 번호가 홀수면 1(비트 연산으로 홀짝 보기)
  const steps = cell.r & 1 ? STEPS_ODD : STEPS_EVEN;
  return steps.map(([dc, dr]) => ({ c: cell.c + dc, r: cell.r + dr }));
}

/** 어긋난 칸 자리 → 정육면체 좌표 @param {Cell} cell */
function toCube(cell) {
  const x = cell.c - (cell.r - (cell.r & 1)) / 2;
  const z = cell.r;
  return { x, y: -x - z, z };
}

/** 정육면체 좌표 → 어긋난 칸 자리 @param {{ x: number, z: number }} cube @returns {Cell} */
const fromCube = (cube) => ({ c: cube.x + (cube.z - (cube.z & 1)) / 2, r: cube.z });

/** 두 칸 사이의 거리(걸음 수) @param {Cell} a @param {Cell} b */
export function distance(a, b) {
  const p = toCube(a);
  const q = toCube(b);
  // 정육면체 좌표에서는 세 축의 차이 가운데 가장 큰 값이 걸음 수입니다.
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z));
}

/**
 * 두 칸을 잇는 직선 위의 칸들(양 끝 포함). 시야가 막혔는지 볼 때 씁니다.
 * 직선을 거리만큼 고르게 나눈 점마다 "가장 가까운 칸"을 고릅니다.
 * @param {Cell} a @param {Cell} b @returns {Cell[]}
 */
export function lineBetween(a, b) {
  const n = distance(a, b);
  if (n === 0) return [a];
  const p = toCube(a);
  const q = toCube(b);
  const cells = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    // 아주 조금 밀어(1e-6) 두 칸의 경계에 정확히 걸린 점이 늘 같은 쪽으로 떨어지게 합니다.
    const x = p.x + (q.x - p.x) * t + 1e-6;
    const y = p.y + (q.y - p.y) * t + 2e-6;
    const z = p.z + (q.z - p.z) * t - 3e-6;
    cells.push(fromCube(roundCube(x, y, z)));
  }
  return cells;
}

/** 소수 정육면체 좌표를 가장 가까운 칸으로. 반올림한 뒤 x + y + z = 0이 깨지면 가장 많이 틀어진 축을 고칩니다. */
function roundCube(x, y, z) {
  let rx = Math.round(x);
  const ry = Math.round(y);
  let rz = Math.round(z);
  const dx = Math.abs(rx - x);
  const dy = Math.abs(ry - y);
  const dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy <= dz) rz = -rx - ry;
  return { x: rx, z: rz };
}
