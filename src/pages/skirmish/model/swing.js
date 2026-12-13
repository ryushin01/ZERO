// 무구 휘두르기: 카드 게임의 무구 효과를 피규어 판의 행동 하나로 바꿉니다(docs/skirmish-rules.md 17절).
// 여기서는 무구 데이터 → 휘두르기 효과(종류·세기)만 계산합니다. 판에 적용은 skirmish.js의 swingArmament가 합니다.
import { getArmament, hasArmament } from "#entities/armament/index.js";

/**
 * @typedef {"strike" | "guard" | "mend" | "weak" | "vulnerable" | "erosion" | "might" | "faith" | "order"} SwingKind
 * - strike 막을 수 있는 명중 / guard 다음 내 차례까지 피해를 막는 수호 / mend 자신과 이웃 아군 회복
 * - weak·vulnerable·erosion 상태 이상 / might 다음 공격 강화(돌파와 같음) / faith 신앙 / order 명령(카드 덱이면 카드 뽑기)
 * @typedef {{ kind: SwingKind, amount: number, all: boolean, pierce: boolean, cost: number, cooldown: number, label: string }} Swing
 */

/** 무구 효과(카드 게임의 op) → 휘두르기 종류 */
const KIND_OF = /** @type {Record<string, SwingKind>} */ ({
  damage: "strike",
  block: "guard",
  heal: "mend",
  weak: "weak",
  vulnerable: "vulnerable",
  erosion: "erosion",
  strength: "might",
  energy: "faith",
  draw: "order",
});

/** 휘두르기 종류의 화면 이름 */
export const SWING_LABEL = /** @type {Record<SwingKind, string>} */ ({
  strike: "명중",
  guard: "수호",
  mend: "회복",
  weak: "약화",
  vulnerable: "취약",
  erosion: "침식",
  might: "돌파",
  faith: "신앙",
  order: "명령",
});

/** 적에게 쓰는 효과(대상이 있어야 휘두를 수 있음) @param {SwingKind} kind */
export const isHostile = (kind) => ["strike", "weak", "vulnerable", "erosion"].includes(kind);

/**
 * 무구 하나의 휘두르기 효과. 첫 효과의 수치를 3으로 나눠 올림하고(적어도 1), 주인이 들면 1.5배(올림)입니다.
 * 효과가 판에 없는 종류(정화 등)면 null입니다.
 * @param {string | null | undefined} armId @param {string} holder 든 인물 slug @returns {Swing | null}
 */
export function swingOf(armId, holder) {
  if (!armId || !hasArmament(armId)) return null;
  const arm = getArmament(armId);
  const first = arm.effects[0];
  const kind = first ? KIND_OF[first.op] : undefined;
  if (!first || !kind) return null;
  const base = Math.max(1, Math.ceil(("value" in first ? first.value : 1) / 3));
  const owner = arm.owners.includes(holder);
  // 상태 이상·명령은 한 판을 뒤집지 않게 2까지만 둡니다.
  const cap = ["weak", "vulnerable", "erosion", "order", "might"].includes(kind) ? 2 : 6;
  const amount = Math.min(cap, owner ? Math.ceil(base * 1.5) : base);
  return {
    kind,
    amount,
    all: Boolean("all" in first && first.all),
    pierce: Boolean("pierce" in first && first.pierce),
    cost: arm.cost,
    cooldown: arm.cooldown,
    label: `${arm.name}: ${SWING_LABEL[kind]} ${amount}${"all" in first && first.all ? "(닿는 적 모두)" : ""}`,
  };
}
