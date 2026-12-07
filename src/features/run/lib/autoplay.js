// 규칙만으로 한 판을 끝까지 두는 단순한 자동 플레이어.
// 테스트에서 모든 화면 흐름이 막히지 않는지, 난이도가 지나치지 않은지(100판 승률) 확인할 때 씁니다.
// 게임 화면에서는 쓰지 않으므로 운영 묶음에 들어가지 않습니다.
import { getCard } from "#entities/card/index.js";
import { getEnemy } from "#entities/enemy/index.js";
import { reachableNodes } from "#entities/map/index.js";

import {
  canPlay,
  canUseArmament,
  endTurn,
  livingEnemies,
  playCard,
  previewCard,
  useArmament,
} from "../model/combat.js";
import { getEvent } from "../model/events.js";
import {
  chooseEvent,
  enterNode,
  leaveReward,
  pickableCards,
  requestPick,
  resolvePick,
  rest,
  takeArmament,
  takeCard,
  takeRelic,
  updateCombat,
} from "../model/run.js";

// 이번 턴에 들어올 피해의 합(적들의 다음 행동 가운데 공격만)
/** @param {import("../model/combat.js").CombatState} state */
function incoming(state) {
  let total = 0;
  for (const enemy of livingEnemies(state)) {
    const def = getEnemy(enemy.id);
    for (const action of def.intents[enemy.intent].actions) {
      if (action.op !== "attack") continue;
      const times = action.times === "heads" ? enemy.heads : (action.times ?? 1);
      let value = action.value + enemy.statuses.strength;
      if (enemy.statuses.weak > 0) value = Math.floor(value * 0.75);
      total += value * times;
    }
  }
  return total;
}

// 카드 한 장의 점수: 피해·필요한 만큼의 방어·뽑기·에너지 등을 더해 비용으로 나눕니다(싸고 좋은 카드부터 냄).
/** @param {import("../model/combat.js").CombatState} state */
function score(state, instance) {
  const { card, effects, chain } = previewCard(state, instance);
  // 그 종류 효과의 수치 합(횟수 반영)
  const value = (op) => effects.filter((e) => e.op === op).reduce((sum, e) => sum + e.value * (e.times ?? 1), 0);
  // 방어로 아직 막지 못한 피해. 방어 카드는 이만큼까지만 쓸모가 있습니다.
  const threat = Math.max(0, incoming(state) - state.player.block);
  let s = 0;
  if (card.type === "power") s += 30;
  s += value("damage") * (effects.some((e) => e.all) ? livingEnemies(state).length : 1);
  s += Math.min(value("block"), threat) * 1.2;
  s += value("draw") * 4 + value("energy") * 8 + value("erosion") * 1.5 + value("vulnerable") * 3;
  s += Math.min(value("heal"), state.player.maxHp - state.player.hp);
  if (chain) s += 3;
  return s / Math.max(0.6, card.cost);
}

// 전투 하나를 끝까지: 낼 수 있는 카드 중 점수가 가장 높은 것을, 체력이 가장 적은 적에게 냅니다.
/** @param {import("../model/combat.js").CombatState} start */
function autoBattle(start, maxTurns = 60) {
  let state = start;
  while (!state.outcome && state.turn <= maxTurns) {
    // guard: 혹시 모를 무한 반복을 막는 횟수 제한
    for (let guard = 0; guard < 20 && !state.outcome; guard += 1) {
      const playable = state.hand.filter((c) => canPlay(state, c.uid).ok);
      if (playable.length === 0) break;
      const best = playable.reduce((a, b) => (score(state, b) > score(state, a) ? b : a));
      const target = livingEnemies(state).reduce((a, b) => (b.hp < a.hp ? b : a));
      state = playCard(state, best.uid, target.uid);
    }

    // 남은 에너지로 쓸 수 있는 무구를 휘두릅니다.
    for (const slot of state.armaments) {
      if (state.outcome) break;
      if (canUseArmament(state, slot.id).ok) {
        const target = livingEnemies(state).reduce((a, b) => (b.hp < a.hp ? b : a));
        state = useArmament(state, slot.id, target.uid);
      }
    }
    if (!state.outcome) state = endTurn(state);
  }
  return state;
}

/**
 * 한 판을 끝까지 둡니다. 판의 단계(phase)마다 할 일을 하나씩 하고, 끝나면(승리·패배) 돌아옵니다.
 * @param {import("../model/run.js").Run} start
 * @param {() => number} random 0~1
 */
export function autoRun(start, random) {
  let run = start;
  for (let step = 0; step < 400; step += 1) {
    switch (run.phase) {
      // 지도: 갈 수 있는 칸 가운데 무작위로
      case "map": {
        const options = reachableNodes(run.map, run.position);
        run = enterNode(run, options[Math.floor(random() * options.length)].id);
        break;
      }
      case "battle":
        run = updateCombat(run, autoBattle(/** @type {any} */ (run.combat)));
        break;
      // 보상: 희귀도가 가장 높은 카드와 첫 유물·무구를 받습니다.
      case "reward": {
        const reward = /** @type {any} */ (run.reward);
        if (reward.cards.length) {
          const best = reward.cards.reduce((a, b) =>
            ({ legend: 3, rare: 2, common: 1 })[getCard(b).rarity] >
            { legend: 3, rare: 2, common: 1 }[getCard(a).rarity]
              ? b
              : a,
          );
          run = takeCard(run, best);
        }
        if (reward.relics.length) run = takeRelic(run, reward.relics[0]);
        if (reward.armaments?.length) run = takeArmament(run, reward.armaments[0]);
        run = leaveReward(run);
        break;
      }
      // 쉼터: 체력이 60% 아래면 쉬고, 아니면 카드를 강화합니다.
      case "rest":
        run =
          run.hp < run.maxHp * 0.6
            ? rest(run)
            : requestPick(run, { purpose: "upgrade", count: 1, title: "", then: "map" });
        break;
      case "shrine":
        run = requestPick(run, { purpose: "remove", count: 1, title: "", then: "map" });
        break;
      // 카드 고르기: 기본 카드 「필봉」이 있으면 그것부터(덜어 내거나 강화)
      case "pick": {
        const cards = pickableCards(run);
        const basic = cards.find((c) => c.id === "quill") ?? cards[0];
        run = resolvePick(run, basic ? [basic.uid] : []);
        break;
      }
      // 사건: 고를 수 있는 선택지 가운데 무작위로
      case "event": {
        const event = getEvent(/** @type {string} */ (run.event));
        const choices = event.choices.filter((c) => !c.available || c.available(run));
        run = chooseEvent(run, choices[Math.floor(random() * choices.length)].id);
        break;
      }
      default:
        return run;
    }
  }
  return run;
}
