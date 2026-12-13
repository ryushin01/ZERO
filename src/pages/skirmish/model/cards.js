// 명령 카드 덱(선택 규칙). 판을 시작할 때 켜면, 유닛을 깨울 때마다 그 유닛의 명령 카드나 「전술」 카드를 냅니다.
// 명령 수(차례마다 3개)는 그대로이고, 카드는 "어느 유닛을 깨울 수 있는지"를 정합니다(docs/skirmish-rules.md 16절).
// 함수들은 받은 상태를 직접 고칩니다(복사는 부르는 엔진 함수가 합니다).
import { rollWith, withJosa } from "#shared/lib/index.js";

/**
 * @typedef {import("./skirmish.js").SkirmishState} SkirmishState
 * @typedef {import("./units.js").Unit} Unit
 * @typedef {{ deck: string[], hand: string[], discard: string[] }} Pile 한 편의 카드 더미: 뽑을 더미·손·버린 더미
 */

/** 아무 유닛이나 깨우는 카드 */
export const TACTIC = "tactic";
/** 손에 채우는 카드 수 */
export const HAND_SIZE = 5;
/** 군단에 더하는 전술 카드 수 */
const TACTICS = 2;

/** 유닛마다 덱에 넣는 카드 수: 신·초월자 3, 영웅·괴물 2, 정령·소환수 1 @param {Unit} unit */
export const cardsPerUnit = (unit) =>
  unit.source === "summon"
    ? 1
    : unit.kind === "god" || unit.kind === "transcendent"
      ? 3
      : unit.kind === "other"
        ? 1
        : 2;

/** 이 판이 명령 카드 덱을 쓰는지 @param {SkirmishState} state */
export const usesCards = (state) => Boolean(state.cards);

/** 그쪽의 카드 더미 @param {SkirmishState} state @param {0 | 1} side @returns {Pile | null} */
export const pileOf = (state, side) => state.cards?.[side] ?? null;

/**
 * 한 편의 덱을 만들어 섞습니다(유닛 uid가 카드 이름, 전술은 "tactic").
 * @param {SkirmishState} state @param {Unit[]} units 그 편의 유닛 @returns {Pile}
 */
export function buildPile(state, units) {
  const cards = [...units.flatMap((unit) => Array.from({ length: cardsPerUnit(unit) }, () => unit.uid))];
  for (let i = 0; i < TACTICS; i += 1) cards.push(TACTIC);
  return { deck: rollWith(state, (rng) => rng.shuffle(cards)), hand: [], discard: [] };
}

/**
 * 손을 5장까지 채웁니다. 뽑을 더미가 비면 버린 더미를 섞어 다시 씁니다. 쓰러진 유닛의 카드는 뽑는 대로 버립니다.
 * @param {SkirmishState} state @param {0 | 1} side @param {number} [count] 주면 그 수만큼만 더 뽑음(무구의 뽑기)
 */
export function drawCards(state, side, count) {
  const pile = pileOf(state, side);
  if (!pile) return;
  const alive = (/** @type {string} */ card) => card === TACTIC || state.units.some((u) => u.uid === card && u.hp > 0);
  let want = count ?? HAND_SIZE - pile.hand.length;
  // 덱과 버린 더미를 한 바퀴 돌아도 살아 있는 카드가 없으면 멈춥니다(무한 반복 방지).
  for (let guard = 0; want > 0 && guard < 200; guard += 1) {
    if (!pile.deck.length) {
      if (!pile.discard.length) break;
      pile.deck = rollWith(state, (rng) => rng.shuffle(pile.discard));
      pile.discard = [];
    }
    const card = /** @type {string} */ (pile.deck.shift());
    if (alive(card)) {
      pile.hand.push(card);
      want -= 1;
    } else pile.discard.push(card);
  }
}

/**
 * 그 유닛을 깨울 카드가 손에 있는지: 그 유닛의 카드가 먼저, 없으면 전술. 카드 덱을 쓰지 않으면 늘 있음.
 * @param {SkirmishState} state @param {Unit} unit @returns {string | null} 낼 카드(없으면 null)
 */
export function cardFor(state, unit) {
  const pile = pileOf(state, unit.side);
  if (!pile) return TACTIC;
  if (pile.hand.includes(unit.uid)) return unit.uid;
  return pile.hand.includes(TACTIC) ? TACTIC : null;
}

/**
 * 유닛을 깨우며 카드 한 장을 냅니다(손 → 버린 더미). 낸 카드를 돌려줍니다(되돌리기에 씀).
 * @param {SkirmishState} state @param {Unit} unit @returns {string | null}
 */
export function playCard(state, unit) {
  const pile = pileOf(state, unit.side);
  const card = cardFor(state, unit);
  if (!pile || !card) return null;
  pile.hand.splice(pile.hand.indexOf(card), 1);
  pile.discard.push(card);
  return card;
}

/** 이동을 되돌릴 때 낸 카드를 손으로 돌려받습니다. @param {SkirmishState} state @param {0 | 1} side @param {string} card */
export function returnCard(state, side, card) {
  const pile = pileOf(state, side);
  if (!pile) return;
  const at = pile.discard.lastIndexOf(card);
  if (at >= 0) pile.discard.splice(at, 1);
  pile.hand.push(card);
}

/** 카드의 화면 이름: 유닛 이름이나 「전술」 @param {SkirmishState} state @param {string} card */
export const cardName = (state, card) =>
  card === TACTIC ? "전술" : (state.units.find((u) => u.uid === card)?.name ?? "쓰러진 유닛");

/** 기록에 적을 "○○ 카드를 냄" 글 @param {SkirmishState} state @param {string} card */
export const playedText = (state, card) => `${withJosa(`${cardName(state, card)} 카드`, "을/를")} 냄`;

/** 손에 있는 카드 가운데 지금 깨울 수 있는 유닛이 하나라도 있는지 @param {SkirmishState} state @param {0 | 1} side */
export function canWakeAny(state, side) {
  if (!pileOf(state, side)) return true;
  return state.units.some((u) => u.side === side && u.hp > 0 && !u.moved && !u.acted && cardFor(state, u));
}
