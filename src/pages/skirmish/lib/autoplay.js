// 자동 플레이 봇. 사람 대신 판을 끝까지 둡니다. 테스트가 "어떤 군단·어떤 판에서도 규칙이 깨지지 않는지"와
// 난이도(승률)를 보는 데 씁니다. 사람보다 서툴게 둡니다: 가까운 적에게 다가가 치기만 합니다.
import { cardFor, playCard } from "../model/cards.js";
import { distance } from "../model/hex.js";
import { activePower, canPower, powerTargets, usePower } from "../model/powers.js";
import {
  actAlone,
  canRally,
  endSkirmishTurn,
  living,
  rally,
  revealSkirmish,
  targetsOf,
  unitOf,
} from "../model/skirmish.js";

/**
 * 봇이 권능을 쓸지 정합니다. 쓸모가 있을 때만 씁니다(신앙을 헛되이 쓰지 않게).
 * @param {import("../model/skirmish.js").SkirmishState} state
 */
function botPower(state) {
  const found = activePower(state);
  if (!found || !canPower(state).ok) return state;
  const { leader, power } = found;
  const allies = living(state, state.active);
  const foes = living(state, state.active === 0 ? 1 : 0);
  if (power.aim) {
    // 지휘관을 먼저, 그다음 체력이 적은 적을 노립니다.
    const target = powerTargets(state).toSorted((a, b) => Number(b.leader) - Number(a.leader) || a.hp - b.hp)[0];
    return target ? usePower(state, target.uid) : state;
  }
  const useful =
    power.id === "war"
      ? !leader.moved && !leader.acted && targetsOf(state, leader).length > 0
      : power.id === "guard"
        ? foes.some((foe) => distance(foe.pos, leader.pos) <= 2)
        : power.id === "wisdom"
          ? allies.filter((unit) => !unit.moved && !unit.acted).length > state.commands
          : allies.filter((ally) => distance(ally.pos, leader.pos) <= 2 && ally.maxHp - ally.hp >= 2).length >= 2;
  return useful ? usePower(state) : state;
}

/**
 * 지금 차례인 쪽의 유닛을 움직입니다(적과 가까운 유닛부터). 원정은 명령이 남는 만큼, 2인 대전은 유닛 하나만.
 * 엔진의 actAlone은 상태를 직접 고치므로, 먼저 복사본을 만들어 그 위에서 둡니다.
 * @param {import("../model/skirmish.js").SkirmishState} prev
 */
export function botTurn(prev) {
  // 신앙 쓰기: 쓸모가 있으면 권능을, 움직일 유닛이 명령보다 많으면 독려를 씁니다.
  let ready = botPower(prev);
  if (ready.phase !== "play") return ready;
  if (canRally(ready).ok && living(ready, ready.active).filter((u) => !u.moved && !u.acted).length > ready.commands)
    ready = rally(ready);
  const state = structuredClone(ready);
  const foes = () => living(state, state.active === 0 ? 1 : 0);
  const order = living(state, state.active)
    .filter((unit) => !unit.moved && !unit.acted)
    .toSorted(
      (a, b) =>
        Math.min(...foes().map((f) => distance(a.pos, f.pos))) - Math.min(...foes().map((f) => distance(b.pos, f.pos))),
    );
  for (const pick of order) {
    if (state.commands < 1 || !foes().length) break;
    const unit = unitOf(state, pick.uid);
    // 명령 카드 덱이면 손에 그 유닛의 카드나 전술이 있을 때만 깨웁니다.
    if (!unit || !cardFor(state, unit)) continue;
    playCard(state, unit);
    state.commands -= 1;
    state.acting = unit.uid;
    actAlone(state, unit);
    // 2인 대전은 한 번에 유닛 하나만 움직입니다.
    if (state.mode === "versus") break;
  }
  return state;
}

/**
 * 판을 끝까지(또는 걸음 수가 다할 때까지) 자동으로 둡니다.
 * @param {import("../model/skirmish.js").SkirmishState} start @param {number} [steps]
 */
export function autoSkirmish(start, steps = 240) {
  let state = start;
  for (let step = 0; step < steps && state.phase !== "over"; step += 1) {
    if (state.phase === "handoff") state = revealSkirmish(state);
    else state = endSkirmishTurn(botTurn(state));
  }
  return state;
}

/**
 * 봇 상대 대전: 플레이어 2(봇)의 차례면 사람의 차례가 올 때까지(또는 판이 끝날 때까지) 봇이 둡니다.
 * 사람이 차례를 넘긴 뒤에 부르며, 봇의 차례가 아니면 받은 상태를 그대로 돌려줍니다.
 * @param {import("../model/skirmish.js").SkirmishState} prev
 */
export function runBot(prev) {
  let state = prev;
  // 한 라운드에 유닛 수만큼 주고받으므로 넉넉히 잡은 걸음 한도(무한 반복을 막음)
  for (let step = 0; step < 40 && state.bot && state.active === 1 && state.phase === "play"; step += 1)
    state = endSkirmishTurn(botTurn(state));
  return state;
}
