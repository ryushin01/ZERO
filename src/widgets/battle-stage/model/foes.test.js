// 카드 전투 배경의 괴물 모델: 상태가 바뀔 때 치울 자리와 새로 세울 자리
import { describe, expect, it } from "vitest";

import { planFoes } from "./foes.js";

const has = (/** @type {string} */ id) => id !== "nomodel";
const foe = (/** @type {string} */ id, down = false) => ({ id, down, boss: false });

describe("planFoes", () => {
  it("전투가 시작되면 모델이 있는 괴물만 세웁니다", () => {
    expect(planFoes([], [foe("hydra"), foe("nomodel"), foe("draugr")], has)).toEqual({ remove: [], place: [0, 2] });
  });

  it("같은 괴물이 그대로면 다시 받지 않고, 쓰러지면 그 자리만 치웁니다", () => {
    const now = [
      { id: "hydra", of: 2 },
      { id: "draugr", of: 2 },
    ];
    expect(planFoes(now, [foe("hydra"), foe("draugr")], has)).toEqual({ remove: [], place: [] });
    expect(planFoes(now, [foe("hydra", true), foe("draugr")], has)).toEqual({ remove: [0], place: [] });
  });

  it("다른 전투로 바뀌면 괴물 수가 달라진 자리와 남는 자리를 치우고 다시 세웁니다", () => {
    const now = [
      { id: "hydra", of: 2 },
      { id: "draugr", of: 2 },
    ];
    expect(planFoes(now, [foe("hydra")], has)).toEqual({ remove: [1, 0], place: [0] });
    expect(planFoes(now, [], has)).toEqual({ remove: [0, 1], place: [] });
  });
});
