import { describe, expect, it } from "vitest";

import { getFigure } from "#entities/figure/@x/armament.js";

import { BASE_ARMAMENTS } from "./armaments.js";

describe("무구의 주인 표기", () => {
  it("주인 표기에는 첫 번째 주인의 지금 이름(Ark의 표기)이 들어 있습니다", () => {
    // Ark가 인물의 표기를 바꾸면(아서 왕 → 아더 왕) 카드와 무구에 다른 이름이 보이게 됩니다.
    // 여러 신이 함께 드는 무구는 주인을 묶어 부릅니다(와스 홀: "이집트의 신들").
    const grouped = new Set(["was"]);
    const stale = BASE_ARMAMENTS.filter((arm) => {
      if (grouped.has(arm.id)) return false;
      const lead = arm.owners[0] ? getFigure(arm.owners[0]) : undefined;
      return lead && !arm.owner.includes(lead.name);
    }).map((arm) => `${arm.name}: ${arm.owner}`);
    expect(stale).toEqual([]);
  });
});
