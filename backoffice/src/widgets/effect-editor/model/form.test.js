// 편집 양식(form.js) 테스트. 양식의 값은 모두 글자입니다(입력칸의 값). formFrom이 수치를 글자로 채우고,
// validateForm이 검사해 { 입력칸 id: 오류 문구 }를 돌려주며, effectsOf가 다시 수치로 바꿉니다.
import { describe, expect, it } from "vitest";

import { effectsOf, formFrom, validateForm } from "./form.js";

describe("편집 양식", () => {
  // 지금 값으로 채운 양식
  const form = formFrom({ cost: 1, cooldown: 2, released: true, effects: [{ op: "damage", value: 6, times: 2 }] });

  // 오류가 없으면 빈 객체. 양식 → 효과로 되돌리면 원래 값과 같습니다.
  it("지금 값으로 채운 양식은 검사를 통과하고 같은 효과를 돌려줍니다", () => {
    expect(validateForm(form, { cooldown: true })).toEqual({});
    expect(effectsOf(form)).toEqual([{ op: "damage", value: 6, times: 2 }]);
  });

  // 오류의 열쇠가 입력칸의 id라서, 화면이 그 칸에 오류 문구를 잇고(aria-describedby) 첫 오류 칸으로 초점을 옮길 수 있습니다.
  it("틀린 칸마다 그 칸의 id로 오류를 답니다", () => {
    const bad = { ...form, cost: "열", cooldown: "0", effects: [{ ...form.effects[0], value: "-1", times: "10" }] };
    expect(Object.keys(validateForm(bad, { cooldown: true }))).toEqual([
      "f-cost",
      "f-cooldown",
      "f-effect-0-value",
      "f-effect-0-times",
    ]);
    expect(validateForm({ ...form, effects: [] })).toEqual({ "f-effects": "효과를 하나 이상 두어 주세요." });
  });
});
