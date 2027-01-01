// @vitest-environment jsdom
// (화면을 쓰지 않는 규칙 테스트지만, node 환경에서는 「모든 클래스로 두기」가 4초 → 11초로 느려져 기본 제한 시간에 걸립니다. 까닭은 아직 찾지 못했습니다)
//
// 2인 듀얼 엔진(duel.js)과 클래스(classes.js) 테스트. 듀얼도 순수 함수 엔진이라 상태를 꾸며 넣고 결과를 봅니다.
// 차례: 클래스 → 덱 → 듀얼의 기본 흐름 → 저장된 듀얼 검사 → 클래스 고르기 화면의 글 → 모든 클래스 자동 두기
//       → 무구 → 세력 → 예전에 저장한 듀얼
import { describe, expect, it } from "vitest";

import { CLASS_GROUPS, CLASSES, classesOf, describePassive, getClass, hasClass } from "./classes.js";
import { ARMAMENTS, getArmament } from "#entities/armament/index.js";
import { FIGURE_CARDS, getCard } from "#entities/card/index.js";

import {
  buildDeck,
  canPlayDuel,
  canUseDuelArmament,
  describeDuelPerk,
  DUEL_ARMS,
  endDuelTurn,
  isDuelUsable,
  migrateDuel,
  pickArmaments,
  playDuelCard,
  previewDuelArmament,
  reveal,
  startDuel,
  useDuelArmament,
} from "./duel.js";

// 클래스 목록의 모양
describe("클래스", () => {
  // 기본 클래스 넷이 있고, id가 겹치지 않으며, 100종이 넘습니다.
  it("나무위키의 갈래(유형)대로 기본 4종과 근접·민첩·마법·성직·기타 클래스가 있고, 이름이 겹치지 않습니다", () => {
    expect(CLASSES.filter((c) => c.base).map((c) => c.name)).toEqual(["전사", "도적", "마법사", "성직자"]);
    expect(new Set(CLASSES.map((c) => c.id)).size).toBe(CLASSES.length);
    expect(CLASSES.length).toBeGreaterThan(100);
  });
});

// 클래스로 덱 짜기
describe("덱", () => {
  // 116개 클래스를 모두 돌며: 14장인지, 전설이 두 장 이하인지, 인물 카드가 모두 그 클래스의 속성에 맞는지
  it("클래스 계열의 신·영웅 10장과 기본 카드 4장으로 짜고, 전설은 두 장까지입니다", () => {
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

  // 덱도 시드로 정해집니다(같은 듀얼을 다시 열어도 같은 덱).
  it("같은 시드면 같은 덱입니다", () => {
    expect(buildDeck("warrior", 3, "a")).toEqual(buildDeck("warrior", 3, "a"));
  });
});

// 기본 흐름: 넘기기 화면 → 패 펼치기 → 카드 내기 → 차례 넘기기
describe("덱의 세력", () => {
  it("어느 클래스든 덱에 한 계열의 카드가 세 장 이상 들어 세력이 하나는 켜집니다", () => {
    // 무작위로만 뽑던 때는 세력이 켜지는 덱이 셋 가운데 하나였습니다. 클래스마다 시드 셋으로 확인합니다.
    for (const cls of CLASSES)
      for (const seed of [1, 2, 3]) {
        const duel = startDuel({ seed, classes: [cls.id, "warrior"] });
        expect(Object.keys(duel.players[0].perks).length, `${cls.id} / 시드 ${seed}`).toBeGreaterThan(0);
      }
  });

  it("본거지 계열은 시드에 따라 달라져, 같은 클래스라도 늘 같은 세력만 나오지 않습니다", () => {
    const kinds = new Set();
    for (let seed = 1; seed <= 40; seed += 1)
      for (const kind of Object.keys(startDuel({ seed, classes: ["warrior", "mage"] }).players[0].perks))
        kinds.add(kind);
    expect(kinds.size).toBeGreaterThan(2);
  });
});

describe("듀얼", () => {
  // 전사 대 성직자, 시드 42로 시작한 듀얼
  const start = () => startDuel({ seed: 42, classes: ["warrior", "cleric"] });

  // 처음에는 상대에게 패가 보이지 않게 "넘기기" 단계입니다. reveal로 펼치면 내 차례가 시작됩니다.
  it("넘기기 화면으로 시작하고, 패를 펼치면 플레이어 1이 에너지 3과 카드 5장을 받습니다", () => {
    const state = start();
    expect(state.phase).toBe("handoff");
    expect(state.active).toBe(0);
    const open = reveal(state);
    expect(open.phase).toBe("play");
    expect(open.players[0].energy).toBe(3);
    expect(open.players[0].hand).toHaveLength(5);
  });

  // 손의 첫 장을 필봉으로 바꿔치기해 결과를 예측할 수 있게 합니다.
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
    // 데려온 인물에 따라 첫 차례에 카드를 더 뽑을 수 있습니다(Ark에 인물이 늘면 같은 시드라도 바뀜).
    expect(state.players[1].hand).toHaveLength(5 + (state.players[1].perks.firstDraw ?? 0));
  });

  // 능력의 수치를 테스트에 적지 않고 클래스 정의에서 읽어 옵니다(getClass("knight").value).
  it("클래스 능력: 성직자는 매 턴 회복하고, 기사는 방어를 지닌 채 시작합니다", () => {
    expect(startDuel({ seed: 1, classes: ["knight", "mage"] }).players[0].block).toBe(getClass("knight").value);
    let state = reveal(startDuel({ seed: 1, classes: ["mage", "cleric"] }));
    state.players[1].hp = 40;
    state = endDuelTurn(state);
    expect(state.players[1].hp).toBe(40 + getClass("cleric").value);
  });

  // 상대 체력을 1로 낮춰 두고 한 장으로 끝냅니다.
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

  // 버그를 고치며 넣은 검사: 쓰러진 상대의 반격이 발동해 공격한 쪽까지 쓰러지던 문제(둘 다 체력 1인 상황으로 재현)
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

  // 분노(체력 절반 이하에서 힘 얻기)는 카드에 맞았을 때뿐 아니라 침식으로 깎였을 때도 켜져야 합니다.
  it("침식으로 체력이 절반 아래가 되면 차례 시작에 바로 분노(힘)를 얻습니다", () => {
    let state = reveal(startDuel({ seed: 5, classes: ["mage", "berserker"] }));
    state.players[1].hp = 31;
    state.players[1].statuses.erosion = 3;
    state = endDuelTurn(state);
    expect(state.players[1].hp).toBe(28);
    expect(state.players[1].statuses.strength).toBe(3);
  });
});

// 저장된 듀얼도 바깥에서 온 값이라 검사합니다. 정상인 듀얼에서 한 군데만 망가뜨린 사본을 만들어 봅니다.
describe("저장된 듀얼", () => {
  // 값이 없음, 플레이어가 하나뿐, 없는 카드, 상태 칸이 없거나 비었음, 체력이 숫자가 아님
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

  // 없는 클래스, 차례·단계가 범위 밖, 끝났는데 승자가 없음. 마지막 줄은 정상인 "끝난 듀얼"의 대조군입니다.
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

// 화면에 보일 글과 목록
describe("클래스 고르기 화면에 보이는 것", () => {
  // 능력 설명이 비지 않고, 수치가 있는 능력은 설명에 그 수치가 들어 있어야 합니다(관통·운은 수치가 없음).
  it("모든 클래스의 능력을 문장으로 적고, 값이 있는 능력은 그 값을 보여 줍니다", () => {
    for (const cls of CLASSES) {
      const text = describePassive(cls);
      expect(text.length, cls.id).toBeGreaterThan(5);
      if (!["pierce", "gamble"].includes(cls.passive)) expect(text, cls.id).toContain(String(cls.value));
    }
  });

  // 유형별 목록을 모두 합치면 전체 수와 같고, 유형 안에서는 기본 클래스가 앞에 옵니다(기본이 아닌 것이 나온 뒤로는 기본이 없음).
  it("유형마다 기본 클래스를 먼저 보여 주고, 모든 클래스가 어느 유형엔가 들어 있습니다", () => {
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

  // hasClass는 글자가 아닌 값에도 false를 돌려주고, getClass는 없는 id에 오류를 던집니다.
  it("없는 클래스는 저장된 듀얼에서 걸러지고, 꺼내면 오류를 냅니다", () => {
    expect(hasClass("warrior")).toBe(true);
    expect(hasClass("no-such-class")).toBe(false);
    expect(hasClass(3)).toBe(false);
    expect(() => getClass("no-such-class")).toThrow(/알 수 없는 클래스/);
  });
});

// 엔진 전체를 돌려 보는 검사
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
      // 쓸 수 있는 무구가 있으면 먼저 휘두르고, 그다음 낼 수 있는 카드를 냅니다.
      const arm = me.armaments.find((a) => canUseDuelArmament(next, a.id).ok);
      const card = me.hand.find((c) => canPlayDuel(next, c.uid).ok);
      next = arm ? useDuelArmament(next, arm.id) : card ? playDuelCard(next, card.uid) : endDuelTurn(next);
    }
    return next;
  }

  // 116개 클래스를 한 번씩 끝까지 두는 검사라 오래 걸립니다. 기기가 바쁠 때 기본 5초에 걸리지 않게 넉넉히 둡니다.
  it(
    "어느 클래스끼리 만나도 규칙이 깨지지 않고(체력 범위·손 10장·저장 가능), 끝나면 진 쪽만 체력 0입니다",
    { timeout: 30_000 },
    () => {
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
    },
  );

  // 끝난 뒤에는 어떤 함수도 상태를 바꾸지 않습니다(넘겨받은 상태를 그대로 돌려줌).
  it("끝난 듀얼에서는 카드를 내거나 차례를 넘길 수 없습니다", () => {
    const end = playOut(startDuel({ seed: 9, classes: ["warrior", "mage"] }), 3000);
    expect(end.phase).toBe("over");
    expect(canPlayDuel(end, end.players[0].hand[0]?.uid ?? "x").ok).toBe(false);
    expect(endDuelTurn(end)).toBe(end);
    expect(reveal(end)).toBe(end);
  });
});

describe("듀얼의 무구", () => {
  /** 덱 카드 한 장 */
  const card = (id, i) => ({ uid: `t-${i}`, id, up: false });
  /** 패를 펼친 듀얼 */
  const opened = (seed = 42) => reveal(startDuel({ seed, classes: ["warrior", "cleric"] }));
  /** 지금 차례인 사람에게 무구 하나만 들리고 에너지를 넉넉히 줍니다. */
  const withArm = (state, id, extra = {}) => {
    const next = structuredClone(state);
    Object.assign(next.players[next.active], { armaments: [{ id, cd: 0 }], energy: 9, ...extra });
    return next;
  };

  it("두 사람 모두 무구 두 점을 들고, 덱에 주인이 있는 무구를 먼저 고릅니다", () => {
    const state = startDuel({ seed: 42, classes: ["warrior", "cleric"] });
    for (const p of state.players) {
      expect(p.armaments).toHaveLength(DUEL_ARMS);
      expect(p.armaments.every((a) => a.cd === 0)).toBe(true);
    }

    // 토르가 든 덱이면 토르의 무구(묠니르)가 먼저 뽑힙니다.
    const thor = FIGURE_CARDS.find((c) => c.figureSlug === "thor");
    const deck = [card(thor.id, 0), card("quill", 1), card("shelf", 2)];
    const owners = pickArmaments(deck, 5).map((a) => getArmament(a.id).owners);
    expect(owners[0]).toContain("thor");
    expect(pickArmaments(deck, 5)).toEqual(pickArmaments(deck, 5));
  });

  it("무구를 휘두르면 에너지가 들고 대기시간 동안 쉬며, 내 차례가 올 때마다 1씩 줄어듭니다", () => {
    const arm = ARMAMENTS.find((a) => a.id === "mjolnir");
    const before = withArm(opened(), arm.id);
    const foeHp = before.players[1].hp + before.players[1].block;

    const after = useDuelArmament(before, arm.id);
    expect(after.players[0].energy).toBe(9 - arm.cost);
    expect(after.players[1].hp + after.players[1].block).toBeLessThan(foeHp);
    expect(after.players[0].armaments[0].cd).toBe(arm.cooldown);
    expect(canUseDuelArmament(after, arm.id)).toEqual({ ok: false, reason: expect.stringContaining("턴 뒤") });
    expect(useDuelArmament(after, arm.id)).toBe(after);

    // 내 차례 → 상대 차례 → 다시 내 차례가 오면 1 줄어듭니다.
    const back = reveal(endDuelTurn(reveal(endDuelTurn(after))));
    expect(back.active).toBe(0);
    expect(back.players[0].armaments[0].cd).toBe(arm.cooldown - 1);
  });

  it("에너지가 모자라거나 넘기기 화면이면 쓸 수 없고 이유를 알려 줍니다", () => {
    const state = withArm(opened(), "mjolnir", { energy: 0 });
    expect(canUseDuelArmament(state, "mjolnir")).toEqual({ ok: false, reason: expect.stringContaining("에너지") });
    expect(canUseDuelArmament(state, "aegis").reason).toMatch(/지니지 않은/);
    const handoff = startDuel({ seed: 42, classes: ["warrior", "cleric"] });
    expect(canUseDuelArmament(handoff, handoff.players[0].armaments[0].id).ok).toBe(false);
  });

  it("주인 카드를 낸 뒤에는 무구가 대기시간 없이 돌아오거나(return) 더 강해집니다(power)", () => {
    // 묠니르(return): 토르를 낸 뒤에는 대기시간이 걸리지 않습니다.
    const returning = withArm(opened(), "mjolnir", { played: ["thor"] });
    expect(previewDuelArmament(returning, "mjolnir").withOwner).toBe(true);
    expect(useDuelArmament(returning, "mjolnir").players[0].armaments[0].cd).toBe(0);

    // power 무구: 주인을 내기 전보다 수치가 큽니다.
    const power = ARMAMENTS.find((a) => a.bonus === "power" && a.effects[0].op === "damage");
    const plain = previewDuelArmament(withArm(opened(), power.id), power.id);
    const boosted = previewDuelArmament(withArm(opened(), power.id, { played: [power.owners[0]] }), power.id);
    expect(plain.withOwner).toBe(false);
    expect(boosted.effects[0].value).toBeGreaterThan(plain.effects[0].value);
  });

  it("카드를 내면 그 인물이 기록되어 무구의 주인 판정에 쓰입니다", () => {
    const state = opened();
    const me = state.players[0];
    const figure = me.hand.find((c) => getCard(c.id).figureSlug && canPlayDuel(state, c.uid).ok);
    const next = playDuelCard(state, figure.uid);
    expect(next.players[0].played).toEqual([getCard(figure.id).figureSlug]);
  });
});

describe("듀얼의 세력", () => {
  /** 세력 효과를 손으로 넣은 듀얼을 처음부터 다시 시작한 것처럼 만들 수 없으므로, 덱이 세력을 켜는 시드를 찾습니다. */
  const findDuel = (kind) => {
    for (let seed = 1; seed < 400; seed += 1) {
      const state = startDuel({ seed, classes: ["warrior", "mage"] });
      if (state.players[0].perks[kind] && !state.players[1].perks[kind]) return state;
    }
    throw new Error(`${kind} 세력이 켜지는 듀얼을 찾지 못했습니다.`);
  };

  it("덱에 같은 신화 계열이 3장 모이면 세력 효과가 켜지고, 시작 방어가 붙습니다", () => {
    const state = findDuel("startBlock");
    const [me, foe] = state.players;
    expect(me.block).toBe(me.perks.startBlock);
    expect(foe.block).toBe(0);
    expect(state.log.some((entry) => entry.text.includes("세력"))).toBe(true);
  });

  it("세력의 회복 효과는 체력이 절반 아래로 처음 떨어질 때 한 번 회복합니다", () => {
    const base = reveal(startDuel({ seed: 42, classes: ["warrior", "cleric"] }));
    // 플레이어 2에게 회복 세력을 주고 체력을 절반 바로 위로 맞춥니다.
    const state = structuredClone(base);
    const foe = state.players[1];
    Object.assign(foe, { perks: { endHeal: 4 }, hp: foe.maxHp / 2 + 1, block: 0 });
    Object.assign(state.players[0], { armaments: [{ id: "mjolnir", cd: 0 }], energy: 9, played: ["thor"] });

    const hit = useDuelArmament(state, "mjolnir");
    const dealt = previewDuelArmament(state, "mjolnir").effects[0].value;
    expect(hit.players[1].reborn).toBe(true);
    expect(hit.players[1].hp).toBe(foe.hp - dealt + 4);
    // 두 번째에는 회복하지 않습니다.
    const again = useDuelArmament(hit, "mjolnir");
    expect(again.players[1].hp).toBe(hit.players[1].hp - dealt);
  });

  it("세력 효과를 듀얼의 말로 설명합니다", () => {
    expect(describeDuelPerk("startWeakAll", 1)).toBe("전투가 시작되면 상대에게 약화 1");
    expect(describeDuelPerk("endHeal", 4)).toBe("체력이 절반 이하가 되면 한 번 체력 4 회복");
    expect(describeDuelPerk("resonanceBoost", 25)).toMatch(/듀얼에는 공명이 없어/);
  });
});

describe("예전에 저장한 듀얼", () => {
  it("무구·세력이 생기기 전의 듀얼도 이어 둘 수 있고, 무구 없이 끝까지 둘 수 있습니다", () => {
    const now = reveal(startDuel({ seed: 42, classes: ["warrior", "cleric"] }));
    // 예전 모양: 새 칸이 없습니다.
    const old = structuredClone(now);
    for (const p of old.players) {
      delete p.armaments;
      delete p.perks;
      delete p.played;
      delete p.reborn;
    }
    expect(isDuelUsable(old)).toBe(true);

    const migrated = migrateDuel(old);
    expect(migrated.players.map((p) => p.armaments)).toEqual([[], []]);
    expect(migrated.players.map((p) => p.perks)).toEqual([{}, {}]);
    expect(() => endDuelTurn(playDuelCard(migrated, migrated.players[0].hand[0].uid))).not.toThrow();
    // 이미 지금 모양이면 그대로 돌려줍니다.
    expect(migrateDuel(now)).toBe(now);
  });

  it("없는 무구를 가리키거나 대기시간이 숫자가 아니면 버립니다", () => {
    const state = startDuel({ seed: 42, classes: ["warrior", "cleric"] });
    const broken = structuredClone(state);
    broken.players[0].armaments = [{ id: "no-such-armament", cd: 0 }];
    expect(isDuelUsable(broken)).toBe(false);
    const nan = structuredClone(state);
    nan.players[1].armaments[0].cd = "soon";
    expect(isDuelUsable(nan)).toBe(false);
  });
});
