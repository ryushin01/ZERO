// 권능: 신앙을 써서 지휘관이 부리는 큰 힘. 지휘관의 속성(戰·守·智·生·死·天)마다 다릅니다.
// 인물 하나하나에 따로 만든 것이 아니라 속성 여섯 가지에 하나씩입니다(같은 속성의 신은 같은 권능을 씀).
// 규칙 엔진(skirmish.js)과 같은 방식의 순수 함수입니다: 상태를 복사해 고친 새 상태를 돌려줍니다.
import { withJosa } from "#shared/lib/index.js";

import { distance } from "./hex.js";
import { addFaith, checkOver, clone, faithOf, living, log, POWER_COST, unitOf } from "./skirmish.js";

/**
 * @typedef {import("./skirmish.js").SkirmishState} SkirmishState
 * @typedef {import("./units.js").Unit} Unit
 * @typedef {{ id: string, name: string, text: string, aim: boolean }} Power
 * - aim: 대상(적 하나)을 골라야 하는 권능인지
 */

/** 대상을 고르는 권능이 닿는 거리 */
const POWER_RANGE = 3;

/** 속성마다 하나씩. 속성이 없는 지휘관(괴물 등)은 戰의 권능을 씁니다. */
export const POWERS = /** @type {Record<string, Power>} */ ({
  war: { id: "war", name: "돌파", text: "지휘관의 다음 공격에 주사위 +2", aim: false },
  guard: {
    id: "guard",
    name: "방패의 벽",
    text: "지휘관과 옆 칸의 아군이 다음 내 차례까지 방어 주사위 +1",
    aim: false,
  },
  wisdom: { id: "wisdom", name: "묘책", text: "이번 차례의 명령 +2", aim: false },
  life: { id: "life", name: "소생", text: "지휘관에게서 2칸 안의 아군 모두 체력 2 회복", aim: false },
  doom: { id: "doom", name: "저주", text: `${POWER_RANGE}칸 안의 적 하나에게 침식 2와 취약 2`, aim: true },
  sky: { id: "sky", name: "천벌", text: `${POWER_RANGE}칸 안의 적 하나에게 막을 수 없는 피해 2`, aim: true },
});

/** 지금 차례인 쪽의 지휘관 @param {SkirmishState} state */
const leaderOf = (state) => living(state, state.active).find((unit) => unit.leader);

/** 그 지휘관의 권능 @param {Unit} leader @returns {Power} */
export const powerOf = (leader) => POWERS[leader.aspect ?? "war"] ?? POWERS.war;

/** 지금 차례인 쪽이 쓸 권능(지휘관이 없으면 null) @param {SkirmishState} state */
export function activePower(state) {
  const leader = leaderOf(state);
  return leader ? { leader, power: powerOf(leader) } : null;
}

/**
 * 대상을 고르는 권능이 닿는 적(대상을 고르지 않는 권능이면 빈 목록)
 * @param {SkirmishState} state @returns {Unit[]}
 */
export function powerTargets(state) {
  const found = activePower(state);
  if (!found?.power.aim) return [];
  return living(state, found.leader.side === 0 ? 1 : 0).filter(
    (foe) => distance(found.leader.pos, foe.pos) <= POWER_RANGE,
  );
}

/**
 * 권능을 쓸 수 있는지와, 못 쓴다면 그 이유
 * @param {SkirmishState} state
 */
export function canPower(state) {
  if (state.phase !== "play") return { ok: false, reason: "지금은 쓸 수 없습니다." };
  const found = activePower(state);
  if (!found) return { ok: false, reason: "지휘관이 없습니다." };
  if (faithOf(state, state.active) < POWER_COST) return { ok: false, reason: `신앙이 ${POWER_COST} 있어야 합니다.` };
  const { leader, power } = found;
  if (power.id === "war" && leader.blessed) return { ok: false, reason: "이미 돌파를 준비했습니다." };
  if (power.id === "war" && leader.acted) return { ok: false, reason: "지휘관이 이번 차례의 행동을 마쳤습니다." };
  if (power.aim && !powerTargets(state).length) return { ok: false, reason: `${POWER_RANGE}칸 안에 적이 없습니다.` };
  return { ok: true, reason: "" };
}

/**
 * 권능을 씁니다. 대상을 고르는 권능이면 적의 uid를 함께 줍니다.
 * @param {SkirmishState} prev @param {string} [targetUid]
 */
export function usePower(prev, targetUid) {
  if (!canPower(prev).ok) return prev;
  const before = /** @type {NonNullable<ReturnType<typeof activePower>>} */ (activePower(prev));
  if (before.power.aim && !powerTargets(prev).some((foe) => foe.uid === targetUid)) return prev;

  const state = clone(prev);
  const side = state.active;
  const leader = /** @type {Unit} */ (unitOf(state, before.leader.uid));
  const { power } = before;
  addFaith(state, side, -POWER_COST);
  const say = (/** @type {string} */ text) => log(state, `${leader.name}의 권능 「${power.name}」: ${text}`, side);

  if (power.id === "war") {
    leader.blessed = true;
    say("다음 공격 주사위 +2");
  } else if (power.id === "guard") {
    const allies = living(state, side).filter((ally) => distance(ally.pos, leader.pos) <= 1);
    for (const ally of allies) ally.warded = true;
    say(`${allies.length}명의 방어 주사위 +1`);
  } else if (power.id === "wisdom") {
    state.commands += 2;
    say("명령 +2");
  } else if (power.id === "life") {
    const allies = living(state, side).filter((ally) => distance(ally.pos, leader.pos) <= 2 && ally.hp < ally.maxHp);
    for (const ally of allies) ally.hp = Math.min(ally.maxHp, ally.hp + 2);
    say(allies.length ? `${allies.map((ally) => ally.name).join("·")}의 체력 회복` : "다친 아군이 없음");
  } else {
    const target = /** @type {Unit} */ (unitOf(state, /** @type {string} */ (targetUid)));
    if (power.id === "doom") {
      target.statuses.erosion += 2;
      target.statuses.vulnerable += 2;
      say(`${target.name}에게 침식 2·취약 2`);
    } else {
      target.hp = Math.max(0, target.hp - 2);
      say(`${target.name}에게 피해 2${target.hp === 0 ? `, ${withJosa(target.name, "이/가")} 쓰러짐` : ""}`);
      if (target.hp === 0) addFaith(state, side, 1);
      checkOver(state);
    }
  }
  return state;
}
