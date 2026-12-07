// 인물 데이터(figures.js) 테스트. Ark에서 받은 인물과 ZERO의 전설 확장이 겹치지 않고 합쳐지는지,
// 긴 글·그림이 "첫 화면 묶음 밖"에 따로 있는지를 봅니다.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import figureData from "../data/figures.json" with { type: "json" };
import art from "../data/art.json" with { type: "json" };
import summaries from "../data/summaries.json" with { type: "json" };

// 전설 확장 원본(게임에는 pnpm legends가 고른 것만 들어감). 테스트는 저장소 맨 위에서 돕니다.
const legendData = JSON.parse(readFileSync(join(process.cwd(), "scripts/legends/legends.json"), "utf8"));

import { FIGURES, getFigure, getSummary, loadSummaries } from "./figures.js";
import { PANTHEON_REGION } from "./regions.js";

describe("신과 영웅", () => {
  // 전설 확장의 인물이 나중에 Ark에 들어오면 Ark의 기록을 쓰되(중복 없이 한 번), 희귀도는 ZERO가 정한 것을 지킵니다.
  it("전설 확장의 인물은 한 번씩만 들어가고, Ark에 있으면 Ark의 기록을 따릅니다", () => {
    const ark = new Set(figureData.map((f) => f.slug));
    for (const legend of legendData.figures) {
      const found = FIGURES.filter((f) => f.slug === legend.slug);
      expect(found, legend.slug).toHaveLength(1);
      expect(found[0].source).toBe(ark.has(legend.slug) ? "ark" : "zero");
      expect(found[0].rarity).toBe(legend.rarity);
    }
  });

  // 대표 사례
  it("Ark로 옮겨 간 아킬레우스는 전설 희귀도를 지킵니다", () => {
    expect(getFigure("achilles")).toMatchObject({ source: "ark", rarity: "legend" });
  });

  // 소개 글은 figures.json에 없고 summaries.json에 따로 있습니다. 받기 전에는 undefined, 받은 뒤(loadSummaries)에 꺼낼 수 있습니다.
  it("Ark 인물의 소개는 첫 화면 묶음 밖의 파일에 따로 두고, 받은 뒤에 꺼내 씁니다", async () => {
    for (const figure of figureData) {
      expect(figure, figure.slug).not.toHaveProperty("summary");
      expect(/** @type {Record<string, string>} */ (summaries)[figure.slug], figure.slug).toBeTruthy();
    }
    expect(getSummary("zeus")).toBeUndefined();
    await loadSummaries();
    expect(getSummary("zeus")).toBe(summaries.zeus);
  });

  // 새 계열에 신화권이 없으면 세력의 기본 효과를 정할 수 없으므로 여기서 실패합니다.
  it("Ark의 신화 계열은 모두 신화권이 정해져 있습니다 (세력 효과의 기본값)", () => {
    const missing = [...new Set(FIGURES.map((f) => f.pantheonSlug))].filter((slug) => !PANTHEON_REGION[slug]);
    expect(missing).toEqual([]);
  });
});

// 오프라인을 지키는 데이터 검사
describe("Ark 소장 자료", () => {
  // 바깥 주소를 가리키는 그림이 없고, 가리키는 파일이 실제로 public/art에 있는지
  it("그림은 모두 저장소(public/art)의 파일이라, 바깥 연결이 끊겨도 카드 상세에 뜹니다", () => {
    const remote = Object.entries(art).filter(([, item]) => !item.src.startsWith("/art/"));
    expect(remote.map(([slug]) => slug)).toEqual([]);
    const missing = Object.values(art)
      .map((item) => join(process.cwd(), "public", item.src))
      .filter((path) => !existsSync(path));
    expect(missing).toEqual([]);
  });
});
