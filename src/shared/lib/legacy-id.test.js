// 옛 id 옮기기(renameLegacyIds) 테스트: 값과 열쇠의 옛 id만 바꾸고, 다른 낱말 속 글자는 그대로 둡니다.
import { describe, expect, it } from "vitest";

import { renameLegacyIds } from "./legacy-id.js";

describe("옛 id 옮기기", () => {
  it("값과 열쇠 속 옛 히든 카드 id를 새 id로 바꿉니다", () => {
    expect(renameLegacyIds({ deck: ["zeus", "yushin"], cards: { yushin: { runs: 1 } } })).toEqual({
      deck: ["zeus", "ryushin"],
      cards: { ryushin: { runs: 1 } },
    });
  });

  it("옛 id가 없으면 받은 값을 그대로 돌려주고, 다른 낱말 속 글자는 건드리지 않습니다", () => {
    const saved = { note: "yushin-fan", deck: ["zeus"] };
    expect(renameLegacyIds(saved)).toBe(saved);
    expect(renameLegacyIds(null)).toBeNull();
  });
});
