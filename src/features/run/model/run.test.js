// @vitest-environment jsdom
// (화면을 쓰지 않는 규칙 테스트지만, 자동 플레이로 여러 판을 도는 검사는 node 환경에서 2~3배 느려 기본 제한 시간에 걸립니다. 까닭은 아직 찾지 못했습니다)
import { describe, expect, it } from "vitest";

import { ARMAMENTS } from "#entities/armament/index.js";
import { getBattlefield } from "#entities/battlefield/index.js";
import { ENCOUNTERS } from "#entities/enemy/index.js";
import { createRng } from "#shared/lib/index.js";

import { autoRun } from "../lib/autoplay.js";
import {
  bossFor,
  chooseEvent,
  closeGear,
  createRun,
  currentField,
  enterNode,
  equipArm,
  equippedArms,
  equipPartner,
  fieldsFor,
  guideCards,
  migrateRun,
  guideOptions,
  openGear,
  leaveReward,
  resolvePick,
  takeArmament,
  takeCard,
  updateCombat,
} from "./run.js";

describe("createRun", () => {
  it("기본 카드 9장과 길잡이 계열 카드 2장으로 시작합니다", () => {
    const run = createRun({ seed: 1, guide: "greek" });
    expect(run.deck).toHaveLength(11);
    expect(run.deck.filter((c) => c.id === "quill")).toHaveLength(5);
    expect(run.deck.map((c) => c.id)).toEqual(expect.arrayContaining(guideCards("greek")));
    expect(new Set(run.deck.map((c) => c.uid)).size).toBe(11);
  });

  it("히든 캐릭터와 함께 시작하면 유신과 영혼의 검을 처음부터 듭니다", () => {
    const run = createRun({ seed: 1, guide: "greek", hidden: true });
    expect(run.deck).toHaveLength(12);
    expect(run.deck.some((c) => c.id === "yushin")).toBe(true);
    expect(run.armaments).toContain("soul-sword");
    expect(run.armaments).toHaveLength(2);
  });

  it("길잡이 후보는 신이 셋 이상인 계열 세 개입니다", () => {
    const options = guideOptions(5);
    expect(options).toHaveLength(3);
    expect(new Set(options.map((p) => p.slug)).size).toBe(3);
  });
});

/** 저장된 전투의 사서 상태 */
const player = () => ({
  hp: 50,
  maxHp: 72,
  block: 0,
  statuses: { strength: 0, weak: 0, vulnerable: 0, erosion: 0, eclipse: 0, foundation: 0 },
});

describe("migrateRun", () => {
  it("0.2.0 저장을 옮기고, 무기였던 유물은 무구로 바꿉니다", () => {
    const old = { ...createRun({ seed: 9, guide: "greek" }), version: 1, relics: ["aegis", "ankh"] };
    delete old.armaments;
    old.reward = {
      title: "",
      cards: [],
      relics: ["mjolnir", "sampo"],
      relicPick: true,
      cardTaken: false,
      relicTaken: false,
    };
    old.combat = { relics: ["aegis", "ankh"], hand: [], enemies: [], player: player() };
    const run = migrateRun(old);
    expect(run.version).toBe(2);
    expect(run.relics).toEqual(["ankh"]);
    expect(run.armaments).toEqual(["aegis"]);
    expect(run.reward.relics).toEqual(["sampo"]);
    expect(run.combat).toMatchObject({ playedFigures: [], perks: {}, armaments: [{ id: "aegis", cd: 0 }] });
  });

  it("알 수 없는 저장은 버립니다", () => {
    expect(migrateRun(null)).toBeNull();
    expect(migrateRun({ version: 99 })).toBeNull();
  });

  it("지금 판은 그대로 이어 갑니다", () => {
    const run = createRun({ seed: 3, guide: "norse" });
    expect(migrateRun(run)).toEqual(run);
  });

  it("지금은 없는 카드·유물·무구·계열을 가리키는 판은 버립니다 (열면 화면이 깨지므로)", () => {
    const run = createRun({ seed: 3, guide: "norse" });
    expect(migrateRun({ ...run, deck: [...run.deck, { uid: "x", id: "removed-card", up: false }] })).toBeNull();
    expect(migrateRun({ ...run, relics: ["removed-relic"] })).toBeNull();
    expect(migrateRun({ ...run, armaments: ["removed-armament"] })).toBeNull();
    expect(migrateRun({ ...run, guide: "removed-pantheon" })).toBeNull();
    expect(migrateRun({ ...run, deck: "broken" })).toBeNull();
  });

  it("카드에 끼운 무구·동반자가 지금은 없어도 판을 버립니다", () => {
    const run = createRun({ seed: 3, guide: "norse" });
    const [first, ...rest] = run.deck;
    expect(migrateRun({ ...run, deck: [{ ...first, gear: { arm: "removed-armament" } }, ...rest] })).toBeNull();
    const partner = { uid: "p", id: "removed-card", up: false };
    expect(migrateRun({ ...run, deck: [{ ...first, gear: { partner } }, ...rest] })).toBeNull();
  });

  it("지금은 없는 적·사건·전장을 가리키거나 지도·단계가 어긋난 판은 버립니다", () => {
    const run = createRun({ seed: 3, guide: "norse" });
    const battle = enterNode(run, run.map.rows[0][0].id);
    expect(battle.phase).toBe("battle");
    expect(migrateRun(structuredClone(battle))).not.toBeNull();

    const removedEnemy = structuredClone(battle);
    removedEnemy.combat.enemies[0].id = "removed-enemy";
    expect(migrateRun(removedEnemy)).toBeNull();
    const badIntent = structuredClone(battle);
    badIntent.combat.enemies[0].intent = 99;
    expect(migrateRun(badIntent)).toBeNull();
    expect(migrateRun({ ...structuredClone(battle), combat: null })).toBeNull();

    expect(migrateRun({ ...run, phase: "event", event: "removed-event" })).toBeNull();
    expect(migrateRun({ ...run, phase: "event", event: null })).toBeNull();
    expect(migrateRun({ ...run, phase: "event", event: "oracle" })).not.toBeNull();
    expect(migrateRun({ ...run, fields: { ...run.fields, 2: "removed-field" } })).toBeNull();
    expect(migrateRun({ ...run, rift: { field: "removed-field" } })).toBeNull();
    expect(migrateRun({ ...run, phase: "lobby" })).toBeNull();
    expect(migrateRun({ ...run, act: 4 })).toBeNull();
    expect(migrateRun({ ...run, phase: "reward", reward: null })).toBeNull();
    expect(migrateRun({ ...run, phase: "pick", pick: null })).toBeNull();

    const badNode = structuredClone(run);
    badNode.map.rows[2][1].type = "removed-node";
    expect(migrateRun(badNode)).toBeNull();
    expect(migrateRun({ ...run, position: { row: 30, lane: 1 } })).toBeNull();

    expect(migrateRun({ ...run, stats: { ...run.stats, defeatedBy: "harpy,removed-enemy" } })).toBeNull();
    expect(migrateRun({ ...run, discovered: ["removed-card"] })).toBeNull();
  });

  it("손으로 고쳤거나 깨진 저장(지도 연결, 적·사서의 상태 값, 고르기 다음 단계)도 버립니다", () => {
    const run = createRun({ seed: 3, guide: "norse" });
    const battle = enterNode(run, run.map.rows[0][0].id);

    const deadEnd = structuredClone(run);
    deadEnd.map.rows[3][0].next = [99];
    expect(migrateRun(deadEnd)).toBeNull();
    const noWay = structuredClone(run);
    noWay.map.rows[3][0].next = [];
    expect(migrateRun(noWay)).toBeNull();

    const enemyStatuses = structuredClone(battle);
    enemyStatuses.combat.enemies[0].statuses = {};
    expect(migrateRun(enemyStatuses)).toBeNull();
    const noPlayer = structuredClone(battle);
    delete noPlayer.combat.player;
    expect(migrateRun(noPlayer)).toBeNull();
    const playerStatuses = structuredClone(battle);
    playerStatuses.combat.player.statuses.foundation = "1";
    expect(migrateRun(playerStatuses)).toBeNull();

    const pick = { purpose: "upgrade", count: 1, title: "", then: "map" };
    expect(migrateRun({ ...run, phase: "pick", pick })).not.toBeNull();
    expect(migrateRun({ ...run, phase: "pick", pick: { ...pick, then: "lobby" } })).toBeNull();
    expect(migrateRun({ ...run, phase: "pick", pick: { ...pick, purpose: "burn" } })).toBeNull();
    expect(migrateRun({ ...run, phase: "pick", pick: { ...pick, then: "battle" } })).toBeNull();

    const emptyFirst = structuredClone(run);
    emptyFirst.map.rows[0] = [];
    expect(migrateRun(emptyFirst)).toBeNull();
    const wrongRow = structuredClone(run);
    wrongRow.map.rows[2][0].row = 5;
    expect(migrateRun(wrongRow)).toBeNull();
  });

  it("옛 저장에 빠진 전투 더미는 빈 더미로 채웁니다", () => {
    const run = createRun({ seed: 3, guide: "norse" });
    const saved = migrateRun({
      ...run,
      combat: { hand: [], enemies: [], relics: [], armaments: [], player: player() },
    });
    expect(saved?.combat).toMatchObject({ draw: [], discard: [], exhaust: [], powers: [] });
  });
});

describe("무구와 세력", () => {
  it("길잡이 신화의 무구 하나를 들고 시작합니다", () => {
    const norse = ARMAMENTS.filter((arm) => arm.pantheon === "norse").map((arm) => arm.id);
    expect(norse).toEqual(expect.arrayContaining(["mjolnir", "gungnir", "gjallarhorn"]));
    for (const seed of [1, 2, 3]) expect(norse).toContain(createRun({ seed, guide: "norse" }).armaments[0]);
    expect(createRun({ seed: 1, guide: "finnish" }).armaments).toHaveLength(1);
  });

  it("덱의 세력 효과를 전투에 넘깁니다", () => {
    let run = createRun({ seed: 6, guide: "korean" });
    run = {
      ...run,
      deck: [...run.deck, { uid: "x1", id: "sansin", up: false }, { uid: "x2", id: "jeseok", up: false }],
    };
    run = enterNode(run, run.map.rows[0][0].id);
    expect(run.combat.perks).toEqual({ turnHeal: 1 });
  });

  it("정예를 이기면 무구 후보 둘 가운데 하나를 고릅니다", () => {
    let run = createRun({ seed: 7, guide: "greek" });
    run = enterNode(run, run.map.rows[0][0].id);
    run = updateCombat(run, { ...run.combat, tier: "elite", outcome: "win" });
    expect(run.reward.armaments).toHaveLength(2);
    const [first, second] = run.reward.armaments;
    run = takeArmament(run, first);
    expect(run.armaments).toContain(first);
    expect(takeArmament(run, second).armaments).not.toContain(second);
  });
});

describe("전투와 보상", () => {
  it("첫 칸은 전투이고, 이기면 카드 보상이 나옵니다", () => {
    let run = createRun({ seed: 2, guide: "norse" });
    run = enterNode(run, run.map.rows[0][0].id);
    expect(run.phase).toBe("battle");
    const combat = { ...run.combat, outcome: "win", enemies: run.combat.enemies.map((e) => ({ ...e, hp: 0 })) };
    run = updateCombat(run, combat);
    expect(run.phase).toBe("reward");
    expect(run.reward.cards).toHaveLength(3);

    const [cardId] = run.reward.cards;
    run = takeCard(run, cardId);
    expect(run.deck).toHaveLength(12);
    expect(takeCard(run, run.reward.cards[1]).deck).toHaveLength(12); // 한 장만

    const offered = run.reward.cards;
    run = leaveReward(run);
    expect(run.phase).toBe("map");
    // 카드 통계에 쓸 수 있게, 제시된 카드 셋과 고른 카드 하나를 판에 남깁니다.
    expect(run.offers).toEqual(offered);
    expect(run.picks).toEqual([cardId]);
  });

  it("지면 패배 화면으로 갑니다", () => {
    let run = createRun({ seed: 3, guide: "egyptian" });
    run = enterNode(run, run.map.rows[0][1].id);
    run = updateCombat(run, { ...run.combat, outcome: "lose", player: { ...run.combat.player, hp: 0 } });
    expect(run.phase).toBe("defeat");
  });
});

describe("사건과 카드 고르기", () => {
  it("레테의 강에서 카드를 지울 수 있습니다", () => {
    let run = { ...createRun({ seed: 4, guide: "hindu" }), phase: "event", event: "lethe" };
    run = chooseEvent(run, "sip");
    expect(run.phase).toBe("pick");
    run = resolvePick(run, [run.deck[0].uid]);
    expect(run.deck).toHaveLength(10);
    expect(run.phase).toBe("map");
  });

  it("대장간에서는 체력을 내고 강화합니다", () => {
    let run = { ...createRun({ seed: 4, guide: "hindu" }), phase: "event", event: "forge" };
    run = resolvePick(chooseEvent(run, "forge"), [run.deck[0].uid]);
    expect(run.deck[0].up).toBe(true);
    expect(run.hp).toBe(72 - 7);
  });

  it("이난나의 일곱 문은 체력의 절반을 받고 기본 카드를 모두 강화합니다", () => {
    const run = { ...createRun({ seed: 4, guide: "hindu" }), phase: "event", event: "inanna", hp: 61 };
    const after = chooseEvent(run, "descend");
    expect(after.hp).toBe(61 - 30);
    const basics = after.deck.filter((c) => c.id === "quill" || c.id === "shelf");
    expect(basics.length).toBe(9);
    expect(basics.every((c) => c.up)).toBe(true);
    expect(after.deck.filter((c) => c.id !== "quill" && c.id !== "shelf").every((c) => !c.up)).toBe(true);
    // 체력이 10 이하이면 고를 수 없습니다.
    expect(chooseEvent({ ...run, hp: 10 }, "descend").event).toBe("inanna");
  });

  it("후예의 활은 그 무구를 주고, 이미 있으면 다른 무구를, 자리가 차면 고를 수 없습니다", () => {
    const base = { ...createRun({ seed: 4, guide: "greek" }), phase: "event", event: "houyi", armaments: ["aegis"] };
    expect(chooseEvent(base, "bow").armaments).toEqual(["aegis", "yi-bow"]);
    const other = chooseEvent({ ...base, armaments: ["yi-bow"] }, "bow").armaments;
    expect(other).toHaveLength(2);
    expect(other[0]).toBe("yi-bow");
    expect(other[1]).not.toBe("yi-bow");
    const full = { ...base, armaments: ["aegis", "mjolnir", "gungnir"] };
    expect(chooseEvent(full, "bow").armaments).toEqual(full.armaments);
    // 히든 무구(영혼의 검)는 자리에 세지 않습니다.
    expect(chooseEvent({ ...base, armaments: ["aegis", "soul-sword"] }, "bow").armaments).toContain("yi-bow");
    expect(chooseEvent({ ...base, hp: 40 }, "sun").hp).toBe(55);
  });

  it("마우이의 낚싯바늘은 체력 5를 받고 기본 카드 한 장을 신·영웅 카드로 바꿉니다", () => {
    const run = { ...createRun({ seed: 4, guide: "hindu" }), phase: "event", event: "maui" };
    const after = chooseEvent(run, "fish");
    expect(after.hp).toBe(run.hp - 5);
    expect(after.deck).toHaveLength(run.deck.length);
    const basics = (/** @type {typeof run.deck} */ deck) => deck.filter((c) => c.id === "quill" || c.id === "shelf");
    expect(basics(after.deck)).toHaveLength(basics(run.deck).length - 1);
    expect(after.notice).toContain("바다에서");
  });
});

describe("보스", () => {
  it("장마다 후보 가운데 하나를 판의 시드로 고르고, 같은 시드면 같은 보스입니다", () => {
    const seen = { 1: new Set(), 2: new Set(), 3: new Set() };
    for (let seed = 1; seed <= 60; seed += 1)
      for (const act of /** @type {const} */ ([1, 2, 3])) {
        const boss = bossFor(seed, act);
        expect(ENCOUNTERS[act].boss.map((group) => group.join())).toContain(boss.join());
        expect(bossFor(seed, act)).toEqual(boss);
        seen[act].add(boss.join());
      }
    // 1·2장은 두 후보가 모두 나오고, 마지막 보스는 늘 영(零)입니다.
    expect([...seen[1]].sort()).toEqual(["humbaba", "hydra"]);
    expect([...seen[2]].sort()).toEqual(["apep", "orochi"]);
    expect([...seen[3]]).toEqual(["zero"]);
  });

  it("보스 칸에 들어가면 그 보스와 싸우고, 다른 선택이 보스를 바꾸지 않습니다", () => {
    const run = createRun({ seed: 11, guide: "greek" });
    const bossNode = run.map.rows[run.map.rows.length - 1][0];
    const before = { ...run, position: { row: run.map.rows.length - 2, lane: 1 }, rng: 12345 };
    const fought = enterNode(before, bossNode.id);
    expect(fought.combat?.enemies.map((e) => e.id)).toEqual(bossFor(11, 1));
    expect(enterNode({ ...before, rng: 999 }, bossNode.id).combat?.enemies.map((e) => e.id)).toEqual(bossFor(11, 1));
  });
});

describe("히든 사건 붉은 방", () => {
  /** 첫 줄 칸을 모두 사건으로 바꾼 run @param {number} seed */
  const atEvent = (seed) => {
    const run = createRun({ seed, guide: "korean" });
    run.map = {
      ...run.map,
      rows: run.map.rows.map((row, i) => (i === 0 ? row.map((n) => ({ ...n, type: "event" })) : row)),
    };
    return { run, nodeId: run.map.rows[0][0].id };
  };

  it("사건 칸에서 드물게 열리고, 유신이 덱에 있으면 열리지 않습니다", () => {
    const events = Array.from({ length: 300 }, (_, i) => {
      const { run, nodeId } = atEvent(i + 1);
      return enterNode(run, nodeId).event;
    });
    const hidden = events.filter((e) => e === "crimson").length;
    expect(hidden).toBeGreaterThan(5);
    expect(hidden).toBeLessThan(60);

    const seed = events.indexOf("crimson") + 1;
    const { run, nodeId } = atEvent(seed);
    run.deck.push({ uid: "y", id: "yushin", up: false });
    expect(enterNode(run, nodeId).event).not.toBe("crimson");
  });

  it("오늘의 신화에서는 열리지 않습니다", () => {
    const events = Array.from({ length: 200 }, (_, i) => {
      const { run, nodeId } = atEvent(i + 1);
      run.daily = "2026-11-10";
      return enterNode(run, nodeId).event;
    });
    expect(events).not.toContain("crimson");
  });

  it("영혼의 검은 무구 자리에 세지 않아 보통 무구를 세 점까지 모읍니다", () => {
    /** @param {string[]} armaments @param {string} offer */
    const offered = (armaments, offer) => ({
      ...createRun({ seed: 3, guide: "norse", hidden: true }),
      armaments,
      reward: {
        title: "",
        cards: [],
        relics: [],
        relicPick: false,
        cardTaken: false,
        relicTaken: false,
        armaments: [offer],
        armamentTaken: false,
      },
    });
    const third = takeArmament(offered(["mjolnir", "gungnir", "soul-sword"], "aegis"), "aegis");
    expect(third.armaments).toEqual(["mjolnir", "gungnir", "soul-sword", "aegis"]);
    const fourth = takeArmament(offered(third.armaments, "trident"), "trident");
    expect(fourth.armaments).not.toContain("trident");
  });

  it("사내를 따르면 최대 체력 10을 잃고 유신과 영혼의 검을 얻습니다 (무구 자리를 넘어도)", () => {
    let run = { ...createRun({ seed: 6, guide: "korean" }), phase: "event", event: "crimson" };
    run.armaments = ["mjolnir", "gungnir", "aegis"];
    const maxHp = run.maxHp;
    run = chooseEvent(run, "follow");
    expect(run.maxHp).toBe(maxHp - 10);
    expect(run.deck.some((c) => c.id === "yushin")).toBe(true);
    expect(run.armaments).toEqual(["mjolnir", "gungnir", "aegis", "soul-sword"]);
  });
});

describe("자동 플레이", () => {
  it("여러 시드로 한 판을 끝까지 막힘 없이 진행합니다", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const rng = createRng(seed * 7);
      const run = autoRun(createRun({ seed, guide: guideOptions(seed)[0].slug }), () => rng.float());
      expect(["victory", "defeat"], `seed ${seed}`).toContain(run.phase);
    }
  });
});

describe("전장", () => {
  it("장마다 그 영역의 전장 하나를 시드로 정합니다", () => {
    const run = createRun({ seed: 11, guide: "greek" });
    expect(getBattlefield(run.fields?.[1] ?? "").realm).toBe("sanctuary");
    expect(getBattlefield(run.fields?.[2] ?? "").realm).toBe("divine");
    expect(getBattlefield(run.fields?.[3] ?? "").realm).toBe("outer");
    expect(createRun({ seed: 11, guide: "norse" }).fields).toEqual(run.fields);
    expect(currentField(run).id).toBe(run.fields?.[1]);
  });

  it("전투에 지금 장의 전장을 넘깁니다", () => {
    const run = createRun({ seed: 5, guide: "greek" });
    const node = run.map.rows[0][0];
    const next = enterNode(run, node.id);
    expect(next.combat?.field?.id).toBe(run.fields?.[1]);
  });

  it("이차원의 균열에서는 다른 영역의 전장이 겹치고, 이기면 유물 둘 가운데 하나를 고릅니다", () => {
    const run = createRun({ seed: 9, guide: "greek" });
    run.map = {
      ...run.map,
      rows: run.map.rows.map((row, i) => (i === 0 ? row.map((n) => ({ ...n, type: "rift" })) : row)),
    };
    const inRift = enterNode(run, run.map.rows[0][0].id);
    expect(inRift.combat?.tier).toBe("elite");
    expect(inRift.combat?.field?.name).toMatch(/^이차원 · /);
    expect(getBattlefield(inRift.combat?.field?.id ?? "").realm).not.toBe("sanctuary");
    const won = updateCombat(inRift, { .../** @type {any} */ (inRift.combat), outcome: "win" });
    expect(won.reward?.title).toBe("균열을 닫았습니다");
    expect(won.reward?.relicPick).toBe(true);
    expect(won.rift).toBeNull();
  });

  it("전장이 생기기 전의 저장도 시드로 전장을 정해 이어 갑니다", () => {
    const saved = /** @type {any} */ (createRun({ seed: 7, guide: "greek" }));
    delete saved.fields;
    expect(migrateRun(saved)?.fields).toEqual(fieldsFor(7));
  });
});

describe("장착", () => {
  const gearRun = () => {
    const run = createRun({ seed: 2, guide: "norse" });
    const odin = { uid: "odin-x", id: "odin", up: false };
    const sleipnir = { uid: "sleip-x", id: "sleipnir", up: false };
    return openGear({ ...run, deck: [...run.deck, odin, sleipnir], armaments: ["mjolnir", "gungnir"] });
  };

  it("무구를 끼우면 사서의 무구 목록에서 빠지고, 다른 카드로 옮겨 끼울 수 있습니다", () => {
    let run = equipArm(gearRun(), "odin-x", "gungnir");
    expect(run.deck.find((c) => c.uid === "odin-x")?.gear?.arm).toBe("gungnir");
    expect(equippedArms(run)).toEqual(["gungnir"]);
    run = equipArm(run, "sleip-x", "gungnir");
    expect(run.deck.find((c) => c.uid === "odin-x")?.gear).toBeUndefined();
    expect(run.deck.find((c) => c.uid === "sleip-x")?.gear?.arm).toBe("gungnir");
  });

  it("탈것을 끼우면 덱에서 빠져 한 장이 되고, 빼면 돌아옵니다", () => {
    const before = gearRun();
    const on = equipPartner(before, "odin-x", "sleip-x");
    expect(on.deck).toHaveLength(before.deck.length - 1);
    expect(on.deck.find((c) => c.uid === "odin-x")?.gear?.partner?.id).toBe("sleipnir");
    const off = equipPartner(on, "odin-x", null);
    expect(off.deck).toHaveLength(before.deck.length);
    expect(off.deck.find((c) => c.uid === "odin-x")?.gear).toBeUndefined();
  });

  it("탈것·동반자가 아닌 카드나 기본 카드에는 끼울 수 없습니다", () => {
    const run = gearRun();
    const quill = run.deck.find((c) => c.id === "quill");
    expect(equipPartner(run, "odin-x", /** @type {string} */ (quill?.uid))).toBe(run);
    expect(equipArm(run, /** @type {string} */ (quill?.uid), "mjolnir")).toBe(run);
  });

  it("장착 화면을 닫으면 지도로 돌아갑니다", () => {
    expect(closeGear(gearRun()).phase).toBe("map");
  });
});
