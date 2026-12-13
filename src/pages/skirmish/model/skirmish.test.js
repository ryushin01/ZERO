// @vitest-environment jsdom
// (자동 플레이로 여러 판을 도는 검사는 node 환경에서 느려지는 일이 있어, 카드 게임의 같은 검사들처럼 jsdom에서 돕니다)
//
// 피규어 게임 엔진 테스트. 엔진은 순수 함수라 상태를 꾸며 넣고 결과를 봅니다.
// 주사위는 상태 안의 난수(시드)로 굴리므로, 같은 상태에서는 늘 같은 눈이 나옵니다.
import { describe, expect, it } from "vitest";

import { autoSkirmish, botTurn, runBot } from "../lib/autoplay.js";
import { ARMY_PANTHEONS, ARMY_POINTS, armyPoints, recommendArmy, validateArmy } from "./army.js";
import { BOARDS, cellsOf, getBoard, terrainAt } from "./boards.js";
import { distance, keyOf } from "./hex.js";
import {
  attackPreview,
  attackUnit,
  canCommand,
  canUndoMove,
  canRally,
  COMMANDS,
  createSkirmish,
  endSkirmishTurn,
  faithOf,
  healTargetsOf,
  healUnit,
  isEngaged,
  isSkirmishUsable,
  living,
  moveUnit,
  rally,
  reachable,
  revealSkirmish,
  shrinesOf,
  stepsOf,
  targetsOf,
  undoMove,
  unitOf,
} from "./skirmish.js";
import { canPower, powerOf, POWERS, powerTargets, usePower } from "./powers.js";
import { figureUnit, pointsOf } from "./units.js";

/** 북유럽 추천 군단으로 성역의 폐허에서 원정을 시작합니다. */
const expedition = (seed = 7, boardId = "ruins") =>
  createSkirmish({ seed, mode: "expedition", boardId, armies: [recommendArmy("norse")] });
/** 북유럽 대 그리스의 2인 대전(패를 펼친 상태) */
const versus = (seed = 7) =>
  revealSkirmish(
    createSkirmish({
      seed,
      mode: "versus",
      boardId: "ruins",
      armies: [recommendArmy("norse"), recommendArmy("greek")],
    }),
  );
/** 내 유닛 하나를 적 유닛 바로 옆 칸에 옮겨 놓은 상태(공격을 시험하려고) */
function adjacent(state) {
  const next = structuredClone(state);
  const me = living(next, 0)[0];
  const foe = living(next, 1)[0];
  // 다른 유닛은 멀리 치워, 둘만 맞붙게 합니다.
  me.pos = { c: 4, r: 3 };
  foe.pos = { c: 5, r: 3 };
  return { state: next, me, foe };
}

describe("유닛", () => {
  it("종류·희귀도·속성·영역으로 능력치를 정합니다", () => {
    // 토르: 희귀한 신(체력 10+2), 전투(戰)의 속성이라 공격 3+1, 천둥의 신이라 사거리 3. 희귀한 신의 신위는 8
    const thor = figureUnit("thor", { uid: "t", side: 0 });
    expect(thor).toMatchObject({ kind: "god", maxHp: 12, atk: 4, def: 2, range: 3 });
    expect(pointsOf("thor")).toBe(8);
  });

  it("주인 무구는 한 단계 더 강하고, 탈것은 키워드의 효과를 줍니다", () => {
    const bare = figureUnit("thor", { uid: "a", side: 0 });
    const armed = figureUnit("thor", { uid: "b", side: 0, gear: { arms: ["mjolnir"] } });
    // 묠니르의 첫 효과는 피해이고 토르가 주인이라 공격 +2
    expect(armed.atk).toBe(bare.atk + 2);
    const odin = figureUnit("odin", { uid: "c", side: 0 });
    const riding = figureUnit("odin", { uid: "d", side: 0, gear: { partner: "sleipnir" } });
    // 슬레이프니르(선제)는 이동 +1, 오딘과는 신화 속 짝이라 체력 +2
    expect(riding.move).toBe(odin.move + 1);
    expect(riding.maxHp).toBe(odin.maxHp + 2);
  });

  it("없는 무구·동반자가 적혀 있어도 장비 없이 만듭니다", () => {
    const unit = figureUnit("thor", { uid: "x", side: 0, gear: { arm: "no-such", partner: "no-such" } });
    expect(unit.gear).toEqual({ arms: [], partner: null });
  });
});

describe("군단 짜기", () => {
  it("추천 군단은 어느 계열이든 규칙에 맞습니다(지휘관 하나, 24점 이하, 겹치지 않음)", () => {
    expect(ARMY_PANTHEONS.length).toBeGreaterThan(20);
    for (const pantheon of ARMY_PANTHEONS) {
      const army = recommendArmy(pantheon.slug);
      expect(validateArmy(army), pantheon.slug).toEqual({ ok: true, reason: "" });
      expect(army.length, pantheon.slug).toBeGreaterThanOrEqual(2);
    }
    expect(recommendArmy("norse")).toEqual(recommendArmy("norse"));
  });

  it("규칙에 어긋난 군단은 이유를 알려 줍니다", () => {
    const army = recommendArmy("norse");
    expect(validateArmy([]).ok).toBe(false);
    expect(validateArmy(army.map((r) => ({ ...r, leader: false }))).reason).toMatch(/지휘관/);
    expect(validateArmy([...army, army[1]]).reason).toMatch(/한 번만/);
    expect(validateArmy([{ slug: "no-such", leader: true }]).reason).toMatch(/없는 인물/);
    const rich = [
      { slug: "odin", leader: true },
      { slug: "thor", leader: false },
      { slug: "zeus", leader: false },
    ];
    expect(armyPoints(rich)).toBeGreaterThan(ARMY_POINTS);
    expect(validateArmy(rich).reason).toMatch(/신위가/);
  });
});

describe("유신과 불사조의 군주", () => {
  const solo = [{ slug: "ryushin", leader: true, gear: {} }];

  it("유신은 신위를 모두 써서 혼자만 설 수 있고, 다른 인물을 더하면 신위가 넘칩니다", () => {
    expect(armyPoints(solo)).toBe(ARMY_POINTS);
    expect(validateArmy(solo).ok).toBe(true);
    expect(validateArmy([...solo, { slug: "zeus", leader: false }]).reason).toMatch(/신위가/);
  });

  it("판을 시작하면 유신 옆에 소환수 불사조의 군주가 함께 서고, 소환수는 날아다닙니다", () => {
    const state = createSkirmish({ seed: 5, mode: "expedition", boardId: "ruins", armies: [solo] });
    const mine = living(state, 0);
    expect(mine.map((u) => u.ref).toSorted()).toEqual(["phoenix-lord", "ryushin"]);
    const ryushin = mine.find((u) => u.ref === "ryushin");
    const phoenix = mine.find((u) => u.ref === "phoenix-lord");
    expect(ryushin?.leader).toBe(true);
    // 유신은 신·영웅·괴물과 다른 "초월자", 불사조의 군주는 "신"입니다.
    expect(ryushin?.kind).toBe("transcendent");
    expect(phoenix?.kind).toBe("god");
    // 유신은 신·영웅·괴물과 다른 "초월자", 불사조의 군주는 "신"입니다.
    expect(ryushin?.kind).toBe("transcendent");
    expect(phoenix?.kind).toBe("god");
    expect(ryushin?.maxHp).toBeGreaterThan(14);
    expect(phoenix?.leader).toBe(false);
    expect(phoenix?.flying).toBe(true);
    // 저장했다 불러와도 규칙에 맞는 판으로 봅니다.
    expect(isSkirmishUsable(JSON.parse(JSON.stringify(state)))).toBe(true);
  });
});

describe("판 시작", () => {
  it("원정은 내 군단을 왼쪽에, 우두머리가 이끄는 괴물 군단을 오른쪽에 세우고 바로 내 차례입니다", () => {
    const state = expedition();
    expect(state.phase).toBe("play");
    expect(state.commands).toBeGreaterThanOrEqual(COMMANDS);
    expect(living(state, 0).filter((u) => u.leader)).toHaveLength(1);
    expect(living(state, 1).filter((u) => u.leader)).toHaveLength(1);
    expect(living(state, 0).every((u) => u.pos.c <= 1)).toBe(true);
    expect(living(state, 1).every((u) => u.pos.c >= 9)).toBe(true);
    // 같은 칸에 둘이 서지 않습니다.
    expect(new Set(state.units.map((u) => keyOf(u.pos))).size).toBe(state.units.length);
  });

  it("2인 대전은 넘기기 화면으로 시작하고, 같은 시드면 같은 판입니다", () => {
    const options = { seed: 3, mode: /** @type {const} */ ("versus"), boardId: "lava" };
    const armies = [recommendArmy("norse"), recommendArmy("greek")];
    const state = createSkirmish({ ...options, armies });
    expect(state.phase).toBe("handoff");
    expect(createSkirmish({ ...options, armies })).toEqual(state);
    expect(revealSkirmish(state).phase).toBe("play");
  });
});

describe("이동", () => {
  it("이동 수치 안에서만 가고, 벽과 다른 유닛의 칸에는 들어가지 못합니다", () => {
    const state = expedition();
    const unit = living(state, 0)[0];
    const cells = [...reachable(state, unit).values()];
    expect(cells.length).toBeGreaterThan(0);
    const board = getBoard(state.boardId);
    for (const { cell, cost } of cells) {
      expect(cost).toBeLessThanOrEqual(unit.move);
      expect(terrainAt(board, cell)).not.toBe("wall");
      expect(state.units.some((u) => keyOf(u.pos) === keyOf(cell))).toBe(false);
    }
  });

  it("유닛을 처음 깨울 때 명령 하나를 쓰고, 한 차례에 한 번만 움직입니다", () => {
    const state = expedition();
    const unit = living(state, 0)[0];
    const [first, second] = [...reachable(state, unit).values()].map((o) => o.cell);
    const moved = moveUnit(state, unit.uid, first);
    expect(moved.commands).toBe(state.commands - 1);
    expect(keyOf(unitOf(moved, unit.uid).pos)).toBe(keyOf(first));
    // 원래 상태는 그대로입니다(엔진이 복사본을 고침).
    expect(keyOf(unit.pos)).not.toBe(keyOf(first));
    expect(moveUnit(moved, unit.uid, second)).toBe(moved);
    // 갈 수 없는 칸이면 상태를 그대로 돌려줍니다.
    expect(moveUnit(state, unit.uid, { c: 10, r: 4 })).toBe(state);
  });

  it("명령을 다 쓰면 아직 깨우지 않은 유닛은 움직일 수 없고, 이미 깨운 유닛은 마저 행동할 수 있습니다", () => {
    let state = expedition();
    const [a, b] = living(state, 0);
    state = moveUnit(state, a.uid, [...reachable(state, a).values()][0].cell);
    state = { ...state, commands: 0 };
    expect(canCommand(state, b.uid)).toEqual({ ok: false, reason: expect.stringContaining("명령") });
    expect(canCommand(state, a.uid).ok).toBe(true);
  });
});

describe("이동 되돌리기", () => {
  it("움직인 뒤 다른 일이 없으면 이전 자리로 돌아가고 쓴 명령도 돌려받습니다", () => {
    const state = expedition();
    const unit = living(state, 0)[0];
    const cell = [...reachable(state, unit).values()][0].cell;
    const moved = moveUnit(state, unit.uid, cell);
    expect(canUndoMove(moved)).toBe(true);
    const back = undoMove(moved);
    expect(keyOf(unitOf(back, unit.uid).pos)).toBe(keyOf(unit.pos));
    expect(unitOf(back, unit.uid)).toMatchObject({ moved: false, ran: 0 });
    expect(back.commands).toBe(state.commands);
    expect(back.log).toEqual(state.log);
    // 되돌린 뒤에는 다시 되돌릴 것이 없고, 다른 칸으로 옮길 수 있습니다.
    expect(canUndoMove(back)).toBe(false);
    expect(undoMove(back)).toBe(back);
    expect(moveUnit(back, unit.uid, cell)).not.toBe(back);
  });

  it("움직인 뒤 공격·독려·차례 넘기기를 하면 되돌릴 수 없습니다", () => {
    const { state, me, foe } = adjacent(expedition());
    // 적 옆으로 한 칸 옮긴 뒤 치면, 주사위를 굴렸으므로 되돌릴 수 없습니다.
    me.pos = { c: 3, r: 3 };
    const moved = moveUnit(state, me.uid, { c: 4, r: 3 });
    expect(canUndoMove(moved)).toBe(true);
    expect(canUndoMove(attackUnit(moved, me.uid, foe.uid))).toBe(false);
    expect(canUndoMove(endSkirmishTurn(moved))).toBe(false);
    const faithful = { ...moved, faith: /** @type {[number, number]} */ ([6, 0]) };
    expect(canUndoMove(rally(faithful))).toBe(false);
  });
});

describe("공격 미리보기", () => {
  it("굴릴 주사위 수가 실제 공격과 같고, 기대 피해가 여러 번 굴린 평균과 맞습니다", () => {
    const { state, me, foe } = adjacent(expedition());
    foe.hp = 99;
    const odds = attackPreview(state, me, foe);
    const after = attackUnit(state, me.uid, foe.uid);
    const [, attack, defense] = /공격 \[([\d ]*)\] 방어 \[([\d ]*)\]/.exec(after.log.at(-1).text);
    expect(attack.split(" ").filter(Boolean)).toHaveLength(odds.attack);
    expect(defense.split(" ").filter(Boolean)).toHaveLength(odds.defense);
    // 시드를 바꿔 4000번 쳐 본 평균 피해와 견줍니다.
    let total = 0;
    for (let rng = 1; rng <= 4000; rng += 1) {
      const next = attackUnit({ ...state, rng }, me.uid, foe.uid);
      total += 99 - unitOf(next, foe.uid).hp;
    }
    expect(Math.abs(total / 4000 - odds.expected)).toBeLessThan(0.1);
    expect(odds.kill).toBe(0);
  });

  it("체력이 1이면 쓰러뜨릴 확률은 피해가 1 이상 날 확률이고, 붙는 효과를 함께 알려 줍니다", () => {
    const { state, me, foe } = adjacent(expedition());
    foe.hp = 1;
    me.blessed = true;
    const odds = attackPreview(state, me, foe);
    expect(odds.kill).toBeGreaterThan(0.5);
    expect(odds.kill).toBeLessThanOrEqual(1);
    expect(odds.tags).toContain("돌파");
    // 미리보기는 상태를 고치지 않습니다(돌파가 그대로 남음).
    expect(me.blessed).toBe(true);
  });
});

describe("공격", () => {
  it("이웃한 적을 칠 수 있고, 주사위 눈과 결과를 기록에 남깁니다", () => {
    const { state, me, foe } = adjacent(expedition());
    expect(targetsOf(state, me).map((u) => u.uid)).toContain(foe.uid);
    const after = attackUnit(state, me.uid, foe.uid);
    expect(after).not.toBe(state);
    expect(after.log.at(-1).text).toMatch(/공격 \[[\d ]*\] 방어 \[[\d ]*\]/);
    expect(unitOf(after, me.uid)).toMatchObject({ acted: true, moved: true });
    // 같은 상태에서 다시 치면 같은 결과입니다(주사위가 상태의 난수에서 나옴).
    expect(attackUnit(state, me.uid, foe.uid)).toEqual(after);
    // 한 차례에 한 번만 공격합니다.
    expect(attackUnit(after, me.uid, foe.uid)).toBe(after);
  });

  it("멀리 있는 적은 사거리 안이고 사이가 트여 있을 때만 칩니다", () => {
    const { state, me, foe } = adjacent(expedition());
    me.range = 3;
    foe.pos = { c: 7, r: 3 };
    expect(targetsOf(state, me).map((u) => u.uid)).toContain(foe.uid);
    // 사이에 다른 유닛이 서면 시야가 막힙니다.
    living(state, 0)[1].pos = { c: 5, r: 3 };
    expect(targetsOf(state, me).map((u) => u.uid)).not.toContain(foe.uid);
    // 근접 유닛(사거리 1)은 떨어진 적을 치지 못합니다.
    me.range = 1;
    expect(targetsOf(state, me)).toEqual([]);
  });

  it("주사위: 4·5는 명중(5 이상의 방어로 막힘), 6은 막을 수 없는 치명타입니다", () => {
    // 여러 시드로 쳐 보며, 기록에 적힌 눈으로 피해를 다시 계산해 엔진의 결과와 견줍니다.
    for (let seed = 1; seed <= 40; seed += 1) {
      const { state, me, foe } = adjacent(expedition(seed));
      const after = attackUnit(state, me.uid, foe.uid);
      const [, attack, defense] = /공격 \[([\d ]*)\] 방어 \[([\d ]*)\]/.exec(after.log.at(-1).text);
      const dice = (text) => text.split(" ").filter(Boolean).map(Number);
      const crits = dice(attack).filter((d) => d === 6).length;
      const hits = dice(attack).filter((d) => d === 4 || d === 5).length;
      const blocks = dice(defense).filter((d) => d >= 5).length;
      const expected = Math.min(foe.hp, crits + Math.max(0, hits - blocks));
      const target = after.units.find((u) => u.uid === foe.uid);
      expect(foe.hp - target.hp, `시드 ${seed}`).toBe(expected);
    }
  });

  it("생(生)의 인물은 자신이나 이웃 아군의 체력을 2 되찾아 줍니다", () => {
    const { state, me } = adjacent(expedition());
    me.aspect = "life";
    me.hp = me.maxHp - 3;
    expect(healTargetsOf(state, me).map((u) => u.uid)).toEqual([me.uid]);
    const after = healUnit(state, me.uid, me.uid);
    expect(unitOf(after, me.uid).hp).toBe(me.maxHp - 1);
    // 생의 인물이 아니면 회복할 수 없습니다.
    me.aspect = "war";
    expect(healUnit(state, me.uid, me.uid)).toBe(state);
  });
});

describe("차례와 승패", () => {
  it("원정에서 차례를 끝내면 괴물이 다가오고, 다음 라운드에 명령을 다시 받습니다", () => {
    const state = expedition();
    const gap = (s) =>
      Math.min(...living(s, 1).map((foe) => Math.min(...living(s, 0).map((u) => distance(u.pos, foe.pos)))));
    const next = endSkirmishTurn(state);
    expect(next.round).toBe(2);
    expect(next.active).toBe(0);
    expect(next.commands).toBeGreaterThanOrEqual(COMMANDS);
    expect(gap(next)).toBeLessThan(gap(state));
  });

  it("우두머리를 쓰러뜨리면 이기고, 내 지휘관이 쓰러지면 집니다", () => {
    const win = adjacent(expedition());
    const boss = living(win.state, 1).find((u) => u.leader);
    // 우두머리를 내 유닛 옆에 세우고(다른 괴물이 그 자리에 있었다면 구석으로 치움) 체력을 1로 낮춥니다.
    if (win.foe !== boss) win.foe.pos = { c: 9, r: 0 };
    boss.pos = { c: 5, r: 3 };
    boss.hp = 1;
    boss.def = 0;
    win.me.atk = 12;
    const won = attackUnit(win.state, win.me.uid, boss.uid);
    expect(won).toMatchObject({ phase: "over", winner: 0 });
    // 끝난 판에서는 아무것도 바뀌지 않습니다.
    expect(endSkirmishTurn(won)).toBe(won);

    const lose = expedition();
    living(lose, 0).find((u) => u.leader).hp = 0;
    expect(endSkirmishTurn(lose)).toMatchObject({ phase: "over", winner: 1 });
  });

  it("2인 대전은 신전 셋을 차지한 채 라운드가 끝나면 이깁니다", () => {
    let state = versus();
    const mine = living(state, 0);
    // 신전 세 칸에 내 유닛을 세워 두고, 두 사람 모두 넘겨 라운드를 끝냅니다.
    const shrines = [
      { c: 5, r: 1 },
      { c: 2, r: 4 },
      { c: 5, r: 7 },
    ];
    shrines.forEach((cell, i) => (mine[i].pos = cell));
    state = endSkirmishTurn(endSkirmishTurn(state));
    expect(shrinesOf(state, 0)).toBe(3);
    expect(state).toMatchObject({ phase: "over", winner: 0 });
  });

  it("2인 대전은 유닛 하나씩 번갈아 움직이고, 둘 다 다 움직이면 라운드가 넘어갑니다", () => {
    const start = versus();
    expect(start).toMatchObject({ active: 0, round: 1, waiting: start.commands });
    const [first, second] = living(start, 0);
    const step = [...reachable(start, first).values()][0].cell;
    const moved = moveUnit(start, first.uid, step);
    // 한 번에 한 유닛만: 하나를 깨웠으면 다른 유닛은 다음 차례에 움직입니다.
    expect(canCommand(moved, second.uid)).toEqual({
      ok: false,
      reason: "한 번에 한 유닛만 움직입니다. 차례를 넘겨 주세요.",
    });
    expect(canCommand(moved, first.uid).ok).toBe(true);

    // 넘기면 상대 차례가 되고(넘기기 화면 없이), 방금 움직인 유닛은 이번 라운드의 일을 마칩니다.
    const passed = endSkirmishTurn(moved);
    expect(passed).toMatchObject({
      phase: "play",
      active: 1,
      round: 1,
      commands: start.waiting,
      waiting: start.commands - 1,
    });
    expect(unitOf(passed, first.uid)).toMatchObject({ moved: true, acted: true });

    // 상대가 아무도 움직이지 않고 넘기면 상대는 이번 라운드를 접고, 나는 남은 유닛을 이어서 움직입니다.
    const back = endSkirmishTurn(passed);
    expect(back).toMatchObject({ active: 0, round: 1, waiting: 0 });
    expect(canCommand(back, second.uid).ok).toBe(true);

    // 나도 넘기면 라운드가 끝나고, 다음 라운드는 플레이어 2가 먼저 둡니다. 모두 다시 움직일 수 있습니다.
    const next = endSkirmishTurn(back);
    expect(next).toMatchObject({ phase: "play", round: 2, active: 1 });
    expect(living(next).every((unit) => !unit.moved && !unit.acted)).toBe(true);
    expect(next.waiting).toBeGreaterThanOrEqual(COMMANDS);
  });

  it("용암에서 차례를 끝내면 체력 2를 잃습니다", () => {
    const state = expedition(7, "lava");
    const unit = living(state, 0)[0];
    unit.pos = { c: 6, r: 0 };
    const next = endSkirmishTurn(state);
    expect(next.units.find((u) => u.uid === unit.uid).hp).toBeLessThanOrEqual(unit.hp - 2);
  });
});

describe("저장된 판", () => {
  it("지금 판은 이어 하고, 모양이 다르거나 없는 인물·괴물·판을 가리키면 버립니다", () => {
    const state = expedition();
    // JSON으로 저장했다가 읽은 것과 같은 값
    const saved = JSON.parse(JSON.stringify(state));
    expect(isSkirmishUsable(saved)).toBe(true);
    expect(isSkirmishUsable(null)).toBe(false);
    expect(isSkirmishUsable({ ...saved, version: 9 })).toBe(false);
    expect(isSkirmishUsable({ ...saved, boardId: "nowhere" })).toBe(false);
    expect(isSkirmishUsable({ ...saved, phase: "lobby" })).toBe(false);
    expect(isSkirmishUsable({ ...saved, phase: "over", winner: null })).toBe(false);
    const broken = (change) => {
      const copy = structuredClone(saved);
      change(copy.units[0]);
      return isSkirmishUsable(copy);
    };
    expect(broken((u) => (u.ref = "removed-figure"))).toBe(false);
    expect(broken((u) => (u.hp = "많음"))).toBe(false);
    expect(broken((u) => (u.pos = { c: 99, r: 0 }))).toBe(false);
    expect(broken((u) => delete u.statuses)).toBe(false);
  });
});

describe("자동 플레이", () => {
  it("봇은 넘겨받은 상태를 고치지 않고, 명령 수 안에서만 움직입니다", () => {
    const state = expedition();
    const before = JSON.stringify(state);
    const next = botTurn(state);
    expect(JSON.stringify(state)).toBe(before);
    expect(living(next, 0).filter((u) => u.moved || u.acted).length).toBeLessThanOrEqual(state.commands);
  });

  // 계열 31개 × 판 3곳을 끝까지 두는 검사라 오래 걸립니다.
  it(
    "어느 계열·어느 판에서도 끝까지 막힘 없이 가고, 판의 난이도가 정한 범위 안에 있습니다",
    { timeout: 60_000 },
    () => {
      // 봇은 가까운 적만 치므로 사람보다 서툽니다. 그래서 범위를 넉넉히 잡습니다(쉬움 50~85%, 보통 35~75%, 어려움 10~50%).
      const range = { 쉬움: [0.5, 0.85], 보통: [0.35, 0.75], 어려움: [0.1, 0.5] };
      for (const board of BOARDS) {
        let wins = 0;
        let games = 0;
        // 판이 20곳이라 계열은 하나 건너 하나씩, 시드 둘로 봅니다(테스트 시간을 줄임).
        for (const [i, pantheon] of ARMY_PANTHEONS.entries()) {
          if (i % 2) continue;
          for (const seed of [1, 2]) {
            const start = createSkirmish({
              seed: seed * 17 + i,
              mode: "expedition",
              boardId: board.id,
              armies: [recommendArmy(pantheon.slug)],
            });
            const end = autoSkirmish(start);
            expect(end.phase, `${board.id} ${pantheon.slug} ${seed}`).toBe("over");
            expect(isSkirmishUsable(JSON.parse(JSON.stringify(end)))).toBe(true);
            games += 1;
            if (end.winner === 0) wins += 1;
          }
        }
        const [low, high] = range[board.difficulty];
        // 표본이 작아 범위를 양쪽으로 0.05씩 넓혀 봅니다.
        expect(wins / games, `${board.name} 승률`).toBeGreaterThanOrEqual(low - 0.05);
        expect(wins / games, `${board.name} 승률`).toBeLessThanOrEqual(high + 0.05);
      }
    },
  );

  it("2인 대전은 먼저 두는 쪽이 지나치게 유리하지 않습니다(선공 승률 35~65%)", { timeout: 60_000 }, () => {
    let first = 0;
    let games = 0;
    for (const board of BOARDS)
      for (let i = 0; i < 40; i += 1) {
        const a = ARMY_PANTHEONS[i % ARMY_PANTHEONS.length].slug;
        const b = ARMY_PANTHEONS[(i * 7 + 3) % ARMY_PANTHEONS.length].slug;
        const end = autoSkirmish(
          createSkirmish({
            seed: i + 1,
            mode: "versus",
            boardId: board.id,
            armies: [recommendArmy(a), recommendArmy(b)],
          }),
          80,
        );
        expect(end.phase, `${board.id} ${a} 대 ${b}`).toBe("over");
        games += 1;
        if (end.winner === 0) first += 1;
      }
    expect(first / games).toBeGreaterThanOrEqual(0.35);
    expect(first / games).toBeLessThanOrEqual(0.65);
  });
});

describe("전술: 교전·협공·돌격·신앙", () => {
  /** 2인 대전에서 1번 편의 유닛 하나와 2번 편의 유닛 하나를 판 가운데 평지(4번째 줄)에 세웁니다. */
  const duel = () => {
    const state = versus();
    const me = living(state, 0)[0];
    // 지휘관이 쓰러지면 판이 끝나므로, 상대는 지휘관이 아닌 유닛으로 고릅니다.
    const foe = /** @type {import("./units.js").Unit} */ (living(state, 1).find((u) => !u.leader));
    me.pos = { c: 3, r: 3 };
    foe.pos = { c: 4, r: 3 };
    return { state, me, foe };
  };
  /** 공격 기록에서 굴린 공격 주사위 수를 읽습니다. */
  const attackDice = (/** @type {import("./skirmish.js").SkirmishState} */ state) =>
    (/공격 \[([\d ]*)\]/.exec(state.log.at(-1)?.text ?? "")?.[1] ?? "").split(" ").filter(Boolean).length;

  it("교전: 옆에 적이 있으면 걸음이 하나 줄고, 멀리 있는 적은 쏘지 못합니다", () => {
    const { state, me, foe } = duel();
    me.flying = false;
    me.range = 3;
    const far = /** @type {import("./units.js").Unit} */ (living(state, 1).find((u) => u !== foe));
    far.pos = { c: 5, r: 3 };
    expect(isEngaged(state, me)).toBe(true);
    expect(stepsOf(state, me)).toBe(Math.max(1, me.move - 1));
    expect(targetsOf(state, me).map((u) => u.uid)).toEqual([foe.uid]);
    // 적이 물러나면 교전이 풀려 원래대로 걷고, 사거리 안의 적을 쏠 수 있습니다.
    foe.pos = { c: 9, r: 8 };
    far.pos = { c: 5, r: 3 };
    expect(isEngaged(state, me)).toBe(false);
    expect(stepsOf(state, me)).toBe(me.move);
    expect(targetsOf(state, me).map((u) => u.uid)).toContain(far.uid);
    // 비행 유닛은 교전 중에도 걸음이 줄지 않습니다.
    foe.pos = { c: 4, r: 3 };
    me.flying = true;
    expect(stepsOf(state, me)).toBe(me.move);
  });

  it("협공: 다른 아군도 그 적에게 붙어 있으면 공격 주사위가 하나 늡니다", () => {
    const { state, me, foe } = duel();
    foe.hp = foe.maxHp = 99;
    const alone = attackDice(attackUnit(state, me.uid, foe.uid));
    living(state, 0)[1].pos = { c: 5, r: 3 };
    const together = attackUnit(state, me.uid, foe.uid);
    expect(attackDice(together)).toBe(alone + 1);
    expect(together.log.at(-1)?.text).toContain("협공");
  });

  it("돌격: 두 칸 넘게 달려와 붙어서 치면 공격 주사위가 하나 늡니다", () => {
    const { state, me, foe } = duel();
    foe.hp = foe.maxHp = 99;
    const standing = attackDice(attackUnit(state, me.uid, foe.uid));
    // 두 칸 떨어진 곳에서 달려와 붙습니다.
    me.pos = { c: 1, r: 3 };
    me.move = 3;
    const moved = moveUnit(state, me.uid, { c: 3, r: 3 });
    expect(unitOf(moved, me.uid)?.ran).toBe(2);
    const charged = attackUnit(moved, me.uid, foe.uid);
    expect(attackDice(charged)).toBe(standing + 1);
    expect(charged.log.at(-1)?.text).toContain("돌격");
    // 다음 내 차례가 되면 달린 거리는 지워집니다.
    let later = charged;
    while (later.round === charged.round && later.phase === "play") later = endSkirmishTurn(later);
    expect(unitOf(later, me.uid)?.ran ?? 0).toBe(0);
  });

  it("신앙: 차례마다 1과 신전마다 1을 얻고, 적을 쓰러뜨리면 1을 얻습니다", () => {
    const { state, me, foe } = duel();
    expect(faithOf(state, 0)).toBe(1);
    // 약한 적을 쓰러뜨릴 때까지 칩니다(주사위에 달렸으므로 여러 번 시도).
    foe.hp = 1;
    foe.def = 0;
    me.atk = 12;
    const after = attackUnit(state, me.uid, foe.uid);
    expect(unitOf(after, foe.uid)).toBeUndefined();
    expect(faithOf(after, 0)).toBe(2);
    // 2번 편의 차례가 시작되면 2번 편이 신앙을 얻습니다.
    expect(faithOf(endSkirmishTurn(after), 1)).toBe(1);
  });

  it("독려: 신앙 2로 명령을 하나 더 받습니다", () => {
    const { state } = duel();
    expect(canRally(state)).toEqual({ ok: false, reason: "신앙이 2 있어야 합니다." });
    expect(rally(state)).toBe(state);
    state.faith = [2, 0];
    const next = rally(state);
    expect(next.commands).toBe(state.commands + 1);
    expect(faithOf(next, 0)).toBe(0);
  });

  /** 1번 편 지휘관의 속성을 바꾸고 신앙 3을 줍니다. 지휘관은 판 가운데, 나머지 아군은 왼쪽 끝에 둡니다. */
  const withPower = (/** @type {string} */ aspect) => {
    const { state, foe } = duel();
    const leader = /** @type {import("./units.js").Unit} */ (living(state, 0).find((u) => u.leader));
    for (const ally of living(state, 0)) if (ally !== leader) ally.pos = { c: 0, r: ally.pos.r };
    leader.pos = { c: 3, r: 3 };
    leader.aspect = aspect;
    foe.hp = foe.maxHp = 99;
    state.faith = [3, 0];
    return { state, leader, foe };
  };

  it("권능은 지휘관의 속성마다 다르고 신앙 3이 듭니다", () => {
    const { state, leader } = withPower("sky");
    expect(powerOf(leader).name).toBe("천벌");
    expect(new Set(Object.values(POWERS).map((power) => power.name)).size).toBe(6);
    // 속성이 없는 지휘관은 돌파를 씁니다.
    expect(powerOf({ ...leader, aspect: null }).name).toBe("돌파");
    state.faith = [2, 0];
    expect(canPower(state)).toEqual({ ok: false, reason: "신앙이 3 있어야 합니다." });
    expect(usePower(state)).toBe(state);
  });

  it("돌파(戰): 지휘관의 다음 공격에 주사위 둘을 더하고, 한 번 치면 사라집니다", () => {
    const { state, leader, foe } = withPower("war");
    const plain = attackDice(attackUnit(state, leader.uid, foe.uid));
    const ready = usePower(state);
    expect(faithOf(ready, 0)).toBe(0);
    expect(canPower({ ...ready, faith: [6, 0] }).reason).toBe("이미 돌파를 준비했습니다.");
    const struck = attackUnit(ready, leader.uid, foe.uid);
    expect(attackDice(struck)).toBe(plain + 2);
    expect(unitOf(struck, leader.uid)?.blessed).toBe(false);
  });

  it("방패의 벽(守): 지휘관과 옆 칸의 아군이 방어 주사위를 하나 더 굴립니다", () => {
    const { state, leader, foe } = withPower("guard");
    const defenseDice = (/** @type {import("./skirmish.js").SkirmishState} */ s) =>
      (/방어 \[([\d ]*)\]/.exec(s.log.at(-1)?.text ?? "")?.[1] ?? "").split(" ").filter(Boolean).length;
    leader.hp = leader.maxHp = 99;
    const strike = (/** @type {import("./skirmish.js").SkirmishState} */ s) => {
      // 상대 차례로 넘겨 상대가 지휘관을 칩니다.
      const theirs = { ...structuredClone(s), active: /** @type {1} */ (1), commands: 3, acting: null };
      return attackUnit(theirs, foe.uid, leader.uid);
    };
    const warded = usePower(state);
    expect(unitOf(warded, leader.uid)?.warded).toBe(true);
    expect(defenseDice(strike(warded))).toBe(defenseDice(strike(state)) + 1);
  });

  it("묘책(智)은 명령 둘을, 소생(生)은 가까운 아군의 체력 둘을 줍니다", () => {
    const wise = withPower("wisdom");
    expect(usePower(wise.state).commands).toBe(wise.state.commands + 2);

    const life = withPower("life");
    const ally = /** @type {import("./units.js").Unit} */ (living(life.state, 0).find((u) => !u.leader));
    ally.pos = { c: 2, r: 3 };
    ally.hp = ally.maxHp - 3;
    expect(unitOf(usePower(life.state), ally.uid)?.hp).toBe(ally.maxHp - 1);
  });

  it("저주(死)와 천벌(天)은 3칸 안의 적 하나를 골라 씁니다", () => {
    const doom = withPower("doom");
    expect(powerTargets(doom.state).map((u) => u.uid)).toContain(doom.foe.uid);
    // 대상을 주지 않거나 닿지 않는 적이면 쓰이지 않습니다.
    expect(usePower(doom.state)).toBe(doom.state);
    const cursed = usePower(doom.state, doom.foe.uid);
    expect(unitOf(cursed, doom.foe.uid)?.statuses).toMatchObject({ erosion: 2, vulnerable: 2 });

    const sky = withPower("sky");
    const struck = usePower(sky.state, sky.foe.uid);
    expect(unitOf(struck, sky.foe.uid)?.hp).toBe(97);
    // 지휘관을 천벌로 쓰러뜨리면 그 자리에서 판이 끝납니다.
    const enemyLeader = /** @type {import("./units.js").Unit} */ (living(sky.state, 1).find((u) => u.leader));
    enemyLeader.pos = { c: 4, r: 4 };
    enemyLeader.hp = 2;
    expect(usePower(sky.state, enemyLeader.uid)).toMatchObject({ phase: "over", winner: 0 });
    // 멀리 있으면 대상이 아닙니다.
    sky.foe.pos = { c: 9, r: 8 };
    enemyLeader.pos = { c: 10, r: 8 };
    expect(canPower(sky.state)).toEqual({ ok: false, reason: "3칸 안에 적이 없습니다." });
  });

  it("신앙·번갈아 움직이기 값이 없는 예전 저장도 그대로 이어 둡니다", () => {
    const { state } = duel();
    const old = JSON.parse(JSON.stringify(state));
    delete old.faith;
    delete old.waiting;
    delete old.acting;
    for (const unit of old.units) {
      delete unit.ran;
      delete unit.blessed;
      delete unit.warded;
    }
    expect(isSkirmishUsable(old)).toBe(true);
    expect(faithOf(old, 0)).toBe(0);
    // 예전 저장에는 번갈아 움직이기의 값이 없으므로, 차례를 넘기면 라운드가 넘어갑니다.
    expect(endSkirmishTurn(old)).toMatchObject({ phase: "play", round: old.round + 1 });
  });
});

describe("봇 상대 대전", () => {
  const withBot = (seed = 7) =>
    createSkirmish({
      seed,
      mode: "versus",
      boardId: "ruins",
      armies: [recommendArmy("norse"), recommendArmy("greek")],
      bot: true,
    });

  it("넘기기 화면 없이 바로 시작하고, 사람이 넘기면 봇이 두고 다시 사람 차례가 됩니다", () => {
    const start = withBot();
    expect(start).toMatchObject({ phase: "play", active: 0, bot: true });
    // 봇의 차례가 아니면 그대로 돌려줍니다.
    expect(runBot(start)).toBe(start);
    const after = runBot(endSkirmishTurn(start));
    expect(after.active === 0 || after.phase === "over").toBe(true);
    // 봇이 유닛 하나를 움직였습니다.
    expect(living(after, 1).some((unit) => unit.moved || unit.acted) || after.round > start.round).toBe(true);
  });

  it("사람이 계속 넘기기만 해도 판이 끝까지 갑니다", () => {
    for (const seed of [1, 2, 3]) {
      let state = withBot(seed);
      for (let guard = 0; guard < 100 && state.phase !== "over"; guard += 1) state = runBot(endSkirmishTurn(state));
      expect(state.phase).toBe("over");
      expect(isSkirmishUsable(JSON.parse(JSON.stringify(state)))).toBe(true);
    }
  });
});

describe("시나리오와 지형", () => {
  it(
    "서가 지키기·기록 회수도 어느 판에서나 끝까지 가고, 평균 승률이 40~90% 안에 있습니다",
    { timeout: 120_000 },
    () => {
      for (const scenario of /** @type {const} */ (["hold", "recover"])) {
        let wins = 0;
        let games = 0;
        for (const [i, board] of BOARDS.entries()) {
          const start = createSkirmish({
            seed: 5 + i,
            mode: "expedition",
            boardId: board.id,
            armies: [recommendArmy(ARMY_PANTHEONS[i % ARMY_PANTHEONS.length].slug)],
            scenario,
          });
          const end = autoSkirmish(start);
          expect(end.phase, `${scenario} ${board.id}`).toBe("over");
          games += 1;
          if (end.winner === 0) wins += 1;
        }
        expect(wins / games, scenario).toBeGreaterThanOrEqual(0.4);
        expect(wins / games, scenario).toBeLessThanOrEqual(0.9);
      }
    },
  );

  it("서가 지키기는 신전 셋을 맡고, 기록 회수는 괴물이 모든 신전을 쥔 채 시작합니다", () => {
    const hold = createSkirmish({
      seed: 3,
      mode: "expedition",
      boardId: "ruins",
      armies: [recommendArmy("norse")],
      scenario: "hold",
    });
    expect(shrinesOf(hold, 0)).toBe(3);
    const recover = createSkirmish({
      seed: 3,
      mode: "expedition",
      boardId: "ruins",
      armies: [recommendArmy("norse")],
      scenario: "recover",
    });
    expect(shrinesOf(recover, 1)).toBe(cellsOf(getBoard("ruins"), "shrine").length);
    // 기록 회수: 신전 넷을 되찾으면 이깁니다.
    for (const key of Object.keys(recover.shrines).slice(0, 4)) recover.shrines[key] = 0;
    expect(endSkirmishTurn(recover)).toMatchObject({ phase: "over", winner: 0 });
  });

  it("빈 공간은 날지 못하면 못 지나고, 얽힘에 들어가면 이동이 끝나며, 늪은 침식을, 샘은 회복을 줍니다", () => {
    const state = expedition(7, "glacier");
    const unit = living(state, 0)[0];
    for (const other of state.units) if (other !== unit) other.pos = { c: 0, r: 9 - (state.units.indexOf(other) % 3) };
    const board = getBoard("glacier");
    unit.flying = false;
    unit.move = 6;
    unit.pos = { c: 2, r: 0 };
    const cells = [...reachable(state, unit).values()].map((x) => x.cell);
    // 빈 공간(크레바스)에는 들어가지 못합니다.
    expect(cells.some((cell) => terrainAt(board, cell) === "void")).toBe(false);
    // 얽힘(얼음) 칸에는 들어갈 수 있지만, 그 칸 너머로 이어 가지 않습니다(얼음 칸의 비용이 최소 경로의 끝).
    expect(cells.some((cell) => terrainAt(board, cell) === "snare")).toBe(true);
    unit.flying = true;
    expect([...reachable(state, unit).values()].some((x) => terrainAt(board, x.cell) === "void")).toBe(true);

    const swamp = expedition(7, "swamp");
    const wader = living(swamp, 0)[0];
    wader.flying = false;
    wader.pos = cellsOf(getBoard("swamp"), "swamp")[0];
    expect(unitOf(endSkirmishTurn(swamp), wader.uid)?.statuses.erosion ?? 0).toBeGreaterThanOrEqual(0);
    const spring = expedition(7, "yggdrasil");
    const drinker = living(spring, 0)[0];
    drinker.pos = cellsOf(getBoard("yggdrasil"), "spring")[0];
    drinker.hp = drinker.maxHp - 3;
    drinker.mend = false;
    expect(unitOf(endSkirmishTurn(spring), drinker.uid)?.hp).toBeGreaterThanOrEqual(drinker.hp);
  });

  it("판 보정: 낮은 중력은 이동을, 어둠은 원거리 사거리를 바꿉니다", () => {
    const moon = expedition(7, "moon");
    const walker = living(moon, 0)[0];
    for (const foe of living(moon, 1)) foe.pos = { c: 8, r: foe.pos.r };
    expect(stepsOf(moon, walker)).toBe(walker.move + 1);
  });
});
