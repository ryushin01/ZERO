/**
 * 3D 모델(glTF) 읽기. 이 파일과 glTF 로더(@babylonjs/loaders)는 모델이 있는 인물·칸을 처음 그릴 때만 받는 묶음이 됩니다.
 * 같은 모델은 한 번만 받아(AssetContainer) 유닛·칸마다 복제해 씁니다.
 */
import "@babylonjs/loaders/glTF/2.0/index.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture.js";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import "@babylonjs/core/Meshes/instancedMesh.js";

/** @type {Map<string, Promise<import("@babylonjs/core/assetContainer.js").AssetContainer>>} */
const containers = new Map();

/** 반사 환경 한 면의 크기(픽셀). 흐린 그라데이션이라 작아도 됩니다. */
const SKY = 32;

/**
 * 위는 밝고 아래로 갈수록 어두운 큐브 텍스처(+x, -x, +y, -y, +z, -z 순서의 여섯 면).
 * @param {import("@babylonjs/core/scene.js").Scene} scene
 */
function gradientSky(scene) {
  // 높이(-1 바닥 ~ 1 하늘)에 따른 색: 바닥 먹색 → 지평선 회색 → 하늘 따뜻한 흰색
  const shade = (/** @type {number} */ y) => {
    const t = (y + 1) / 2;
    return [40 + 215 * t ** 1.4, 38 + 210 * t ** 1.5, 44 + 190 * t ** 1.7].map(Math.round);
  };
  const face = (/** @type {(v: number) => number} */ heightAt) => {
    const data = new Uint8Array(SKY * SKY * 4);
    for (let row = 0; row < SKY; row++) {
      const [r, g, b] = shade(heightAt(row / (SKY - 1)));
      for (let col = 0; col < SKY; col++) data.set([r, g, b, 255], (row * SKY + col) * 4);
    }
    return data;
  };
  // 옆면은 윗줄(row 0)이 하늘, 아랫줄이 바닥입니다.
  const side = face((v) => 1 - 2 * v);
  return new RawCubeTexture(scene, [side, side, face(() => 1), face(() => -1), side, side], SKY);
}

/** 인스턴스의 원본: 모델 주소 → 장면 원점에 숨겨 둔 복제본 하나 @type {Map<string, Promise<import("@babylonjs/core/node.js").Node>>} */
const masters = new Map();

/**
 * 모델 하나를 장면에 놓고 그 뿌리(root) 노드와 애니메이션 묶음을 돌려줍니다(애니메이션은 멈춘 채로 받음).
 * instanced: 같은 모델을 여러 번 놓을 때(육각 칸) 숨긴 원본의 인스턴스로 만들어, 같은 모델을 한 번에 그립니다.
 * 인물처럼 따로 움직일 수 있는 모델은 복제본을 씁니다.
 * @param {import("@babylonjs/core/scene.js").Scene} scene @param {string} url @param {{ instanced?: boolean }} [options]
 */
/**
 * @typedef {{ root: import("@babylonjs/core/node.js").Node, animations: import("@babylonjs/core/Animations/animationGroup.js").AnimationGroup[] }} LoadedModel
 * @returns {Promise<LoadedModel>}
 */
export async function loadModel(scene, url, { instanced = false } = {}) {
  // glb 안에 든 텍스처를 blob: 주소의 <img>로 풀면 운영 CSP(img-src 'self' data:)에 막힙니다.
  // ImageBitmap으로 바로 풀게 해 주소를 만들지 않습니다(이 판의 엔진에만 적용).
  scene.getEngine()._features.forceBitmapOverHTMLImageElement = true;
  // 판의 칸은 빛이 필요 없는 셰이더로 그리지만, 모델의 재질(PBR)은 빛이 있어야 보입니다. 처음 모델을 받을 때 하늘빛 하나를 켭니다.
  if (!scene.lights.length) new HemisphericLight("sky-light", new Vector3(-0.4, 1, -0.5), scene).intensity = 1.2;
  // 금속 재질(유광 칸 등)은 주변이 비쳐야 광이 납니다. 바깥 파일 없이 만든 하늘·바닥 그라데이션을 반사 환경으로 씁니다.
  if (!scene.environmentTexture) {
    scene.environmentTexture = gradientSky(scene);
    // 판 뒤쪽 위의 점광원: 카메라와 거울 각도인 칸에 반짝이는 하이라이트를 만들어 유광이 드러나게 합니다.
    new PointLight("gloss-light", new Vector3(1.5, 10, 8), scene).intensity = 30;
  }
  if (!containers.has(url)) containers.set(url, LoadAssetContainerAsync(url, scene));
  const container = await /** @type {Promise<import("@babylonjs/core/assetContainer.js").AssetContainer>} */ (
    containers.get(url)
  );
  // 복제본(clone): 받은 원본은 장면에 넣지 않으므로, 원본에 기대는 인스턴스가 아니라 복제본을 만듭니다.
  const copy = () => {
    const entries = container.instantiateModelsToScene(undefined, false, { doNotInstantiate: true });
    // glTF 로더는 첫 애니메이션을 바로 재생하므로 멈춰 두고, 어떤 동작을 할지는 부르는 쪽이 고릅니다.
    for (const group of entries.animationGroups) group.stop();
    return {
      root: /** @type {import("@babylonjs/core/node.js").Node} */ (entries.rootNodes[0]),
      animations: entries.animationGroups,
    };
  };
  if (!instanced) return copy();
  // 원본은 처음 한 번만 만들어 원점에 두고 숨깁니다(숨겨도 인스턴스는 그려짐). 옮기면 인스턴스 자리가 어긋나므로 그대로 둡니다.
  if (!masters.has(url)) {
    const { root: master } = copy();
    for (const mesh of master.getChildMeshes()) mesh.isVisible = false;
    masters.set(url, Promise.resolve(master));
  }
  const master = await /** @type {Promise<import("@babylonjs/core/node.js").Node>} */ (masters.get(url));
  const root = new TransformNode(`${url}#${master.getChildMeshes().length}`, scene);
  for (const mesh of master.getChildMeshes()) {
    if (!(mesh instanceof Mesh) || !mesh.geometry) continue;
    const instance = mesh.createInstance(`${mesh.name}+`);
    // 원본 조각의 월드 변환(glTF의 좌표계 바꾸기 포함)을 그대로 옮겨, 새 뿌리 아래에서 원본과 같은 모양이 되게 합니다.
    mesh
      .computeWorldMatrix(true)
      .decompose(instance.scaling, (instance.rotationQuaternion ??= new Quaternion()), instance.position);
    instance.parent = root;
  }
  return { root, animations: [] };
}
