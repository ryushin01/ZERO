// 군단 드래프트: 후보가 시드로 정해지는지, 뽑는 순서와 한도, 끝난 뒤 만든 군단이 규칙에 맞는지 봅니다.
import { describe, expect, it } from "vitest";

import { getFigure } from "#entities/figure/index.js";

import { ARMY_POINTS, ARMY_SIZE, armyPoints, validateArmy } from "./army.js";
import {
  botPick,
  canPick,
  createDraft,
  draftArmies,
  DRAFT_POOL,
  draftPoints,
  isDraftOver,
  pickRecruit,
  stopDraft,
} from "./draft.js";
import { createSkirmish } from "./skirmish.js";
import { pointsOf } from "./units.js";

/** 지금 뽑을 사람이 뽑을 수 있는 후보 가운데 가장 싼 인물을 뽑습니다. */
const pickCheapest = (/** @type {import("./draft.js").Draft} */ draft) => {
  const slug = draft.pool.filter((id) => canPick(draft, id).ok).toSorted((a, b) => pointsOf(a) - pointsOf(b))[0];
  return pickRecruit(draft, slug);
};

describe("군단 드래프트", () => {
  it("유신은 늘 후보에 있고, 첫 장으로 뽑으면 신위를 모두 써서 그 사람은 더 뽑지 않습니다", () => {
    let draft = createDraft(11);
    expect(draft.pool).toContain("ryushin");
    // 이미 한 명을 뽑은 사람은 신위가 모자라 유신을 뽑을 수 없습니다.
    const other = /** @type {string} */ (draft.pool.find((slug) => slug !== "ryushin"));
    const holding = {
      ...draft,
      picks: /** @type {[string[], string[]]} */ ([[other], []]),
      turn: /** @type {const} */ (0),
    };
    expect(canPick(holding, "ryushin").ok).toBe(false);
    draft = pickRecruit(draft, "ryushin");
    expect(draft.picks[0]).toEqual(["ryushin"]);
    expect(draft.done[0]).toBe(true);
    expect(draft.turn).toBe(1);
    // 유신 군단의 지휘관은 유신이고, 판에는 불사조의 군주가 함께 섭니다.
    expect(draftArmies(draft)[0]).toEqual([{ slug: "ryushin", leader: true, gear: {} }]);
  });

  it("같은 시드면 같은 후보 17명(초월자 유신 포함)이 나오고, 신이 여섯 들어 있습니다", () => {
    const draft = createDraft(11);
    expect(draft.pool).toHaveLength(DRAFT_POOL);
    expect(new Set(draft.pool).size).toBe(DRAFT_POOL);
    expect(draft.pool.filter((slug) => getFigure(slug)?.kind === "god")).toHaveLength(6);
    expect(createDraft(11).pool).toEqual(draft.pool);
    expect(createDraft(12).pool).not.toEqual(draft.pool);
  });

  it("1 → 2 → 2 → 1 순서로 번갈아 뽑고, 뽑힌 인물은 후보에서 빠집니다", () => {
    let draft = createDraft(11);
    const turns = [];
    for (let i = 0; i < 6; i += 1) {
      turns.push(draft.turn);
      draft = pickCheapest(draft);
    }
    expect(turns).toEqual([0, 1, 1, 0, 0, 1]);
    expect(draft.pool).toHaveLength(DRAFT_POOL - 6);
    const taken = draft.picks[0][0];
    expect(canPick(draft, taken)).toEqual({ ok: false, reason: "이미 뽑힌 인물입니다." });
    expect(pickRecruit(draft, taken)).toBe(draft);
  });

  it("신위 한도를 넘는 인물은 뽑을 수 없습니다", () => {
    let draft = createDraft(11);
    // 플레이어 1이 비싼 인물부터 뽑아 한도에 가까워지게 합니다(플레이어 2는 가장 싼 인물을 뽑음).
    for (let guard = 0; guard < 20 && !draft.done[0]; guard += 1) {
      if (draft.turn === 1) {
        draft = pickCheapest(draft);
        continue;
      }
      const dearest = draft.pool.filter((id) => canPick(draft, id).ok).toSorted((a, b) => pointsOf(b) - pointsOf(a))[0];
      draft = pickRecruit(draft, dearest);
    }
    expect(draftPoints(draft, 0)).toBeLessThanOrEqual(ARMY_POINTS);
    expect(draft.picks[0].length).toBeLessThanOrEqual(ARMY_SIZE);
  });

  it("한 명도 뽑지 않고는 그만둘 수 없고, 그만두면 상대만 이어서 뽑습니다", () => {
    let draft = createDraft(11);
    expect(stopDraft(draft)).toBe(draft);
    draft = pickCheapest(draft);
    draft = pickCheapest(draft);
    // 플레이어 2가 그만 뽑습니다(지금 플레이어 2의 차례).
    expect(draft.turn).toBe(1);
    draft = stopDraft(draft);
    expect(draft.done).toEqual([false, true]);
    expect(draft.turn).toBe(0);
    draft = pickCheapest(draft);
    expect(draft.turn).toBe(0);
  });

  it("끝까지 뽑으면 두 군단 모두 규칙에 맞고, 그 군단으로 판을 시작할 수 있습니다", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let draft = createDraft(seed);
      for (let guard = 0; guard < 40 && !isDraftOver(draft); guard += 1) draft = pickCheapest(draft);
      expect(isDraftOver(draft)).toBe(true);
      const armies = draftArmies(draft);
      for (const army of armies) {
        expect(validateArmy(army)).toEqual({ ok: true, reason: "" });
        expect(armyPoints(army)).toBeLessThanOrEqual(ARMY_POINTS);
        // 먼저 뽑은 인물이 지휘관입니다.
        expect(army[0].leader).toBe(true);
      }
      expect(createSkirmish({ seed, mode: "versus", boardId: "ruins", armies }).units.length).toBe(
        armies[0].length + armies[1].length,
      );
    }
  });

  it("봇은 첫 장으로 신을 뽑아 지휘관으로 세우고, 더 뽑을 수 없으면 그만 뽑습니다", () => {
    let draft = pickCheapest(createDraft(11));
    expect(draft.turn).toBe(1);
    draft = botPick(draft);
    expect(getFigure(draft.picks[1][0])?.kind).toBe("god");
    for (let guard = 0; guard < 40 && !isDraftOver(draft); guard += 1)
      draft = draft.turn === 1 ? botPick(draft) : pickCheapest(draft);
    expect(isDraftOver(draft)).toBe(true);
    expect(validateArmy(draftArmies(draft)[1])).toEqual({ ok: true, reason: "" });
  });
});
