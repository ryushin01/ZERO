// 3D 모델의 움직임 고르기: 애니메이션 이름 찾기와, 유닛 상태가 바뀔 때 할 동작
import { describe, expect, it } from "vitest";

import { barMotion, pickClip, startMotion } from "./motion.js";

describe("pickClip", () => {
  const names = ["Armature|Idle_01", "Armature|Run", "HitReact", "Death"];

  it("모델마다 다른 이름에서 동작 낱말로 애니메이션을 찾습니다", () => {
    expect(pickClip(names, "idle")).toBe("Armature|Idle_01");
    expect(pickClip(names, "move")).toBe("Armature|Run");
    expect(pickClip(names, "hit")).toBe("HitReact");
    expect(pickClip(names, "death")).toBe("Death");
  });

  it("맞는 애니메이션이 없으면 null이라 그 동작은 하지 않습니다", () => {
    expect(pickClip(["Wave"], "death")).toBeNull();
    expect(pickClip([], "idle")).toBeNull();
  });
});

describe("barMotion", () => {
  const at = { c: 2, r: 3, hp: 1 };

  it("체력이 줄면 피격, 칸이 바뀌면 이동, 그대로면 없음입니다", () => {
    expect(barMotion(at, { ...at, hp: 0.5 })).toBe("hit");
    expect(barMotion(at, { ...at, c: 3 })).toBe("move");
    expect(barMotion(at, { ...at })).toBeNull();
  });

  // 맞으면서 밀려난 경우처럼 둘 다 바뀌면 피격이 먼저 보입니다.
  it("체력과 칸이 함께 바뀌면 피격을 고르고, 처음 놓인 유닛은 없음입니다", () => {
    expect(barMotion(at, { c: 3, r: 3, hp: 0.5 })).toBe("hit");
    expect(barMotion(undefined, at)).toBeNull();
  });
});

describe("startMotion", () => {
  // 가짜 애니메이션: 시작·멈춤과 "한 번 재생이 끝남"을 기록합니다.
  const fakeClip = (/** @type {string} */ name) => {
    /** @type {(() => void)[]} */
    const ends = [];
    return {
      name,
      playing: false,
      loop: false,
      start(/** @type {boolean} */ loop) {
        this.playing = true;
        this.loop = loop;
      },
      stop() {
        this.playing = false;
      },
      onAnimationGroupEndObservable: { addOnce: (/** @type {() => void} */ fn) => ends.push(fn) },
      end() {
        this.playing = false;
        ends.splice(0).forEach((fn) => fn());
      },
    };
  };

  it("대기는 반복하고, 피격은 한 번 재생한 뒤 대기로 돌아갑니다", () => {
    const idle = fakeClip("Idle");
    const hit = fakeClip("Hit");
    const clips = [idle, hit];
    startMotion(clips, "idle");
    expect(idle).toMatchObject({ playing: true, loop: true });
    startMotion(clips, "hit");
    expect(idle.playing).toBe(false);
    expect(hit).toMatchObject({ playing: true, loop: false });
    hit.end();
    expect(idle.playing).toBe(true);
  });

  it("쓰러짐이 끝나면 then을 부르고, 쓰러짐 애니메이션이 없으면 바로 부릅니다", () => {
    const death = fakeClip("Death");
    let removed = 0;
    expect(startMotion([death], "death", () => (removed += 1))).toBe(true);
    expect(removed).toBe(0);
    death.end();
    expect(removed).toBe(1);
    expect(startMotion([fakeClip("Idle")], "death", () => (removed += 1))).toBe(false);
    expect(removed).toBe(2);
  });
});
