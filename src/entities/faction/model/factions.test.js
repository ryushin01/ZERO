// 세력(factions.js) 테스트. 덱에 같은 신화 계열의 카드가 모이면 그 계열의 효과가 켜집니다.
import { describe, expect, it } from "vitest";

import { describePerk, factionOf, factionStatus, perksOf } from "./factions.js";

describe("세력", () => {
  // 큰 계열은 자기만의 세력 이름과 효과가 있습니다.
  it("신이 많은 계열은 고유한 세력을 가집니다", () => {
    expect(factionOf("korean")).toMatchObject({ name: "한국 신화", title: "홍익인간", perk: "turnHeal" });
    expect(factionOf("norse")).toMatchObject({ title: "아스가르드", perk: "startStrength" });
  });

  // 작은 계열은 속한 신화권(북방·아프리카 등)의 공통 세력을 씁니다.
  it("작은 계열은 신화권의 공통 세력을 씁니다", () => {
    expect(factionOf("baltic")).toMatchObject({ title: "북방의 전사들" });
    expect(factionOf("yoruba")).toMatchObject({ title: "오리샤의 길" });
  });

  // 덱의 카드 계열 목록을 주면(기본 카드는 null) 계열마다 장수를 세어 단계를 매기고, 높은 단계부터 놓습니다.
  it("3장이면 1단계, 5장이면 2단계", () => {
    const status = factionStatus(["korean", "korean", "korean", "norse", "norse", "norse", "norse", "norse", null]);
    expect(status.map((s) => [s.pantheon, s.tier])).toEqual([
      ["norse", 2],
      ["korean", 1],
    ]);
    expect(perksOf(status)).toEqual({ startStrength: 2, turnHeal: 1 });
  });

  // 3장이 안 되면 아무 효과도 없습니다.
  it("2장 이하는 효과가 없습니다", () => {
    expect(perksOf(factionStatus(["greek", "greek"]))).toEqual({});
  });

  // 효과를 화면의 문장으로
  it("모든 효과를 문장으로 풉니다", () => {
    expect(describePerk("turnHeal", 2)).toBe("매 턴 시작에 체력 2 회복");
  });
});

// ZERO가 더한 전설 계열(아더왕 전설 등)도 빠짐없이 세력이 있는지
describe("전설 확장의 세력", () => {
  // 새 계열이 Ark에 생겼는데 세력 규칙이 없으면 여기서 실패합니다. await import(): 테스트 안에서 필요할 때 모듈을 불러옵니다.
  it("모든 신화 계열에 세력이 있습니다", async () => {
    const { PANTHEONS } = await import("#entities/figure/@x/faction.js");
    for (const p of PANTHEONS) expect(factionOf(p.slug).title, p.slug).toBeTruthy();
  });

  it("아더왕 전설은 원탁의 기사입니다", () => {
    expect(factionOf("arthurian")).toMatchObject({ title: "원탁의 기사", perk: "turnBlock" });
  });
});
