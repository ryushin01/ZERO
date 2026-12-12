// 교체 그림(art/custom → artworks.custom.json)이 같은 대상의 Commons 그림보다 먼저 쓰이는지 봅니다.
// 커밋된 교체 그림이 없어도 검사하도록 그림 표를 시험용으로 바꿔 넣습니다(vi.mock).
import { describe, expect, it, vi } from "vitest";

vi.mock("./artworks.custom.json", () => ({
  default: { "figure:odin": [600, 800, "50% 20%", "abc123"], "figure:ryushin": [400, 300, "50% 50%", "def456"] },
}));

const { artworkAttrs, artworkSource, hasArtwork, isArkArtwork, SMALL_WIDTH } = await import("./index.js");

describe("교체 그림", () => {
  it("Commons 그림이 있는 대상도 교체 그림을 먼저 쓰고, 파일 이름에 원본 해시를 붙입니다", () => {
    const attrs = artworkAttrs("figure:odin", { sizes: "220px" });
    expect(attrs).toMatchObject({ src: "/illust/custom/l/figure-odin.abc123.webp", width: 600, height: 800 });
    expect(attrs?.srcset).toBe(
      `/illust/custom/s/figure-odin.abc123.webp ${SMALL_WIDTH}w, /illust/custom/l/figure-odin.abc123.webp 600w`,
    );
    expect(attrs?.style).toEqual({ "object-position": "50% 20%" });
    expect(isArkArtwork("figure:odin")).toBe(false);
  });

  it("Commons 그림이 없던 대상도 교체 그림이 있으면 그림이 생깁니다", () => {
    expect(hasArtwork("figure:ryushin")).toBe(true);
    expect(artworkAttrs("figure:ryushin")?.src).toBe("/illust/custom/l/figure-ryushin.def456.webp");
  });

  it("교체 그림이 없는 대상은 지금처럼 Commons 그림을 씁니다", () => {
    expect(artworkAttrs("enemy:hydra")?.src).toBe("/illust/l/enemy-hydra.webp");
  });
});

describe("그림 출처", () => {
  it("교체 그림이 있으면 custom, Commons 그림만 있으면 commons, 둘 다 없으면 null입니다", () => {
    expect(artworkSource("figure:odin")).toBe("custom");
    expect(artworkSource("enemy:hydra")).toBe("commons");
    expect(artworkSource("figure:nobody")).toBeNull();
  });
});
