// 막대의 겉모습: 유닛마다 색이 다른지, 3D 판에 넘기는 정보가 판·유닛과 맞는지 봅니다.
import { describe, expect, it } from "vitest";
import { recommendArmy } from "./army.js";
import { boardLook, hueOf, tallOf } from "./look.js";
import { createSkirmish, living } from "./skirmish.js";

const start = () =>
  createSkirmish({
    seed: 7,
    mode: "versus",
    boardId: "ruins",
    armies: [recommendArmy("greek"), recommendArmy("norse")],
  });

describe("피규어의 겉모습(색 막대)", () => {
  it("한 판의 유닛은 저마다 다른 색을 갖습니다", () => {
    const hues = living(start()).map(hueOf);
    expect(new Set(hues).size).toBe(hues.length);
    // 서로 가장 가까운 두 색도 10도 넘게 떨어져 있습니다.
    const sorted = hues.toSorted((a, b) => a - b);
    const gaps = sorted.map((hue, i) => (i ? hue - sorted[i - 1] : hue + 360 - /** @type {number} */ (sorted.at(-1))));
    expect(Math.min(...gaps)).toBeGreaterThan(10);
  });

  it("신의 막대가 영웅의 막대보다 큽니다", () => {
    const units = living(start());
    const god = units.find((unit) => unit.kind === "god");
    const hero = units.find((unit) => unit.kind === "hero");
    if (god && hero) expect(tallOf(god)).toBeGreaterThan(tallOf(hero));
    expect(god).toBeDefined();
  });

  it("3D 판에 칸 전부와 살아 있는 유닛만 넘기고, 표시를 칸에 싣습니다", () => {
    const state = start();
    state.units[1].hp = 0;
    const first = state.units[0];
    const key = `${first.pos.c},${first.pos.r}`;
    const look = boardLook(state, new Map([[key, "selected"]]));
    expect(look.tiles).toHaveLength(look.cols * look.rows);
    expect(look.bars).toHaveLength(state.units.length - 1);
    expect(look.tiles.find((tile) => tile.key === key)?.mark).toBe("selected");
    // 막대는 유닛이 선 칸에 있고, 남은 체력 비율(0~1)을 가집니다.
    expect(look.bars[0]).toMatchObject({ uid: first.uid, c: first.pos.c, r: first.pos.r, leader: first.leader, hp: 1 });
  });
});
