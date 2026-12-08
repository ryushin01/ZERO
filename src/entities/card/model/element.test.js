// 카드의 속성: 모든 인물 카드에 속성이 붙고, 무속성은 유신 하나뿐인지 봅니다.
import { describe, expect, it } from "vitest";

import { FIGURE_CARDS, getCard, HIDDEN_CARDS } from "../index.js";

describe("카드의 속성", () => {
  it("인물 카드는 모두 속성을 가지고, 무속성은 히든 카드 유신 하나뿐입니다", () => {
    for (const card of FIGURE_CARDS) expect(card.element, card.id).toBeTruthy();
    expect([...FIGURE_CARDS, ...HIDDEN_CARDS].filter((card) => card.element === "none").map((card) => card.id)).toEqual(
      ["ryushin"],
    );
  });

  it("널리 알려진 신은 알려진 모습대로입니다", () => {
    expect(getCard("zeus").element).toBe("thunder");
    expect(getCard("poseidon").element).toBe("water");
    expect(getCard("hades").element).toBe("dark");
    expect(getCard("amaterasu").element).toBe("light");
    expect(getCard("hephaestus").element).toBe("fire");
  });

  it("빛·어둠(2티어)은 인물의 4분의 1을 넘지 않습니다", () => {
    const second = FIGURE_CARDS.filter((card) => card.element === "light" || card.element === "dark").length;
    expect(second / FIGURE_CARDS.length).toBeLessThan(0.25);
  });
});
