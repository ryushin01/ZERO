/**
 * 적의 다음 행동을 글로 풉니다. 화면에는 짧게, 화면 낭독기에는 문장으로 알립니다.
 * (덱빌딩 게임은 적이 다음 턴에 무엇을 할지 미리 보여 주고, 플레이어가 그에 맞춰 카드를 냅니다)
 * @typedef {import("./enemies.js").Action} Action
 */

// 행동 하나를 글로. state에는 적의 힘·머리 수·약화와 플레이어의 취약을 넘겨, 실제로 들어올 수치를 보여 줍니다.
/** @param {Action} action @param {{ strength?: number, heads?: number, weak?: number, vulnerable?: number }} [state] 적의 힘·머리·약화와 플레이어의 취약 */
export function describeAction(action, state = {}) {
  switch (action.op) {
    // case 안에서 const·let을 쓰려면 중괄호로 범위를 만들어 줍니다.
    case "attack": {
      // 횟수가 "heads"면 머리 수만큼 때립니다(히드라).
      const times = action.times === "heads" ? (state.heads ?? 1) : (action.times ?? 1);
      // 전투 엔진과 같은 순서로 계산합니다: 힘을 더하고 → 약화면 ×0.75 → 플레이어가 취약이면 ×1.5 (소수점은 버림)
      let value = action.value + (state.strength ?? 0);
      if ((state.weak ?? 0) > 0) value = Math.floor(value * 0.75);
      if ((state.vulnerable ?? 0) > 0) value = Math.floor(value * 1.5);
      value = Math.max(0, value);
      return times > 1 ? `공격 ${value}×${times}` : `공격 ${value}`;
    }
    case "block":
      return `방어 ${action.value}`;
    case "strength":
      return `힘 +${action.value}`;
    case "weak":
      return `약화 ${action.value}`;
    case "vulnerable":
      return `취약 ${action.value}`;
    case "erosion":
      return `침식 ${action.value}`;
    case "eclipse":
      return `일식: 다음 턴 에너지 −${action.value}`;
    case "heal":
      return `회복 ${action.value}`;
    case "erase":
      return `망각: 뽑을 카드 ${action.value}장 지움`;
    case "grow":
      return `머리 +${action.value}`;
    default:
      return "";
  }
}

/** 행동의 성격. 아이콘 대신 짧은 글자로 보여 줍니다(색·아이콘만으로 뜻을 전하지 않기 위해). */
export function intentKind(actions) {
  if (actions.some((a) => a.op === "attack")) return "공격";
  if (actions.some((a) => ["weak", "vulnerable", "erosion", "eclipse", "erase"].includes(a.op))) return "방해";
  if (actions.some((a) => ["strength", "grow"].includes(a.op))) return "강화";
  return "대비";
}
