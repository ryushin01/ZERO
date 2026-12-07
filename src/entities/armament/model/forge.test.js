// 무구 만들기(forge.js)와 Ark 유물 대응(ark.js) 테스트.
// Ark 유물은 이야기만 있고 게임 수치가 없으므로, ZERO가 생김새(검·창·방패…)와 주인의 속성으로 수치를 계산합니다.
// 앞 묶음은 커밋된 데이터 전체를 훑는 검사, 뒤 두 묶음은 규칙 함수의 동작입니다.
import { describe, expect, it } from "vitest";

import { getFigure } from "#entities/figure/@x/armament.js";

import lore from "../data/lore.json" with { type: "json" };
import relics from "../data/relics.json" with { type: "json" };
import { ARK_ALIASES, ARK_TREASURES, armamentIdOf, formOf, RELIC_FOES } from "./ark.js";
import { ARMAMENTS, HIDDEN_ARMAMENTS } from "./armaments.js";
import { forgeEffects, FORMS } from "./forge.js";

describe("Ark 유물에서 온 무구", () => {
  // 유물마다: 보물로 분류한 것은 무구가 되지 않고(null), 나머지는 모두 무구 목록에 있어야 합니다.
  // expect(값, 설명): 둘째 인수는 실패했을 때 보여 줄 말(어느 유물에서 실패했는지)
  it("Ark 유물은 보물과 같은 것만 빼고 모두 무구가 되며, 무구 id는 겹치지 않습니다", () => {
    const ids = new Set(ARMAMENTS.map((arm) => arm.id));
    for (const relic of relics) {
      const id = armamentIdOf(relic.slug);
      if (Object.hasOwn(ARK_TREASURES, relic.slug)) expect(id, relic.slug).toBeNull();
      else expect(ids.has(/** @type {string} */ (id)), relic.slug).toBe(true);
    }
    // id가 겹치지 않는지: Set에 넣었을 때 개수가 줄지 않아야 합니다.
    const all = [...ARMAMENTS, ...HIDDEN_ARMAMENTS].map((arm) => arm.id);
    expect(new Set(all).size).toBe(all.length);
  });

  // Ark에 같은 유물이 생기기 전에 ZERO가 먼저 만든 무구(묠니르 등)는 손으로 맞춘 수치를 그대로 둡니다.
  it("ZERO가 먼저 만든 무구와 같은 유물은 ZERO의 무구와 수치를 그대로 씁니다", () => {
    for (const [slug, id] of Object.entries(ARK_ALIASES)) {
      expect(relics.some((relic) => relic.slug === slug)).toBe(true);
      expect(ARMAMENTS.find((arm) => arm.id === id)?.ark).toBeUndefined();
    }
    expect(ARMAMENTS.find((arm) => arm.id === "mjolnir")).toMatchObject({ bonus: "return", owners: ["thor"] });
  });

  // 동기화 때 미리 가려 둔 생김새(relics.json의 form)가 지금 규칙의 결과와 같은지
  it("유물의 생김새는 지금 판별 규칙과 같습니다 (규칙을 바꿨으면 pnpm sync:ark로 다시 가립니다)", () => {
    for (const relic of relics) {
      const nameEn = /** @type {Record<string, { nameEn: string }>} */ (lore)[relic.slug].nameEn;
      expect(relic.form, relic.slug).toBe(formOf({ ...relic, nameEn }));
    }
  });

  // 유물마다 이야기 기록이 하나씩 있고, 유래·힘·출전이 비어 있지 않은지
  it("이야기 파일은 유물마다 유래·힘·대가·출전을 담습니다", () => {
    expect(Object.keys(lore).sort()).toEqual(relics.map((relic) => relic.slug).sort());
    for (const record of Object.values(lore)) expect(record.origin && record.power && record.source).toBeTruthy();
  });

  // 주인이 실제로 있는 인물인지, 계열이 첫 번째 주인을 따르는지, 비용·대기시간이 생김새의 값인지
  it("무구마다 있는 인물이 주인이고, 첫 번째 주인의 계열을 따릅니다", () => {
    for (const arm of ARMAMENTS.filter((a) => a.ark)) {
      expect(arm.owners.length, arm.id).toBeGreaterThan(0);
      for (const slug of arm.owners) expect(getFigure(slug), `${arm.id} → ${slug}`).toBeDefined();
      expect(arm.pantheon).toBe(getFigure(arm.owners[0])?.pantheonSlug);
      expect(FORMS[/** @type {import("./ark.js").Form} */ (arm.form)]).toMatchObject({
        cost: arm.cost,
        cooldown: arm.cooldown,
      });
    }
  });

  // 이야기에 이름이 나온다고 다 주인은 아닙니다(그 무기에 쓰러진 쪽 등). 그런 인물은 주인에서 뺍니다.
  it("유물 이야기에서 주인과 맞선 인물은 주인으로 치지 않습니다", () => {
    for (const [slug, foes] of Object.entries(RELIC_FOES)) {
      const arm = ARMAMENTS.find((a) => a.ark === slug);
      expect(arm, slug).toBeDefined();
      for (const foe of foes) expect(arm?.owners).not.toContain(foe);
    }
    expect(ARMAMENTS.find((a) => a.ark === "totsuka-no-tsurugi")?.owner).toBe("스사노오");
  });
});

// formOf: 유물의 이름과 종류로 생김새를 가리는 규칙
describe("생김새", () => {
  // "누아다의 칼" → 칼, "루의 창" → 창처럼 이름의 끝 낱말을 먼저 보고, 안 되면 영어 이름, 그래도 안 되면 종류로 정합니다.
  it("한국어 이름의 끝 낱말, 영어 이름, 종류 순으로 가립니다", () => {
    expect(formOf({ slug: "x", name: "누아다의 칼", nameEn: "Sword of Nuada", kind: "weapon" })).toBe("blade");
    expect(formOf({ slug: "x", name: "루의 창", nameEn: "Spear of Lugh", kind: "weapon" })).toBe("spear");
    expect(formOf({ slug: "x", name: "칸텔레", nameEn: "Kantele", kind: "tool" })).toBe("lyre");
    expect(formOf({ slug: "x", name: "케라우노스", nameEn: "Thunderbolt of Zeus", kind: "weapon" })).toBe("bolt");
    expect(formOf({ slug: "x", name: "이름 없는 보물", nameEn: "Nameless", kind: "treasure" })).toBe("hoard");

    // 도구인데 이름으로 가리지 못하면 주인의 속성을 따릅니다(null)
    expect(formOf({ slug: "x", name: "이름 없는 도구", nameEn: "Nameless", kind: "tool" })).toBeNull();
  });

  // 이름에 실마리가 없는 유물은 이야기를 읽고 정해 둔 표를 씁니다.
  it("이름만으로 가리기 어려운 유물은 이야기를 읽고 정해 둔 생김새를 씁니다", () => {
    expect(formOf({ slug: "parashu", name: "파라슈", nameEn: "Parashu", kind: "weapon" })).toBe("blunt");
    expect(formOf({ slug: "pinaka", name: "피나카", nameEn: "Pinaka", kind: "weapon" })).toBe("bow");
  });
});

// forgeEffects(생김새, 주인의 속성): 무구의 효과 목록을 계산
describe("수치", () => {
  // 전투 속성이면 생김새의 효과 그대로, 다른 속성이면 주 효과를 줄이고 그 속성다운 작은 효과를 덧붙입니다.
  it("전투의 신은 무기를 온전히 휘두르고, 다른 계열은 주 효과를 줄여 작은 효과를 덧붙입니다", () => {
    expect(forgeEffects("blade", "war")).toEqual([{ op: "damage", value: 10 }]);
    expect(forgeEffects("blade", "wisdom")).toEqual([
      { op: "damage", value: 8 },
      { op: "draw", value: 1 },
    ]);
    expect(forgeEffects("blade", "doom")).toEqual([
      { op: "damage", value: 8 },
      { op: "erosion", value: 3 },
    ]);
  });

  // 덧붙이는 효과는 생김새에 맞게 바뀝니다(모두를 치는 무기에는 모두에게 걸리는 효과).
  it("모두를 치는 무기에는 침식 대신 모두에게 취약을, 방어구에는 같은 효과를 합칩니다", () => {
    expect(forgeEffects("blunt", "doom")).toEqual([
      { op: "damage", value: 5, all: true },
      { op: "vulnerable", value: 1, all: true },
    ]);
    expect(forgeEffects("shield", "doom")).toEqual([
      { op: "block", value: 10 },
      { op: "weak", value: 2, all: true },
    ]);
    expect(forgeEffects("armor", "guard")).toEqual([{ op: "block", value: 14 }]);
  });

  // 두루마리·영약 같은 도구는 속성과 상관없이 정해진 효과
  it("도구와 보물은 주인의 계열과 상관없이 생김새의 효과를 씁니다", () => {
    expect(forgeEffects("scroll", "war")).toEqual(FORMS.scroll.effects);
    expect(forgeEffects("elixir", "doom")).toEqual(FORMS.elixir.effects);
  });
});
