// 무구의 주인 표기 테스트. 버그를 고치며 넣은 검사입니다: Ark가 인물의 표기를 바꾸자 카드와 무구에 다른 이름이 보였습니다.
// `#entities/figure/@x/armament.js`: 엔티티끼리는 교차 공개 API(@x)로만 서로를 읽습니다(FSD 규칙).
import { describe, expect, it } from "vitest";

import { getFigure } from "#entities/figure/@x/armament.js";

import { BASE_ARMAMENTS } from "./armaments.js";

describe("무구의 주인 표기", () => {
  it("주인 표기에는 첫 번째 주인의 지금 이름(Ark의 표기)이 들어 있습니다", () => {
    // Ark가 인물의 표기를 바꾸면(아서 왕 → 아더 왕) 카드와 무구에 다른 이름이 보이게 됩니다.
    // 여러 신이 함께 드는 무구는 주인을 묶어 부릅니다(와스 홀: "이집트의 신들"). 그런 무구는 검사에서 뺍니다.
    const grouped = new Set(["was"]);
    // 주인 표기(owner)에 첫 번째 주인의 지금 이름이 들어 있지 않은 무구를 "무구 이름: 표기" 글로 모읍니다.
    const stale = BASE_ARMAMENTS.filter((arm) => {
      if (grouped.has(arm.id)) return false;
      const lead = arm.owners[0] ? getFigure(arm.owners[0]) : undefined;
      return lead && !arm.owner.includes(lead.name);
    }).map((arm) => `${arm.name}: ${arm.owner}`);
    expect(stale).toEqual([]);
  });
});
