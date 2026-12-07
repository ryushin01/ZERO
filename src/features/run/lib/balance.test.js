// @vitest-environment jsdom

// (화면을 쓰지 않는 규칙 테스트지만, 자동 플레이로 여러 판을 도는 검사는 node 환경에서 2~3배 느려 기본 제한 시간에 걸립니다.
//  까닭은 아직 찾지 못했습니다. 그래서 이 파일은 jsdom 환경에서 돕니다.)
//
// 난이도 검사. 단순한 자동 플레이어로 100판을 둡니다. 사람은 공명과 천적을 노려 더 잘 두므로,
// 봇의 승률이 너무 높으면 쉬운 것이고 0에 가까우면 사람에게도 벽입니다.
// 수치를 고쳐 난이도가 크게 흔들리면 이 테스트가 알려 줍니다(밸런스의 안전망).
import { describe, expect, it } from "vitest";

import { createRng } from "#shared/lib/index.js";

import { createRun, guideOptions } from "../model/run.js";

import { autoRun } from "./autoplay.js";

describe("난이도", () => {
  it("자동 플레이어의 승률이 3%에서 40% 사이이고, 1장 보스에서 절반 넘게 쓰러지지 않습니다", () => {
    // 이긴 판 수와, 1장에서 쓰러진 판 수
    let wins = 0;
    let firstAct = 0;
    const runs = 100;
    for (let seed = 1; seed <= runs; seed += 1) {
      // 봇의 선택에 쓰는 난수도 시드로 정해, 테스트가 돌 때마다 같은 결과가 나오게 합니다.
      const rng = createRng(seed * 31);
      const run = autoRun(createRun({ seed, guide: guideOptions(seed)[seed % 3].slug }), () => rng.float());
      if (run.phase === "victory") wins += 1;
      if (run.phase === "defeat" && run.act === 1) firstAct += 1;
    }
    // 승률 3~40%, 1장에서 쓰러진 판은 절반 미만
    expect(wins / runs).toBeGreaterThanOrEqual(0.03);
    expect(wins / runs).toBeLessThanOrEqual(0.4);
    expect(firstAct / runs).toBeLessThan(0.5);

    // it의 셋째 인수는 제한 시간(ms). 100판을 끝까지 두므로, 다른 테스트와 함께 돌 때를 생각해 시간을 넉넉히 줍니다.
  }, 60_000);
});
