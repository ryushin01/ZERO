// 전투의 3D 연출 이벤트(stage-events.js) 테스트.
// 연출은 전투 엔진이 만들지 않습니다. "앞 상태와 뒤 상태를 견줘" 무슨 일이 있었는지 알아냅니다
// (체력이 줄었으면 맞음, 손이 줄었으면 카드를 냄…). 그래서 게임 규칙은 3D를 전혀 모르는 채로 남습니다.
import { describe, expect, it } from "vitest";

import { reachableNodes } from "#entities/map/index.js";
import { createRun, endTurn, enterNode, playCard, useArmament } from "#features/run/index.js";

import { combatStageEvents } from "./stage-events.js";

// 카드 인스턴스를 만드는 도우미
let n = 0;
const card = (id) => ({ uid: `${id}-${(n += 1)}`, id, up: false });

// 새 판의 첫 전투를 엽니다. 손·적 수·무구는 시험에 맞게 바꿉니다.
function setup({ hand = [], enemies = 1, armaments = [] } = {}) {
  const run = createRun({ seed: 1, guide: "greek" });
  const node = reachableNodes(run.map, run.position).find((nd) => nd.type === "battle");
  if (!node) throw new Error("첫 줄에 전투 칸이 없습니다.");
  const combat = enterNode(run, node.id).combat;
  if (!combat) throw new Error("전투가 열리지 않았습니다.");
  const first = combat.enemies[0];
  return {
    ...combat,
    energy: 3,
    hand: hand.map(card),
    draw: [],
    discard: [],
    armaments: armaments.map((id) => ({ id, cd: 0 })),
    enemies: Array.from({ length: enemies }, (_, i) => ({ ...structuredClone(first), uid: `${first.uid}-${i}` })),
  };
}

// 이벤트 목록을 "종류:줄" 글 목록으로 줄여 견주기 쉽게 합니다(near: 사서 쪽, far: 적 쪽).
const kinds = (events) => events.map((e) => `${e.kind}:${e.lane}`);

describe("전투의 3D 연출 이벤트", () => {
  // 견줄 앞 상태가 없거나 달라진 것이 없으면 연출도 없습니다.
  it("처음 그릴 때(지난 상태 없음)와 상태가 같을 때는 연출이 없습니다", () => {
    const state = setup({ hand: ["quill"] });
    expect(combatStageEvents(null, state)).toEqual([]);
    expect(combatStageEvents(state, state)).toEqual([]);
  });

  // 두 번째 적을 겨눠 카드를 냅니다: 사서 쪽에서 카드 연출, 적 쪽 둘째 자리에서 맞는 연출(피해량 포함)
  it("공격 카드를 내면 카드 연출과 그 적이 맞는 연출이 나옵니다", () => {
    const before = setup({ hand: ["quill"], enemies: 2 });
    const after = playCard(before, before.hand[0].uid, before.enemies[1].uid);
    const events = combatStageEvents(before, after);
    expect(kinds(events)).toEqual(["card:near", "hit:far"]);
    const hit = events[1];
    expect(hit).toMatchObject({ slot: 1, of: 2 });
    expect(hit.amount).toBe(before.enemies[1].hp - after.enemies[1].hp);
  });

  // 방어가 늘었으면 방어 연출
  it("방어 카드를 내면 카드와 방어 연출이 나옵니다", () => {
    const before = setup({ hand: ["shelf"] });
    const after = playCard(before, before.hand[0].uid, null);
    expect(kinds(combatStageEvents(before, after))).toEqual(["card:near", "ward:near"]);
  });

  // 무구 연출은 맞은 적의 자리에
  it("무구를 휘두르면 빛줄기(무구) 연출이 맞은 적 자리에 나옵니다", () => {
    const before = setup({ armaments: ["mjolnir"] });
    const after = useArmament(before, "mjolnir");
    const events = combatStageEvents(before, after);
    expect(kinds(events)).toEqual(["armament:far", "hit:far"]);
    // 무구 모델(public/arms)을 띄우도록 무구 id를 함께 싣습니다.
    expect(events[0].ref).toBe("mjolnir");
    expect(events[0].slot).toBe(0);
  });

  // 턴 넘기기로 손이 비는 것은 "카드를 낸 것"이 아닙니다.
  it("턴을 넘겨 적에게 맞으면 사서가 맞는 연출이 나오고, 카드 연출은 나오지 않습니다", () => {
    const before = setup({ hand: ["quill"] });
    const after = endTurn(before);
    const events = combatStageEvents(before, after);
    expect(events.some((e) => e.kind === "card")).toBe(false);
    if (after.player.hp < before.player.hp) expect(kinds(events)).toContain("hit:near");
  });

  // 결정적: 복사본으로 견줘도 같은 결과
  it("같은 상태 변화는 몇 번을 비교해도 같은 연출입니다", () => {
    const before = setup({ hand: ["quill"] });
    const after = playCard(before, before.hand[0].uid, before.enemies[0].uid);
    expect(combatStageEvents(before, after)).toEqual(
      combatStageEvents(structuredClone(before), structuredClone(after)),
    );
  });

  // 앞뒤가 서로 다른 전투면(견줄 수 없음) 연출을 만들지 않습니다.
  it("다른 전투(적 수가 다름)와 비교하면 연출을 만들지 않습니다", () => {
    expect(combatStageEvents(setup({ enemies: 1 }), setup({ enemies: 2 }))).toEqual([]);
  });
});
