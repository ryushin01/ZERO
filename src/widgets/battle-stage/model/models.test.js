// 3D 모델 목록: 목록에 있는 인물만 모델 주소가 나오고, 나머지는 색 막대로 그립니다(null).
import { describe, expect, it } from "vitest";

import { FIGURE_MODELS, modelUrl } from "./models.js";

describe("피규어 3D 모델 목록", () => {
  it("목록에 있는 인물은 public/models/ 안의 주소를, 없는 인물은 null을 돌려줍니다", () => {
    const models = { zeus: "zeus/model.glb" };
    expect(modelUrl("zeus", models)).toBe("/models/zeus/model.glb");
    expect(modelUrl("odin", models)).toBeNull();
    expect(modelUrl(undefined, models)).toBeNull();
  });

  it("목록의 파일은 glTF(.glb 또는 .gltf)이고 폴더 안에 있습니다", () => {
    for (const file of Object.values(FIGURE_MODELS)) expect(file).toMatch(/^[^/]+\/.+\.(glb|gltf)$/i);
  });
});
