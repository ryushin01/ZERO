// 자동 플레이 봇. 사람 대신 판을 끝까지 둡니다. 테스트가 "어떤 군단·어떤 판에서도 규칙이 깨지지 않는지"와
// 난이도(승률)를 보는 데 씁니다. 사람보다 서툴게 둡니다: 가까운 적에게 다가가 치기만 합니다.
import {
  actAlone,
  canRally,
  canSmite,
  endSkirmishTurn,
  living,
  rally,
  revealSkirmish,
  smite,
  targetsOf,
  unitOf,
} from "../model/skirmish.js";
import { distance } from "../model/hex.js";

/**
 * 지금 차례인 쪽의 유닛을 명령이 남는 만큼 움직입니다(적과 가까운 유닛부터).
 * 엔진의 actAlone은 상태를 직접 고치므로, 먼저 복사본을 만들어 그 위에서 둡니다.
 * @param {import("../model/skirmish.js").SkirmishState} prev
 */
export function botTurn(prev) {
  let ready = prev;
  // 신앙 쓰기: 지휘관이 바로 칠 적이 있으면 신의 일격을, 움직일 유닛이 명령보다 많으면 독려를 씁니다.
  const leader = living(ready, ready.active).find((unit) => unit.leader);
  if (leader && canSmite(ready).ok && targetsOf(ready, leader).length) ready = smite(ready);
  if (canRally(ready).ok && living(ready, ready.active).length > ready.commands) ready = rally(ready);
  const state = structuredClone(ready);
  const foes = () => living(state, state.active === 0 ? 1 : 0);
  const order = living(state, state.active)
    .filter((unit) => !unit.acted)
    .toSorted(
      (a, b) =>
        Math.min(...foes().map((f) => distance(a.pos, f.pos))) - Math.min(...foes().map((f) => distance(b.pos, f.pos))),
    );
  for (const pick of order) {
    if (state.commands < 1 || !foes().length) break;
    const unit = unitOf(state, pick.uid);
    if (!unit) continue;
    state.commands -= 1;
    actAlone(state, unit);
  }
  return state;
}

/**
 * 판을 끝까지(또는 걸음 수가 다할 때까지) 자동으로 둡니다.
 * @param {import("../model/skirmish.js").SkirmishState} start @param {number} [steps]
 */
export function autoSkirmish(start, steps = 60) {
  let state = start;
  for (let step = 0; step < steps && state.phase !== "over"; step += 1) {
    if (state.phase === "handoff") state = revealSkirmish(state);
    else state = endSkirmishTurn(botTurn(state));
  }
  return state;
}
