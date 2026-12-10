// 히든 카드도 art/custom에 교체 그림(figure-ryushin.png)을 넣으면 그것을 먼저 쓰는지 봅니다.
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../shared/ui/artwork/artworks.custom.json", () => ({
  default: { "figure:ryushin": [600, 800, "50% 20%", "abc123"] },
}));

const { cardArt } = await import("./illustration.js");
const { HIDDEN_CARDS } = await import("../model/hidden.js");

describe("히든 카드의 교체 그림", () => {
  it("교체 그림이 있으면 따로 둔 그림 파일 대신 교체 그림을 씁니다", () => {
    expect(cardArt(HIDDEN_CARDS[0]).src).toBe("/illust/custom/l/figure-ryushin.abc123.webp");
  });
});
