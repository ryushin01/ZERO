// 「교체 현황」 집계: 그림 대상 목록이 art/custom에 넣을 수 있는 이름과 같은지, 종류별 수와 모델 현황이 맞는지 봅니다.
import { describe, expect, it } from "vitest";

import { knownKeys } from "../../../../../scripts/custom-art.mjs";

import { artRows, artSummary, ART_KINDS, modelStatus, thumbOf } from "./status.js";

describe("그림 현황", () => {
  // 교체 폴더가 받는 이름(scripts/custom-art.mjs)과 화면의 대상이 어긋나면, 넣을 수 있는데 화면에 없는 대상이 생깁니다.
  it("대상 목록이 교체 폴더가 받는 이름과 같습니다", async () => {
    const keys = artRows().map((row) => row.key);
    expect(new Set(keys)).toEqual(await knownKeys());
  });

  it("종류마다 대상 수가 교체·기본·없음의 합이고, 종류 순서는 표의 순서입니다", () => {
    const summary = artSummary(artRows());
    expect(summary.map((s) => s.kind)).toEqual(ART_KINDS.map(([kind]) => kind));
    for (const s of summary) expect(s.custom + s.fallback + s.missing).toBe(s.total);
  });

  // 히든 카드 유신은 Commons 그림이 없지만 허락받은 그림 파일이 있으므로 "그림 없음"이 아닙니다.
  it("히든 카드의 인물은 허락받은 그림 파일을 기본 그림으로 셉니다", () => {
    expect(artRows().find((row) => row.key === "figure:ryushin")?.source).not.toBeNull();
  });
});

describe("그림 미리보기", () => {
  const row = (/** @type {string} */ key) =>
    /** @type {import("./status.js").ArtRow} */ (artRows().find((r) => r.key === key));

  it("Commons 그림은 작은 그림 후보와 함께, 히든 카드는 따로 둔 그림 파일로 보입니다", () => {
    expect(thumbOf(row("figure:zeus"))?.src).toMatch(/^\/illust\/.*figure-zeus/);
    expect(thumbOf(row("figure:ryushin"))?.src).toMatch(/^\/art\/hidden\//);
  });

  it("그림이 없는 대상은 null입니다", () => {
    expect(thumbOf({ key: "enemy:nobody", kind: "enemy", name: "없음", source: null })).toBeNull();
  });
});

describe("모델 현황", () => {
  it("육각 칸은 지형 12종을 모두 보이고, 모델이 없는 지형은 육각기둥(null)입니다", () => {
    const status = modelStatus({ figures: {}, tiles: { water: "water/water.glb" }, enemies: {}, arms: {} });
    expect(status.tiles).toHaveLength(12);
    expect(status.tiles.find((t) => t.terrain === "water")?.file).toBe("water/water.glb");
    expect(status.tiles.find((t) => t.terrain === "lava")?.file).toBeNull();
  });

  it("인물·괴물은 모델이 있는 것만 이름과 함께 보입니다", () => {
    const status = modelStatus({
      figures: { ryushin: "ryushin/a.glb" },
      tiles: {},
      enemies: { hydra: "hydra/h.glb" },
      arms: { mjolnir: "mjolnir/m.glb" },
    });
    expect(status.arms).toEqual([{ id: "mjolnir", name: "묠니르", file: "mjolnir/m.glb" }]);
    expect(status.figures).toEqual([{ id: "ryushin", name: "유신", file: "ryushin/a.glb" }]);
    expect(status.enemies[0]).toMatchObject({ id: "hydra", file: "hydra/h.glb" });
    expect(status.enemies[0].name).not.toBe("hydra");
  });
});
