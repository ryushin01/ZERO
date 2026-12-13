// 피규어의 겉모습(지금은 3D 모델 대신 색 막대)과, 3D 판에 넘길 그림 정보를 만듭니다.
// 규칙과는 상관없는 "보이는 것"만 다루고, 상태를 고치지 않는 순수 함수입니다.
import { getBoard, sizeOf, terrainAt } from "./boards.js";
import { keyOf } from "./hex.js";
import { living } from "./skirmish.js";
import { armsOf } from "./units.js";

/**
 * @typedef {import("./skirmish.js").SkirmishState} SkirmishState
 * @typedef {import("./units.js").Unit} Unit
 * @typedef {"" | "reach" | "target" | "selected"} Mark 칸의 표시: 갈 수 있음·칠 수 있음·고른 유닛
 * @typedef {{ key: string, c: number, r: number, terrain: import("./boards.js").Terrain, mark: Mark }} TileLook
 * @typedef {{ uid: string, ref: string, source: "figure" | "enemy" | "summon", arms: string[], c: number, r: number, side: 0 | 1, hue: number, tall: number, leader: boolean, hp: number }} BarLook
 * - source: 인물·괴물·소환수(모델을 찾는 폴더가 다름) / arms: 든 무구 id 목록(무구 모델을 찾을 때 씀, 첫째를 손에 쥠)
 * @typedef {{ id: string, cols: number, rows: number, tiles: TileLook[], bars: BarLook[] }} BoardLook
 */

/** 종류마다 다른 막대 높이(신이 가장 큼) */
const TALL = /** @type {Record<string, number>} */ ({
  boss: 1.7,
  transcendent: 1.7,
  god: 1.5,
  monster: 1.3,
  hero: 1.2,
  other: 1,
  minion: 0.9,
});

/**
 * 유닛의 색상(0~359도). 유닛 번호에 황금각(137.5도)을 곱해, 한 판의 유닛들이 서로 멀리 떨어진 색을 갖게 합니다.
 * @param {Unit} unit
 */
export const hueOf = (unit) => Math.round((Number(unit.uid.slice(1)) * 137.508) % 360);

/** 종류에 따른 막대 높이 @param {Unit} unit */
export const tallOf = (unit) => TALL[unit.kind] ?? 1;

/**
 * 3D 판이 그릴 정보: 칸(지형·표시)과 막대(자리·색·높이·남은 체력 비율)
 * @param {SkirmishState} state @param {Map<string, Mark>} marks 열쇠는 "열,줄"
 * @returns {BoardLook}
 */
export function boardLook(state, marks) {
  const board = getBoard(state.boardId);
  const { cols, rows } = sizeOf(board);
  /** @type {TileLook[]} */
  const tiles = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const key = keyOf({ c, r });
      tiles.push({ key, c, r, terrain: terrainAt(board, { c, r }) ?? "plain", mark: marks.get(key) ?? "" });
    }
  }
  const bars = living(state).map((unit) => ({
    uid: unit.uid,
    // 인물 slug나 괴물 id(3D 모델을 찾을 때 씀)
    ref: unit.ref,
    source: unit.source,
    arms: armsOf(unit.gear),
    c: unit.pos.c,
    r: unit.pos.r,
    side: unit.side,
    hue: hueOf(unit),
    tall: tallOf(unit),
    leader: unit.leader,
    hp: unit.hp / unit.maxHp,
  }));
  return { id: board.id, cols, rows, tiles, bars };
}
