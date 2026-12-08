/**
 * 3D 모델(glTF) 읽기. 이 파일과 glTF 로더(@babylonjs/loaders)는 모델이 있는 인물을 처음 그릴 때만 받는 묶음이 됩니다.
 * 같은 모델은 한 번만 받아(AssetContainer) 유닛마다 복제해 씁니다.
 */
import "@babylonjs/loaders/glTF/2.0/index.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";

/** @type {Map<string, Promise<import("@babylonjs/core/assetContainer.js").AssetContainer>>} */
const containers = new Map();

/**
 * 모델 하나를 장면에 복제해 그 뿌리(root) 노드를 돌려줍니다.
 * @param {import("@babylonjs/core/scene.js").Scene} scene @param {string} url
 */
export async function loadModel(scene, url) {
  // 판의 칸은 빛이 필요 없는 셰이더로 그리지만, 모델의 재질(PBR)은 빛이 있어야 보입니다. 처음 모델을 받을 때 하늘빛 하나를 켭니다.
  if (!scene.lights.length) new HemisphericLight("sky-light", new Vector3(-0.4, 1, -0.5), scene).intensity = 1.2;
  if (!containers.has(url)) containers.set(url, LoadAssetContainerAsync(url, scene));
  const container = await /** @type {Promise<import("@babylonjs/core/assetContainer.js").AssetContainer>} */ (
    containers.get(url)
  );
  // 복제본(clone): 받은 원본은 장면에 넣지 않으므로, 원본에 기대는 인스턴스가 아니라 복제본을 만듭니다.
  const entries = container.instantiateModelsToScene(undefined, false, { doNotInstantiate: true });
  return /** @type {import("@babylonjs/core/node.js").Node} */ (entries.rootNodes[0]);
}
