// 결속(탈것·동반자 짝) 테스트. 짝은 Ark에서 받고(bonds.json), 효과는 ZERO의 규칙(bonds.js)에 있습니다.
// 새 짝이 Ark에 생겼는데 ZERO에 효과가 없으면 여기서 실패해 동기화가 멈춥니다.
import { describe, expect, it } from "vitest";

import arkBonds from "../data/bonds.json" with { type: "json" };

import { bondEffects, BONDS, PARTNERS } from "./bonds.js";

describe("결속", () => {
  // 짝의 수가 같고, 대표 짝(오딘·슬레이프니르)의 효과가 기대와 같은지
  it("Ark의 짝마다 ZERO의 효과가 있습니다", () => {
    expect(BONDS).toHaveLength(arkBonds.length);
    expect(BONDS.find((b) => b.rider === "odin" && b.partner === "sleipnir")).toMatchObject({
      relation: "mount",
      costDelta: -1,
    });
  });

  // Ark가 말하는 관계(탈것·동반자)와 ZERO의 분류가 같은지
  it("Ark의 짝은 모두 끼울 수 있는 탈것·동반자이고, 관계도 같습니다", () => {
    for (const bond of arkBonds) {
      const partner = PARTNERS.find((p) => p.slug === bond.partner);
      expect(partner?.relation, bond.partner).toBe(bond.relation);
    }
  });

  // 신화 속 짝이 아닌 조합(토르와 슬레이프니르)은 탈것 자체의 기본 키워드만 받습니다.
  it("짝이 아니면 탈것·동반자의 키워드를 씁니다", () => {
    expect(bondEffects("thor", "sleipnir")).toMatchObject({ title: "선제", innate: true, costDelta: 0 });
  });
});
