import { describe, expect, it } from "vitest";

import { BALANCE_KIND, emptyBalance, mergeBalance, parseBalance } from "./index.js";

const file = (patch) => ({ kind: BALANCE_KIND, version: 1, ...patch });

describe("밸런스 패치 검사", () => {
  it("모양이 맞는 패치는 그대로 남기고 오류가 없습니다", () => {
    const { value, errors } = parseBalance(
      file({
        cards: { zeus: { cost: 1, rarity: "rare", effects: [{ op: "damage", value: 9, all: true }], released: false } },
        armaments: { mjolnir: { cooldown: 3, effects: [{ op: "damage", value: 10, pierce: true }] } },
        enemies: { hydra: { hp: [80, 90] } },
        battlefields: { avalon: { value: 3, enabled: false } },
        bosses: { 1: ["hydra"] },
        daily: { "2026-11-27": { seed: 42 } },
      }),
    );
    expect(errors).toEqual([]);
    expect(value.cards.zeus).toEqual({
      cost: 1,
      rarity: "rare",
      effects: [{ op: "damage", value: 9, all: true }],
      released: false,
    });
    expect(value.armaments.mjolnir.effects).toEqual([{ op: "damage", value: 10, pierce: true }]);
    expect(value.bosses["1"]).toEqual(["hydra"]);
    expect(value.daily["2026-11-27"]).toEqual({ seed: 42 });
  });

  it("ZERO 밸런스 파일이 아니면 아무것도 쓰지 않습니다", () => {
    const { value, errors } = parseBalance({ kind: "zero-records", version: 1, cards: { zeus: { cost: 0 } } });
    expect(errors).toHaveLength(1);
    expect(value).toEqual(emptyBalance());
  });

  it("틀린 값은 그 항목만 버리고 이유를 적습니다", () => {
    const { value, errors } = parseBalance(
      file({
        cards: {
          zeus: { cost: 12 },
          athena: { effects: [{ op: "explode", value: 3 }] },
          apollo: { cost: 0 },
          "Bad Id": { cost: 1 },
        },
        enemies: { hydra: { hp: [90, 80] } },
        daily: { tomorrow: { seed: 1 } },
      }),
    );
    expect(Object.keys(value.cards)).toEqual(["apollo"]);
    expect(value.enemies).toEqual({});
    expect(value.daily).toEqual({});
    expect(errors.join("\n")).toMatch(/cards\.zeus\.cost/);
    expect(errors.join("\n")).toMatch(/cards\.athena\.effects\[0\]/);
    expect(errors.join("\n")).toMatch(/enemies\.hydra\.hp/);
    expect(errors).toHaveLength(5);
  });

  it("카드 효과에는 무구만 쓰는 씻어 내기(cleanse)를 넣을 수 없습니다", () => {
    const { errors } = parseBalance(file({ cards: { zeus: { effects: [{ op: "cleanse", value: 1 }] } } }));
    expect(errors).toHaveLength(1);
    expect(parseBalance(file({ armaments: { mjolnir: { effects: [{ op: "cleanse", value: 1 }] } } })).errors).toEqual(
      [],
    );
  });
});

describe("밸런스 패치 덮기", () => {
  it("항목마다 필드 단위로 위 패치가 아래 패치를 덮습니다", () => {
    const below = { ...emptyBalance(), cards: { zeus: { cost: 1, released: false } }, bosses: { 1: ["hydra"] } };
    const above = { ...emptyBalance(), cards: { zeus: { cost: 0 }, athena: { cost: 2 } } };
    const merged = mergeBalance(below, above);
    expect(merged.cards).toEqual({ zeus: { cost: 0, released: false }, athena: { cost: 2 } });
    expect(merged.bosses).toEqual({ 1: ["hydra"] });
  });
});
