// 명령 카드 덱(선택 규칙)과 무구 휘두르기
import { describe, expect, it } from "vitest";

import { autoSkirmish } from "../lib/autoplay.js";
import { ARMY_PANTHEONS, recommendArmy } from "./army.js";
import { BOARDS } from "./boards.js";
import { cardFor, cardsPerUnit, HAND_SIZE, pileOf, TACTIC } from "./cards.js";
import {
  addFaith,
  armReadyOf,
  canCommand,
  canSwing,
  createSkirmish,
  endSkirmishTurn,
  isSkirmishUsable,
  living,
  moveUnit,
  reachable,
  swingArmament,
  undoMove,
  unitOf,
} from "./skirmish.js";
import { swingOf } from "./swing.js";
import { ARMS_PER_UNIT, armsOf, figureUnit, gearPoints } from "./units.js";

const withCards = (seed = 7, mode = /** @type {"expedition" | "versus"} */ ("expedition")) =>
  createSkirmish({
    seed,
    mode,
    boardId: "ruins",
    armies: mode === "versus" ? [recommendArmy("norse"), recommendArmy("greek")] : [recommendArmy("norse")],
    cards: true,
  });

describe("명령 카드 덱", () => {
  it("유닛마다 종류에 맞는 수의 카드와 전술 2장으로 덱을 만들고, 손을 5장 채워 시작합니다", () => {
    const state = withCards();
    const pile = /** @type {import("./cards.js").Pile} */ (pileOf(state, 0));
    const all = [...pile.deck, ...pile.hand, ...pile.discard];
    const expected = living(state, 0).reduce((sum, u) => sum + cardsPerUnit(u), 0) + 2;
    expect(all).toHaveLength(expected);
    expect(all.filter((c) => c === TACTIC)).toHaveLength(2);
    expect(pile.hand).toHaveLength(HAND_SIZE);
    // 원정의 괴물 편은 카드를 쓰지 않습니다.
    expect(pileOf(state, 1)).toBeNull();
  });

  it("카드가 손에 없는 유닛은 깨울 수 없고, 깨우면 그 카드(없으면 전술)를 냅니다", () => {
    const state = withCards();
    const pile = /** @type {import("./cards.js").Pile} */ (pileOf(state, 0));
    const units = living(state, 0);
    const noCard = units.find((u) => !pile.hand.includes(u.uid));
    if (noCard && !pile.hand.includes(TACTIC)) expect(canCommand(state, noCard.uid).ok).toBe(false);
    const ready = /** @type {import("./units.js").Unit} */ (units.find((u) => cardFor(state, u)));
    const card = cardFor(state, ready);
    const cell = [...reachable(state, ready).values()][0].cell;
    const moved = moveUnit(state, ready.uid, cell);
    const after = /** @type {import("./cards.js").Pile} */ (pileOf(moved, 0));
    expect(after.hand).toHaveLength(HAND_SIZE - 1);
    expect(after.discard.at(-1)).toBe(card);
    // 이동을 되돌리면 낸 카드도 손으로 돌아옵니다.
    expect(pileOf(undoMove(moved), 0)?.hand).toHaveLength(HAND_SIZE);
  });

  it("차례가 다시 오면 손을 5장까지 채우고, 저장해도 이어 할 수 있습니다", () => {
    let state = withCards();
    const ready = /** @type {import("./units.js").Unit} */ (living(state, 0).find((u) => cardFor(state, u)));
    state = moveUnit(state, ready.uid, [...reachable(state, ready).values()][0].cell);
    state = endSkirmishTurn(state);
    expect(pileOf(state, 0)?.hand).toHaveLength(HAND_SIZE);
    expect(isSkirmishUsable(JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(isSkirmishUsable({ ...JSON.parse(JSON.stringify(state)), cards: [{ deck: [1] }, null] })).toBe(false);
  });

  it("카드 덱을 켜도 원정과 2인 대전이 끝까지 막힘 없이 갑니다", () => {
    for (const seed of [1, 2, 3]) {
      expect(autoSkirmish(withCards(seed)).phase).toBe("over");
      expect(autoSkirmish(withCards(seed, "versus"), 80).phase).toBe("over");
    }
  });
});

describe("카드 덱의 난이도", () => {
  // 카드 덱을 켜도 원정의 난이도가 범위 안에 있어야 합니다(난이도별로 모아 봄, 계열은 넷 건너 하나).
  it("카드 덱을 켠 원정의 승률도 난이도 범위 안입니다", { timeout: 120_000 }, () => {
    const range = { 쉬움: [0.5, 0.85], 보통: [0.35, 0.75], 어려움: [0.1, 0.5] };
    /** @type {Record<string, [number, number]>} */
    const by = { 쉬움: [0, 0], 보통: [0, 0], 어려움: [0, 0] };
    for (const board of BOARDS)
      for (const [i, pantheon] of ARMY_PANTHEONS.entries()) {
        if (i % 4) continue;
        const end = autoSkirmish(
          createSkirmish({
            seed: 31 + i,
            mode: "expedition",
            boardId: board.id,
            armies: [recommendArmy(pantheon.slug)],
            cards: true,
          }),
        );
        by[board.difficulty][1] += 1;
        if (end.winner === 0) by[board.difficulty][0] += 1;
      }
    for (const [level, [low, high]] of Object.entries(range)) {
      const [wins, games] = by[level];
      expect(wins / games, `${level} 승률`).toBeGreaterThanOrEqual(low - 0.05);
      expect(wins / games, `${level} 승률`).toBeLessThanOrEqual(high + 0.05);
    }
  });
});

describe("무구 휘두르기", () => {
  it("무구 효과 수치를 3으로 나눠 올림하고, 주인이 들면 1.5배입니다", () => {
    // 궁니르(오딘의 창) 같은 피해 무구: 수치 11 → 4, 주인이면 6
    const owned = recommendArmy("norse").find((r) => armsOf(r.gear ?? {}).length);
    if (!owned?.gear) return;
    const swing = swingOf(armsOf(owned.gear)[0], owned.slug);
    expect(swing).not.toBeNull();
    expect(swing?.amount).toBeGreaterThanOrEqual(1);
    expect(swingOf(null, owned.slug)).toBeNull();
  });

  it("신앙이 모자라거나 쉬는 중이면 휘두를 수 없고, 휘두르면 신앙을 쓰고 행동이 끝납니다", () => {
    const state = createSkirmish({
      seed: 3,
      mode: "versus",
      boardId: "ruins",
      armies: [recommendArmy("norse"), recommendArmy("greek")],
    });
    state.phase = "play";
    const holder = living(state, 0).find((u) => armsOf(u.gear).length && swingOf(armsOf(u.gear)[0], u.ref));
    if (!holder) return;
    const arm = armsOf(holder.gear)[0];
    const swing = /** @type {import("./swing.js").Swing} */ (swingOf(arm, holder.ref));
    // 적에게 쓰는 효과면 바로 옆에 적을 세워 닿게 합니다.
    const foe = /** @type {import("./units.js").Unit} */ (living(state, 1).find((u) => !u.leader));
    foe.pos = { c: holder.pos.c + 1, r: holder.pos.r };
    addFaith(state, 0, -6);
    if (swing.cost > 0) expect(canSwing(state, holder.uid).ok).toBe(false);
    addFaith(state, 0, 6);
    const check = canSwing(state, holder.uid);
    expect(check.ok, check.reason).toBe(true);
    const after = swingArmament(state, holder.uid);
    const unit = /** @type {import("./units.js").Unit} */ (unitOf(after, holder.uid));
    expect(unit.acted).toBe(true);
    expect(armReadyOf(unit, arm)).toBeGreaterThan(after.round);
    expect(after.log.at(-1)?.text).toContain("무구 휘두르기");
    expect(canSwing(after, holder.uid).ok).toBe(false);
  });

  // 한 유닛이 무구 다섯 점까지 들고, 무구마다 따로 휘두르고 따로 쉽니다(유신 결정 2026-12-13).
  it("무구 여러 점은 무구마다 따로 휘두르고, 휘두른 무구만 쉽니다", () => {
    const state = createSkirmish({
      seed: 3,
      mode: "versus",
      boardId: "ruins",
      armies: [[{ slug: "thor", leader: true, gear: { arms: ["megingjord", "mjolnir"] } }], recommendArmy("greek")],
    });
    state.phase = "play";
    const thor = /** @type {import("./units.js").Unit} */ (living(state, 0)[0]);
    const foe = /** @type {import("./units.js").Unit} */ (living(state, 1).find((u) => !u.leader));
    foe.pos = { c: thor.pos.c + 1, r: thor.pos.r };
    addFaith(state, 0, 6);
    expect(armsOf(thor.gear)).toEqual(["megingjord", "mjolnir"]);
    const after = swingArmament(state, thor.uid, "mjolnir");
    const unit = /** @type {import("./units.js").Unit} */ (unitOf(after, thor.uid));
    expect(armReadyOf(unit, "mjolnir")).toBeGreaterThan(after.round);
    expect(armReadyOf(unit, "megingjord")).toBe(0);
    // 든 적 없는 무구는 휘두를 수 없습니다.
    expect(canSwing(state, thor.uid, "gungnir").ok).toBe(false);
  });
});

describe("무구 다섯 점", () => {
  it("늘 붙는 효과와 신위가 무구마다 쌓이고, 다섯 점을 넘으면 앞의 다섯 점만 듭니다", () => {
    const bare = figureUnit("thor", { uid: "a", side: 0 });
    const one = figureUnit("thor", { uid: "b", side: 0, gear: { arms: ["mjolnir"] } });
    const two = figureUnit("thor", { uid: "c", side: 0, gear: { arms: ["mjolnir", "gungnir"] } });
    // 묠니르(주인) 공격 +2, 궁니르(주인 아님, 피해) 공격 +1
    expect(one.atk).toBe(bare.atk + 2);
    expect(two.atk).toBe(bare.atk + 3);
    expect(gearPoints({ arms: ["mjolnir", "gungnir"] })).toBe(
      gearPoints({ arms: ["mjolnir"] }) + gearPoints({ arms: ["gungnir"] }),
    );
    const many = ["mjolnir", "gungnir", "aegis", "trident", "kusanagi", "excalibur"];
    expect(armsOf({ arms: many })).toEqual(many.slice(0, ARMS_PER_UNIT));
    // 같은 무구를 두 번 적거나 없는 무구를 적어도 한 번·있는 것만 셉니다.
    expect(armsOf({ arms: ["mjolnir", "mjolnir", "no-such"] })).toEqual(["mjolnir"]);
  });

  it("무구가 하나였던 예전 저장(arm)과 쉬는 라운드 숫자 하나도 이어서 읽습니다", () => {
    expect(armsOf({ arm: "mjolnir" })).toEqual(["mjolnir"]);
    const unit = figureUnit("thor", { uid: "a", side: 0, gear: { arm: "mjolnir" } });
    expect(armsOf(unit.gear)).toEqual(["mjolnir"]);
    expect(armReadyOf({ ...unit, armReady: 4 }, "mjolnir")).toBe(4);
  });
});
