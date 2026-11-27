import { describe, expect, it } from "vitest";

import { effectsOf, formFrom, validateForm } from "./form.js";

describe("편집 양식", () => {
  const form = formFrom({ cost: 1, cooldown: 2, released: true, effects: [{ op: "damage", value: 6, times: 2 }] });

  it("지금 값으로 채운 양식은 검사를 통과하고 같은 효과를 돌려줍니다", () => {
    expect(validateForm(form, { cooldown: true })).toEqual({});
    expect(effectsOf(form)).toEqual([{ op: "damage", value: 6, times: 2 }]);
  });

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
