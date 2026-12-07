// @vitest-environment jsdom
// (화면을 쓰지 않는 규칙 테스트지만, node 환경에서는 「모든 클래스로 두기」가 4초 → 11초로 느려져 기본 제한 시간에 걸립니다. 까닭은 아직 찾지 못했습니다)
import { describe, expect, it } from "vitest";

import { CLASS_GROUPS, CLASSES, classesOf, describePassive, getClass, hasClass } from "./classes.js";
import { getCard } from "#entities/card/index.js";

import { buildDeck, canPlayDuel, endDuelTurn, isDuelUsable, playDuelCard, reveal, startDuel } from "./duel.js";

describe("클래스", () => {
  it("나무위키의 갈래대로 기본 4종과 근접·민첩·마법·성직·기타 클래스가 있고, 이름이 겹치지 않습니다", () => {
    expect(CLASSES.filter((c) => c.base).map((c) => c.name)).toEqual(["전사", "도적", "마법사", "성직자"]);
    expect(new Set(CLASSES.map((c) => c.id)).size).toBe(CLASSES.length);
    expect(CLASSES.length).toBeGreaterThan(100);
  });
});

describe("덱", () => {
  it("클래스 속성의 신·영웅 10장과 기본 카드 4장으로 짜고, 전설은 두 장까지입니다", () => {
    for (const cls of CLASSES) {
      const deck = buildDeck(cls.id, 7, "t");
      expect(deck).toHaveLength(14);
      expect(deck.filter((c) => getCard(c.id).rarity === "legend").length).toBeLessThanOrEqual(2);
      const figures = deck.filter((c) => getCard(c.id).figureSlug);
      expect(
        figures.every((c) => cls.aspects.includes(getCard(c.id).aspect) || getCard(c.id).secondary === cls.aspects[0]),
      ).toBe(true);
    }
  });

  it("같은 시드면 같은 덱입니다", () => {
    expect(buildDeck("warrior", 3, "a")).toEqual(buildDeck("warrior", 3, "a"));
  });
});

describe("듀얼", () => {
  const start = () => startDuel({ seed: 42, classes: ["warrior", "cleric"] });

  it("넘기기 화면으로 시작하고, 패를 펼치면 플레이어 1이 에너지 3과 카드 5장을 받습니다", () => {
    const state = start();
    expect(state.phase).toBe("handoff");
    expect(state.active).toBe(0);
    const open = reveal(state);
    expect(open.phase).toBe("play");
    expect(open.players[0].energy).toBe(3);
    expect(open.players[0].hand).toHaveLength(5);
  });

  it("공격 카드는 상대를 치고, 차례를 끝내면 상대에게 넘어갑니다", () => {
    let state = reveal(start());
    // 상대의 방어를 없애고 필봉(피해 6)을 쥐여 공격이 반드시 들어가게 합니다.
    state.players[1].block = 0;
    state.players[0].hand = [{ uid: "q", id: "quill", up: false }, ...state.players[0].hand.slice(1)];
    state.players[0].energy = 3;
    const hp = state.players[1].hp;
    state = playDuelCard(state, "q");
    expect(state.players[1].hp).toBeLessThan(hp);
    state = endDuelTurn(state);
    expect(state.active).toBe(1);
    expect(state.phase).toBe("handoff");
    expect(state.players[1].hand).toHaveLength(5);
  });

  it("클래스 능력: 성직자는 매 턴 회복하고, 기사는 방어를 지닌 채 시작합니다", () => {
    expect(startDuel({ seed: 1, classes: ["knight", "mage"] }).players[0].block).toBe(getClass("knight").value);
    let state = reveal(startDuel({ seed: 1, classes: ["mage", "cleric"] }));
    state.players[1].hp = 40;
    state = endDuelTurn(state);
    expect(state.players[1].hp).toBe(40 + getClass("cleric").value);
  });

  it("체력이 0이 되면 상대가 이깁니다", () => {
    let state = reveal(start());
    state.players[1].hp = 1;
    state.players[1].block = 0;
    state.players[0].hand = [{ uid: "x", id: "quill", up: false }];
    state.players[0].energy = 3;
    state = playDuelCard(state, "x");
    expect(state.phase).toBe("over");
    expect(state.winner).toBe(0);
  });

  it("반격을 지닌 상대를 쓰러뜨리면 반격 피해 없이 공격한 쪽이 이깁니다", () => {
    let state = reveal(startDuel({ seed: 5, classes: ["warrior", "gladiator"] }));
    state.players[0].hp = 1;
    state.players[1].hp = 1;
    state.players[1].block = 0;
    state.players[0].hand = [{ uid: "q", id: "quill", up: false }];
    state.players[0].energy = 3;
    state = playDuelCard(state, "q");
    expect(state.winner).toBe(0);
    expect(state.players[0].hp).toBe(1);
  });

  it("침식으로 체력이 절반 아래가 되면 차례 시작에 바로 분노(힘)를 얻습니다", () => {
    let state = reveal(startDuel({ seed: 5, classes: ["mage", "berserker"] }));
    state.players[1].hp = 31;
    state.players[1].statuses.erosion = 3;
    state = endDuelTurn(state);
    expect(state.players[1].hp).toBe(28);
    expect(state.players[1].statuses.strength).toBe(3);
  });
});

describe("저장된 듀얼", () => {
  it("지금 듀얼은 이어 하고, 모양이 다르거나 없는 카드를 가리키면 버립니다", () => {
    const duel = startDuel({ seed: 42, classes: ["warrior", "cleric"] });
    expect(isDuelUsable(duel)).toBe(true);
    expect(isDuelUsable(null)).toBe(false);
    expect(isDuelUsable({ players: [duel.players[0]] })).toBe(false);
    const broken = structuredClone(duel);
    broken.players[1].hand.push({ uid: "x", id: "removed-card", up: false });
    expect(isDuelUsable(broken)).toBe(false);
    const noStatuses = structuredClone(duel);
    delete noStatuses.players[0].statuses;
    expect(isDuelUsable(noStatuses)).toBe(false);
    const emptyStatuses = structuredClone(duel);
    emptyStatuses.players[0].statuses = {};
    expect(isDuelUsable(emptyStatuses)).toBe(false);
    const badHp = structuredClone(duel);
    badHp.players[1].hp = "30";
    expect(isDuelUsable(badHp)).toBe(false);
  });

  it("지금은 없는 클래스나 어긋난 차례·단계·승자를 가리키면 버립니다", () => {
    const duel = startDuel({ seed: 42, classes: ["warrior", "cleric"] });
    const removedClass = structuredClone(duel);
    removedClass.players[0].classId = "removed-class";
    expect(isDuelUsable(removedClass)).toBe(false);
    expect(isDuelUsable({ ...structuredClone(duel), active: 2 })).toBe(false);
    expect(isDuelUsable({ ...structuredClone(duel), phase: "lobby" })).toBe(false);
    expect(isDuelUsable({ ...structuredClone(duel), phase: "over", winner: null })).toBe(false);
    expect(isDuelUsable({ ...structuredClone(duel), phase: "over", winner: 1 })).toBe(true);
  });
});

describe("클래스 고르기 화면에 보이는 것", () => {
  it("모든 클래스의 능력을 문장으로 적고, 값이 있는 능력은 그 값을 보여 줍니다", () => {
    for (const cls of CLASSES) {
      const text = describePassive(cls);
      expect(text.length, cls.id).toBeGreaterThan(5);
      if (!["pierce", "gamble"].includes(cls.passive)) expect(text, cls.id).toContain(String(cls.value));
    }
  });

  it("갈래마다 기본 클래스를 먼저 보여 주고, 모든 클래스가 어느 갈래엔가 들어 있습니다", () => {
    const groups = /** @type {(keyof typeof CLASS_GROUPS)[]} */ (Object.keys(CLASS_GROUPS));
    expect(groups.flatMap((group) => classesOf(group)).length).toBe(CLASSES.length);
    for (const group of groups) {
      const list = classesOf(group);
      const firstPlain = list.findIndex((c) => !c.base);
      expect(
        list.slice(firstPlain === -1 ? list.length : firstPlain).every((c) => !c.base),
        group,
      ).toBe(true);
    }
  });

  it("없는 클래스는 저장된 듀얼에서 걸러지고, 꺼내면 오류를 냅니다", () => {
    expect(hasClass("warrior")).toBe(true);
    expect(hasClass("no-such-class")).toBe(false);
    expect(hasClass(3)).toBe(false);
    expect(() => getClass("no-such-class")).toThrow(/알 수 없는 클래스/);
  });
});

describe("모든 클래스로 두기", () => {
  /** 낼 수 있는 첫 카드를 내고, 없으면 차례를 넘기며 끝나거나 걸음 수가 다할 때까지 둡니다. */
  function playOut(state, steps = 150) {
    let next = state;
    for (let step = 0; step < steps && next.phase !== "over"; step += 1) {
      if (next.phase === "handoff") {
        next = reveal(next);
        continue;
      }
      const me = next.players[next.active];
      expect(me.hand.length).toBeLessThanOrEqual(10);
      expect(me.energy).toBeGreaterThanOrEqual(0);
      const card = me.hand.find((c) => canPlayDuel(next, c.uid).ok);
      next = card ? playDuelCard(next, card.uid) : endDuelTurn(next);
    }
    return next;
  }

  it("어느 클래스끼리 만나도 규칙이 깨지지 않고(체력 범위·손 10장·저장 가능), 끝나면 진 쪽만 체력 0입니다", () => {
    CLASSES.forEach((cls, index) => {
      const rival = CLASSES[(index * 7 + 3) % CLASSES.length];
      const end = playOut(startDuel({ seed: index + 1, classes: [cls.id, rival.id] }));
      const label = `${cls.id} 대 ${rival.id}`;
      expect(
        end.players.every((p) => p.hp >= 0 && p.hp <= p.maxHp),
        label,
      ).toBe(true);
      expect(isDuelUsable(end), label).toBe(true);
      if (end.phase === "over") {
        const loser = end.winner === 0 ? 1 : 0;
        expect(end.players[loser].hp, label).toBe(0);
        expect(end.players[end.winner].hp, label).toBeGreaterThan(0);
      }
    });
  });

  it("끝난 듀얼에서는 카드를 내거나 차례를 넘길 수 없습니다", () => {
    const end = playOut(startDuel({ seed: 9, classes: ["warrior", "mage"] }), 3000);
    expect(end.phase).toBe("over");
    expect(canPlayDuel(end, end.players[0].hand[0]?.uid ?? "x").ok).toBe(false);
    expect(endDuelTurn(end)).toBe(end);
    expect(reveal(end)).toBe(end);
  });
});
