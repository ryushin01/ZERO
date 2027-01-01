// 무구 그림(armamentArt) 테스트. 대부분 "데이터 검사"입니다: 무구마다 그림이 빠지지 않았는지 커밋된 자료로 확인합니다.
// 빠진 것을 찾을 때는 "빠진 것의 id 목록"을 만들어 빈 목록과 견줍니다. 실패하면 무엇이 빠졌는지 바로 보입니다.
import { describe, expect, it } from "vitest";

import { hasArtwork } from "#shared/ui/artwork/index.js";

import lore from "../data/lore.json" with { type: "json" };
import relics from "../data/relics.json" with { type: "json" };
import { armamentIdOf } from "../model/ark.js";
import { ARMAMENTS, HIDDEN_ARMAMENTS } from "../model/armaments.js";
import { armamentArt } from "./illustration.js";

describe("armamentArt", () => {
  // 모든 무구(히든 포함)에서 그림이 없는 것을 추려 빈 목록인지 봅니다.
  it("히든 무구까지 무구마다 그림이 있습니다", () => {
    const all = [...ARMAMENTS, ...HIDDEN_ARMAMENTS];
    expect(all.filter((arm) => !armamentArt(arm)).map((arm) => arm.id)).toEqual([]);
  });

  // 제 그림이 있어야 하는 무구: ZERO가 손으로 만든 것(ark 표시 없음)과, Ark 유물 가운데 자료 그림이 있는 것
  it("ZERO가 만든 무구와 Ark에 자료 그림이 있는 유물은 제 그림을 씁니다", () => {
    const tuned = ARMAMENTS.filter((arm) => !arm.ark).map((arm) => arm.id);
    const pictured = relics
      .filter((relic) => /** @type {Record<string, { exhibitId: string | null }>} */ (lore)[relic.slug].exhibitId)
      .map((relic) => armamentIdOf(relic.slug));
    const missing = [...new Set([...tuned, ...pictured])].filter((id) => id && !hasArtwork(`arm:${id}`));
    expect(missing).toEqual([]);
  });

  // 제 그림이 없는 유물은 그림이 있는 첫 번째 주인의 카드 그림을 대신 씁니다. 그런 무구가 지금 하나도 없으면 볼 것이 없어 그냥 끝냅니다(return).
  it("그림이 없는 유물은 그림이 있는 첫 번째 주인의 카드 그림을 씁니다", () => {
    const bare = ARMAMENTS.filter((arm) => arm.ark && !hasArtwork(`arm:${arm.id}`));
    for (const arm of bare) {
      const owner = arm.owners.find((id) => hasArtwork(`figure:${id}`));
      expect(armamentArt(arm)?.src, arm.id).toContain(owner ? `figure-${owner}` : "card-shelf");
    }
  });
});
