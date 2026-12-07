// 그림 속성(shared/ui/artwork) 테스트. 앞 묶음은 함수의 동작을, 뒤 묶음은 "커밋된 데이터가 서로 맞는지"를 봅니다.
// 뒤 묶음 같은 테스트를 데이터 검사라고 합니다: 그림 표(artworks.json)·고른 그림(picks.json)·실제 파일이 어긋나면 실패합니다.
// `with { type: "json" }`: JSON 파일을 모듈로 가져올 때 붙이는 표시(import 속성)
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import artworks from "./artworks.json" with { type: "json" };
import { artworkAttrs, fileAttrs, hasArtwork, isArkArtwork, SMALL_WIDTH } from "./index.js";

// 저장소 맨 위 폴더(이 파일에서 네 단계 위)
const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");

describe("artworkAttrs", () => {
  // srcset: 브라우저가 화면 크기에 맞는 그림(작은 것·큰 것)을 골라 받게 합니다. 초점은 object-position으로 들어갑니다.
  // toMatchObject: 적은 속성들만 견주고 나머지는 보지 않습니다.
  it("큰 그림과 작은 그림을 srcset으로 주고, 초점을 object-position으로 둡니다", () => {
    const [width, height, position] = artworks["figure:odin"];
    const attrs = artworkAttrs("figure:odin", { sizes: "220px" });
    expect(attrs).toMatchObject({ src: "/illust/l/figure-odin.webp", width, height, sizes: "220px", loading: "lazy" });
    expect(attrs?.srcset).toBe(`/illust/s/figure-odin.webp ${SMALL_WIDTH}w, /illust/l/figure-odin.webp ${width}w`);
    expect(attrs?.style).toEqual({ "object-position": position });
  });

  // 큰 그림이 작은 그림 너비보다 넓지 않으면 두 벌을 줄 까닭이 없으므로 srcset 없이 한 벌만 씁니다.
  it("원본이 좁아 큰 그림도 작은 그림 너비 이하이면 한 벌만 씁니다", () => {
    const [key] = Object.entries(artworks).find(([, [width]]) => width <= SMALL_WIDTH) ?? [];
    const attrs = artworkAttrs(/** @type {string} */ (key));
    expect(attrs?.srcset).toBeUndefined();
    expect(attrs?.src).toMatch(/^\/illust\/l\//);
  });

  // eager: 바로 받기(기본은 lazy: 화면에 가까워질 때 받기). 그림이 없는 대상은 null입니다.
  it("첫 화면에 보일 그림은 바로 받고, 없는 대상은 null입니다", () => {
    expect(artworkAttrs("enemy:hydra", { eager: true })?.loading).toBe("eager");
    expect(artworkAttrs("figure:nobody")).toBeNull();
    expect(hasArtwork("figure:nobody")).toBe(false);
  });

  // 그림 표에 없는 파일(히든 카드 등)도 같은 모양의 속성을 만듭니다.
  it("Commons가 아닌 그림 파일도 같은 모양의 속성을 줍니다", () => {
    expect(fileAttrs({ src: "/a.jpg", width: 10, height: 20 })).toMatchObject({
      src: "/a.jpg",
      style: { "object-position": "50% 25%" },
    });
  });
});

// 데이터 검사
describe("그림 목록 (artworks.json)", () => {
  // 그림을 골라 놓고 받지 않았거나(또는 그 반대) 하면 여기서 걸립니다.
  it("고른 그림(picks.json)과 대상이 같습니다. 다르면 pnpm illustrations로 다시 만듭니다", () => {
    const picks = JSON.parse(readFileSync(join(root, "scripts/illustrations/picks.json"), "utf8"));
    expect(Object.keys(artworks).sort()).toEqual(Object.keys(picks).sort());
  });

  // 표에 있는 그림마다 큰 파일(l)과 작은 파일(s)이 실제로 있는지. 없는 것의 경로를 모아 빈 목록과 견줍니다.
  it("모든 그림의 큰 파일과 작은 파일이 public/illust에 있습니다", () => {
    const missing = Object.keys(artworks).flatMap((key) =>
      ["l", "s"]
        .map((size) => `public/illust/${size}/${key.replace(":", "-")}.webp`)
        .filter((path) => !existsSync(join(root, path))),
    );
    expect(missing).toEqual([]);
  });

  // 큰 그림의 긴 변은 800px을 넘지 않습니다.
  it("그림을 원본보다 늘리지 않아 큰 그림의 긴 변은 800px 이하입니다", () => {
    for (const [width, height] of Object.values(artworks)) expect(Math.max(width, height)).toBeLessThanOrEqual(800);
  });

  // 초점의 모양: "50% 30%"
  it("초점은 가로·세로 백분율입니다", () => {
    for (const [, , position] of Object.values(artworks)) expect(position).toMatch(/^\d{1,3}% \d{1,3}%$/);
  });

  // 카드 그림이 Ark 소장 그림과 같은 파일이면 표시가 있어, 카드 상세에서 같은 그림을 두 번 보여 주지 않습니다.
  it("Ark 소장 그림과 같은 그림을 표시합니다", () => {
    expect(isArkArtwork("figure:odin")).toBe(true);
    expect(isArkArtwork("figure:zeus")).toBe(false);
    expect(isArkArtwork("enemy:hydra")).toBe(false);
  });
});
