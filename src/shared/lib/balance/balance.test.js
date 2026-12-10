// 밸런스 패치(shared/lib/balance) 테스트. 백오피스가 만든 패치 파일은 "바깥에서 온 값"이라 모양을 검사한 뒤에만 씁니다.
// parseBalance: 검사해 { value(쓸 수 있는 부분), errors(버린 이유) }를 돌려줌 / mergeBalance: 패치 둘을 겹침
import { describe, expect, it, vi } from "vitest";

import { BALANCE_KIND, emptyBalance, mergeBalance, parseBalance, readStoredBalance } from "./index.js";

// 테스트용 패치 파일을 만드는 도우미: 종류 표시와 버전을 붙입니다.
const file = (patch) => ({ kind: BALANCE_KIND, version: 1, ...patch });

describe("밸런스 패치 검사", () => {
  // 올바른 패치는 그대로 통과합니다(카드·무구·괴물·전장·보스·오늘의 신화).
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

  // 종류 표시(kind)가 다른 파일(예: 기록 파일)은 통째로 거절합니다.
  it("ZERO 밸런스 파일이 아니면 아무것도 쓰지 않습니다", () => {
    const { value, errors } = parseBalance({ kind: "zero-records", version: 1, cards: { zeus: { cost: 0 } } });
    expect(errors).toHaveLength(1);
    expect(value).toEqual(emptyBalance());
  });

  // 틀린 항목만 버리고 나머지는 살립니다. 오류 문구에는 어디가 틀렸는지(경로)가 들어갑니다.
  // 틀린 것 다섯: 비용 12(범위 밖), 모르는 효과 explode, 잘못된 아이디 "Bad Id", 체력 범위가 거꾸로, 날짜가 아닌 열쇠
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

  // 정화(cleanse)는 무구 전용 효과라 카드에는 넣을 수 없고 무구에는 넣을 수 있습니다.
  it("카드 효과에는 무구만 쓰는 씻어 내기(cleanse)를 넣을 수 없습니다", () => {
    const { errors } = parseBalance(file({ cards: { zeus: { effects: [{ op: "cleanse", value: 1 }] } } }));
    expect(errors).toHaveLength(1);
    expect(parseBalance(file({ armaments: { mjolnir: { effects: [{ op: "cleanse", value: 1 }] } } })).errors).toEqual(
      [],
    );
  });
});

// 저장소 파일(아래) 위에 브라우저 저장소의 패치(위)를 덮는 규칙
describe("밸런스 패치 덮기", () => {
  // 같은 카드라도 필드 단위로 덮습니다: 위에 없는 필드(released)는 아래 값이 남습니다.
  it("항목마다 필드 단위로 위 패치가 아래 패치를 덮습니다", () => {
    const below = { ...emptyBalance(), cards: { zeus: { cost: 1, released: false } }, bosses: { 1: ["hydra"] } };
    const above = { ...emptyBalance(), cards: { zeus: { cost: 0 }, athena: { cost: 2 } } };
    const merged = mergeBalance(below, above);
    expect(merged.cards).toEqual({ zeus: { cost: 0, released: false }, athena: { cost: 2 } });
    expect(merged.bosses).toEqual({ 1: ["hydra"] });
  });
});

describe("피규어 게임 묶음", () => {
  const file = (skirmish) => ({ kind: BALANCE_KIND, version: 1, skirmish });

  it("정해진 항목과 범위 안의 값만 남깁니다", () => {
    const { value, errors } = parseBalance(
      file({ god: { hp: 12, move: 4 }, faith: { power: 2 }, army: { points: 30 } }),
    );
    expect(errors).toEqual([]);
    expect(value.skirmish).toEqual({ god: { hp: 12, move: 4 }, faith: { power: 2 }, army: { points: 30 } });
  });

  it("유신과 불사조의 군주는 체력을 60까지 고칠 수 있고, 일반 종류는 30까지입니다", () => {
    const ok = parseBalance(file({ ryushin: { hp: 50, atk: 5 }, phoenix: { hp: 20, move: 5 } }));
    expect(ok.errors).toEqual([]);
    expect(ok.value.skirmish).toEqual({ ryushin: { hp: 50, atk: 5 }, phoenix: { hp: 20, move: 5 } });
    expect(parseBalance(file({ ryushin: { hp: 61 } })).errors.join(" ")).toMatch(/1~60 사이의 정수/);
    expect(parseBalance(file({ god: { hp: 31 } })).errors.join(" ")).toMatch(/1~30 사이의 정수/);
  });

  it("없는 항목·없는 칸·범위 밖의 값은 버리고 이유를 적습니다", () => {
    const { value, errors } = parseBalance(
      file({ dragon: { hp: 3 }, god: { hp: 99 }, hero: { speed: 3 }, army: { points: 5 } }),
    );
    expect(value.skirmish).toEqual({});
    expect(errors).toHaveLength(4);
    expect(errors.join(" ")).toMatch(/없는 항목/);
    expect(errors.join(" ")).toMatch(/1~30 사이의 정수/);
    expect(errors.join(" ")).toMatch(/없는 칸/);
  });

  it("아래 패치 위에 위 패치를 칸 단위로 덮습니다", () => {
    const below = parseBalance(file({ god: { hp: 12 } })).value;
    const above = parseBalance(file({ god: { atk: 4 }, hero: { def: 3 } })).value;
    expect(mergeBalance(below, above).skirmish).toEqual({ god: { hp: 12, atk: 4 }, hero: { def: 3 } });
    expect(emptyBalance().skirmish).toEqual({});
  });

  // 히든 인물 id가 yushin에서 ryushin으로 바뀌기 전에 백오피스에서 저장한 패치도 버리지 않고 새 칸으로 읽어야 합니다.
  it("브라우저에 저장된 옛 패치의 yushin 칸을 ryushin으로 읽습니다", () => {
    const saved = JSON.stringify(file({ yushin: { hp: 50 } }));
    vi.stubGlobal("window", { localStorage: { getItem: () => saved } });
    try {
      expect(readStoredBalance().skirmish).toEqual({ ryushin: { hp: 50 } });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
