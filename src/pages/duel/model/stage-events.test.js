import { describe, expect, it } from "vitest";

import { canPlayDuel, endDuelTurn, playDuelCard, reveal, startDuel } from "./duel.js";
import { duelRealm, duelStageEvents, laneOf } from "./stage-events.js";

/** 플레이어가 낼 수 있는 첫 카드를 냅니다. @param {import("./duel.js").DuelState} state */
function playFirst(state) {
  const me = state.players[state.active];
  const uid = me.hand.find((c) => canPlayDuel(state, c.uid).ok)?.uid;
  return uid ? playDuelCard(state, uid) : state;
}

describe("2인 듀얼의 3D 연출 이벤트", () => {
  const begin = () => reveal(startDuel({ seed: 42, classes: ["warrior", "cleric"] }));

  it("플레이어 1은 가까운 줄, 플레이어 2는 먼 줄로 자리가 고정됩니다", () => {
    expect(laneOf(0)).toBe("near");
    expect(laneOf(1)).toBe("far");
  });

  it("카드를 내면 낸 사람 자리에서 카드 연출이 나오고, 맞은 사람 자리에서 맞는 연출이 나옵니다", () => {
    const before = begin();
    const after = playFirst(before);
    const events = duelStageEvents(before, after);
    expect(events[0]).toMatchObject({ kind: "card", lane: "near" });
    for (const event of events.filter((e) => e.kind === "hit")) {
      const side = event.lane === "near" ? 0 : 1;
      expect(event.amount).toBe(before.players[side].hp - after.players[side].hp);
    }
  });

  it("플레이어 2의 차례에 낸 카드는 먼 줄에서 나옵니다", () => {
    const second = reveal(endDuelTurn(begin()));
    expect(second.active).toBe(1);
    const events = duelStageEvents(second, playFirst(second));
    expect(events[0]).toMatchObject({ kind: "card", lane: "far" });
  });

  it("양쪽 화면이 같은 연출을 봅니다: 연출은 누가 보는지와 상관없이 상태 변화로만 정해집니다", () => {
    const before = begin();
    const after = playFirst(before);
    // 저장했다가 다른 사람이 다시 연 상태(복사본)여도 같은 이벤트가 나옵니다.
    const replayed = duelStageEvents(JSON.parse(JSON.stringify(before)), JSON.parse(JSON.stringify(after)));
    expect(replayed).toEqual(duelStageEvents(before, after));
  });

  it("전장 영역은 시드로 정해져 두 사람이 같은 하늘을 봅니다", () => {
    expect(duelRealm(42)).toBe(duelRealm(42));
    expect(new Set([0, 1, 2, 3, 4, 5].map(duelRealm))).toEqual(new Set(["sanctuary", "divine", "outer"]));
    expect(["sanctuary", "divine", "outer"]).toContain(duelRealm(-7));
  });

  it("다른 듀얼(시드가 다름)과 비교하면 연출을 만들지 않습니다", () => {
    const a = begin();
    const b = reveal(startDuel({ seed: 7, classes: ["warrior", "cleric"] }));
    expect(duelStageEvents(a, b)).toEqual([]);
    expect(duelStageEvents(null, a)).toEqual([]);
  });
});
