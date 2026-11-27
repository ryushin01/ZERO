import { describe, expect, it } from "vitest";

import { canUseStage } from "../lib/support.js";

import { positionOf, shakeOf, stageEvent } from "./events.js";
import { LOOKS, MAX_SKY, isStageRealm } from "./looks.js";
import { QUALITY_LEVELS, SLOW_FPS, initialQuality, nextQuality } from "./quality.js";

describe("3D를 켜는 조건(2D 대체)", () => {
  const yes = () => true;
  const no = () => false;

  it("움직임을 켜고, 동작 줄이기가 꺼져 있고, WebGL이 있을 때만 켭니다", () => {
    expect(canUseStage({ motion: "on", reduced: false, webgl: yes })).toBe(true);
  });

  it("움직임을 끄면 2D 그대로입니다", () => {
    expect(canUseStage({ motion: "off", reduced: false, webgl: yes })).toBe(false);
  });

  it("운영체제의 동작 줄이기가 켜져 있으면 2D 그대로입니다", () => {
    expect(canUseStage({ motion: "on", reduced: true, webgl: yes })).toBe(false);
  });

  it("WebGL을 쓸 수 없으면 2D 그대로입니다", () => {
    expect(canUseStage({ motion: "on", reduced: false, webgl: no })).toBe(false);
  });
});

describe("영역별 분위기", () => {
  it("성역·신역·아우터 유니버스·이차원이 모두 서로 다른 하늘·안개·입자를 지닙니다", () => {
    expect(Object.keys(LOOKS)).toEqual(["sanctuary", "divine", "outer", "rift"]);
    const skies = new Set(Object.values(LOOKS).map((l) => [...l.skyTop, ...l.skyHorizon, ...l.fog].join()));
    const motes = new Set(Object.values(LOOKS).map((l) => l.motes.color.join()));
    expect(skies.size).toBe(4);
    expect(motes.size).toBe(4);
  });

  it("하늘·안개·땅은 글자 대비를 지키도록 어둡게 둡니다", () => {
    for (const look of Object.values(LOOKS)) {
      for (const value of [...look.skyTop, ...look.skyHorizon, ...look.fog, ...look.ground]) {
        expect(value).toBeLessThanOrEqual(MAX_SKY);
      }
    }
  });

  it("알 수 없는 영역은 거릅니다", () => {
    expect(isStageRealm("outer")).toBe(true);
    expect(isStageRealm("toString")).toBe(false);
    expect(isStageRealm(3)).toBe(false);
  });
});

describe("연출 자리와 흔들림", () => {
  it("먼 줄의 적은 가로로 늘어서고, 하나면 가운데입니다", () => {
    expect(positionOf(stageEvent("hit", "far"))[0]).toBe(0);
    const left = positionOf(stageEvent("hit", "far", { slot: 0, of: 3 }));
    const right = positionOf(stageEvent("hit", "far", { slot: 2, of: 3 }));
    expect(left[0]).toBeLessThan(0);
    expect(right[0]).toBeGreaterThan(0);
    expect(positionOf(stageEvent("card", "near"))[2]).toBeLessThan(left[2]);
  });

  it("피해가 클수록, 내가 맞을수록 더 흔들리고, 0.3을 넘지 않습니다", () => {
    const small = shakeOf(stageEvent("hit", "far", { amount: 3 }));
    const big = shakeOf(stageEvent("hit", "far", { amount: 20 }));
    expect(big).toBeGreaterThan(small);
    expect(shakeOf(stageEvent("hit", "near", { amount: 3 }))).toBeGreaterThan(small);
    expect(shakeOf(stageEvent("hit", "near", { amount: 999 }))).toBe(0.3);
    expect(shakeOf(stageEvent("card", "near"))).toBe(0);
  });
});

describe("품질 낮추기", () => {
  it("휴대폰(굵은 포인터·좁은 화면)은 한 단계 낮게 시작합니다", () => {
    expect(initialQuality({ width: 1280, coarse: false }).level).toBe(0);
    expect(initialQuality({ width: 390, coarse: true }).level).toBe(1);
  });

  it("느린 프레임이 두 번 이어지면 한 단계 내리고(하드웨어 배율을 올림), 빠르면 그대로입니다", () => {
    let q = initialQuality({ width: 1280, coarse: false });
    q = nextQuality(q, 60);
    expect(q.level).toBe(0);
    q = nextQuality(q, SLOW_FPS - 10);
    expect(q.level).toBe(0);
    q = nextQuality(q, SLOW_FPS - 10);
    expect(q.level).toBe(1);
    expect(QUALITY_LEVELS[q.level].scaling).toBeGreaterThan(QUALITY_LEVELS[0].scaling);
  });

  it("한 번 느렸다가 다시 빨라지면 세던 것을 지웁니다", () => {
    const q = nextQuality(nextQuality({ level: 0, slow: 0 }, 20), 60);
    expect(nextQuality(q, 20).level).toBe(0);
  });

  it("가장 낮은 단계 아래로는 내리지 않습니다", () => {
    const last = QUALITY_LEVELS.length - 1;
    expect(nextQuality(nextQuality({ level: last, slow: 0 }, 10), 10).level).toBe(last);
  });
});
