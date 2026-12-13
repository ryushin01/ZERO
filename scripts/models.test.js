// 3D 모델 목록 검사. public/models/ 폴더와 생성된 목록이 어긋나면 실패합니다(pnpm models로 고침).
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ARMS_DIR, ENEMIES_DIR, OUTPUT, pickModel, render, scanModels, TILES_DIR } from "./models.mjs";

describe("3D 모델 목록", () => {
  it("폴더 안에 .glb가 있으면 그것을, 없으면 .gltf를 고르고, glTF가 없으면 null입니다", () => {
    expect(pickModel(["thor.gltf", "thor.bin", "a.glb"])).toBe("a.glb");
    expect(pickModel(["thor.bin", "thor.GLTF", "tex.png"])).toBe("thor.GLTF");
    expect(pickModel(["thor.fbx", "readme.txt"])).toBeNull();
  });

  it("폴더 이름이 인물 slug가 되고, glTF가 없는 폴더와 낱개 파일은 건너뜁니다", () => {
    const dir = mkdtempSync(join(tmpdir(), "models-"));
    try {
      mkdirSync(join(dir, "thor"));
      writeFileSync(join(dir, "thor", "model.glb"), "");
      mkdirSync(join(dir, "zeus"));
      writeFileSync(join(dir, "zeus", "scene.gltf"), "");
      mkdirSync(join(dir, "empty"));
      writeFileSync(join(dir, "loose.glb"), "");
      expect(scanModels(dir)).toEqual({ thor: "thor/model.glb", zeus: "zeus/scene.gltf" });
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it("폴더가 없으면 빈 목록입니다", () => {
    expect(scanModels(join(tmpdir(), "models-없는-폴더"))).toEqual({});
  });

  it("생성된 목록이 public/models/·public/tiles/·public/enemies/·public/arms/ 와 같습니다. 다르면 pnpm models로 고칩니다", () => {
    expect(readFileSync(OUTPUT, "utf8")).toBe(
      render(scanModels(), scanModels(TILES_DIR), scanModels(ENEMIES_DIR), scanModels(ARMS_DIR)),
    );
  });
});
