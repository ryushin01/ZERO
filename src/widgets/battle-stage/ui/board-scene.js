/**
 * 피규어 게임의 3D 판(Babylon.js). 육각 칸과, 인물을 대신하는 색 막대를 그립니다.
 * 이 파일과 Babylon 모듈은 피규어 게임의 판에 처음 들어갈 때만 받는 묶음이 됩니다. (board.js의 import())
 *
 * - 칸: 육각기둥 하나씩. 지형마다 색과 높이가 다르고, 갈 수 있는 칸·칠 수 있는 칸·고른 칸은 색을 섞어 알립니다.
 * - 막대: 인물마다 색이 다른 네모 기둥. 종류에 따라 키가 다르고, 체력이 줄면 낮아집니다.
 *   받침으로 편을 가릅니다(1번 편은 둥근 금빛, 2번 편은 네모난 붉은빛). 지휘관은 머리에 흰 덮개를 씁니다.
 * - 나중에 3D 모델을 받으면 막대를 만드는 makeBar만 바꾸면 됩니다.
 */
import "@babylonjs/core/Culling/ray.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { Scene } from "@babylonjs/core/scene.js";
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { modelUrl } from "../model/models.js";
import { BOARD_FRAGMENT, BOARD_VERTEX } from "./shaders.js";

/**
 * 판이 그릴 정보. 피규어 게임 화면(pages/skirmish)이 만들어 넘깁니다.
 * @typedef {{ key: string, c: number, r: number, terrain: string, mark: string }} TileLook
 * @typedef {{ uid: string, ref: string, c: number, r: number, side: 0 | 1, hue: number, tall: number, leader: boolean, hp: number }} BarLook
 * @typedef {{ id: string, cols: number, rows: number, tiles: TileLook[], bars: BarLook[] }} BoardLook
 * @typedef {[number, number, number]} Rgb
 * @typedef {import("@babylonjs/core/Meshes/transformNode.js").TransformNode} TransformNode
 */

/** 육각 칸의 줄 간격(가로 폭 1일 때 √3/2) */
const ROW = 0.866;
/** 지형마다 색과 높이 */
const TERRAIN = /** @type {Record<string, { rgb: Rgb, height: number }>} */ ({
  plain: { rgb: [0.34, 0.36, 0.33], height: 0.12 },
  forest: { rgb: [0.2, 0.4, 0.24], height: 0.2 },
  water: { rgb: [0.16, 0.36, 0.55], height: 0.05 },
  high: { rgb: [0.5, 0.44, 0.33], height: 0.45 },
  wall: { rgb: [0.13, 0.13, 0.15], height: 0.95 },
  shrine: { rgb: [0.72, 0.6, 0.28], height: 0.24 },
  rift: { rgb: [0.38, 0.2, 0.52], height: 0.08 },
  lava: { rgb: [0.75, 0.3, 0.12], height: 0.08 },
  swamp: { rgb: [0.3, 0.36, 0.2], height: 0.06 },
  void: { rgb: [0.06, 0.06, 0.1], height: 0.01 },
  snare: { rgb: [0.55, 0.68, 0.76], height: 0.1 },
  spring: { rgb: [0.25, 0.55, 0.52], height: 0.1 },
});
/** 표시마다 섞을 색과 비율 */
const MARK = /** @type {Record<string, { rgb: Rgb, mix: number }>} */ ({
  reach: { rgb: [0.95, 0.88, 0.6], mix: 0.38 },
  target: { rgb: [0.95, 0.2, 0.15], mix: 0.6 },
  selected: { rgb: [1, 0.82, 0.3], mix: 0.75 },
});
/** 편마다 다른 받침 색 */
const BASE = /** @type {Rgb[]} */ ([
  [0.85, 0.7, 0.3],
  [0.55, 0.12, 0.12],
]);

/**
 * 색상(0~359도)을 밝고 또렷한 RGB로 바꿉니다(HSL에서 채도 70%, 밝기 55%).
 * @param {number} hue @returns {Rgb}
 */
function hueRgb(hue) {
  const s = 0.7;
  const l = 0.55;
  const a = s * Math.min(l, 1 - l);
  const f = (/** @type {number} */ n) => {
    const k = (n + hue / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

/**
 * 장면을 만들어, 바깥에서 조종할 수 있는 함수 묶음을 돌려줍니다.
 * @param {HTMLCanvasElement} canvas @param {{ onPick: (key: string) => void }} options
 */
export function createBoardScene(canvas, { onPick }) {
  const engine = new Engine(
    canvas,
    true,
    { stencil: false, preserveDrawingBuffer: false, premultipliedAlpha: false, doNotHandleTouchAction: true },
    false,
  );
  const scene = new Scene(engine);
  // Babylon이 키보드·포인터를 직접 받지 않게 합니다(누르기는 아래에서 직접 처리). 초점도 받지 않습니다.
  scene.detachControl();
  canvas.removeAttribute("tabindex");
  scene.skipPointerMovePicking = true;
  // 바탕은 투명하게 두어 화면의 배경색이 그대로 보입니다.
  scene.clearColor = new Color4(0, 0, 0, 0);

  const camera = new TargetCamera("eye", new Vector3(0, 8, -8), scene);
  // 시야각을 좁혀(멀리서 당겨 봄) 가장자리의 막대가 비스듬히 누워 보이지 않게 합니다.
  camera.fov = 0.28;
  camera.minZ = 0.1;
  camera.maxZ = 200;

  /** 같은 색은 재질 하나를 함께 씁니다. @type {Map<string, ShaderMaterial>} */
  const materials = new Map();
  /** @param {Rgb} rgb */
  const materialOf = (rgb) => {
    const name = rgb.map((v) => v.toFixed(2)).join(",");
    let mat = materials.get(name);
    if (!mat) {
      mat = new ShaderMaterial(
        `m${name}`,
        scene,
        { vertexSource: BOARD_VERTEX, fragmentSource: BOARD_FRAGMENT },
        { attributes: ["position", "normal"], uniforms: ["world", "worldViewProjection", "color"] },
      );
      mat.setColor3("color", new Color3(rgb[0], rgb[1], rgb[2]));
      materials.set(name, mat);
    }
    return mat;
  };

  /** @type {Map<string, import("@babylonjs/core/Meshes/mesh.js").Mesh>} */
  const tiles = new Map();
  /**
   * @typedef {import("@babylonjs/core/Meshes/mesh.js").Mesh} Mesh
   * @type {Map<string, { root: Mesh, bar: Mesh, cap: Mesh | null, goal: Vector3, model: TransformNode | null }>}
   */
  const bars = new Map();
  let boardId = "";
  let cols = 1;
  let rows = 1;
  /** 다시 그려야 하는지(바뀐 것이 없으면 그리지 않아 전기를 아낍니다) */
  let dirty = true;
  /** 받았지만 재질(셰이더)이 아직 준비되지 않은 모델 조각. 준비될 때까지는 쉬지 않고 그립니다. @type {import("@babylonjs/core/Meshes/abstractMesh.js").AbstractMesh[]} */
  let warming = [];

  /** 칸의 가운데 자리(x는 오른쪽, z는 화면 안쪽). 홀수 줄은 반 칸 오른쪽으로 밀립니다. @param {number} c @param {number} r */
  const spot = (c, r) => ({ x: c + (r % 2) * 0.5 - cols / 2 + 0.25, z: ((rows - 1) / 2 - r) * ROW });

  /** 판 전체가 화면에 들어오게 카메라를 놓습니다. */
  function frame() {
    const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
    // 가로로 판이 다 보이는 거리와 세로로 다 보이는 거리 가운데 먼 쪽
    const halfW = (cols + 1.5) / 2;
    const halfD = (rows * ROW + 2) / 2;
    const tanV = Math.tan(camera.fov / 2);
    // 60도쯤 위에서 내려다봅니다. 기울여 보면 앞줄이 더 넓게 보이므로 거리를 조금 더 둡니다.
    const tilt = 1.05;
    const dist =
      Math.max(halfW / (tanV * aspect), (halfD * Math.sin(tilt)) / tanV) * 1.04 + halfD * Math.cos(tilt) * 0.5;
    camera.position.set(0, dist * Math.sin(tilt), -dist * Math.cos(tilt));
    camera.setTarget(new Vector3(0, 0, -0.3));
  }

  /** 판이 바뀌면 칸을 새로 만듭니다. @param {BoardLook} look */
  function buildTiles(look) {
    for (const mesh of tiles.values()) mesh.dispose();
    tiles.clear();
    for (const entry of bars.values()) entry.root.dispose();
    bars.clear();
    boardId = look.id;
    cols = look.cols;
    rows = look.rows;
    for (const tile of look.tiles) {
      const { height } = TERRAIN[tile.terrain] ?? TERRAIN.plain;
      // 육각기둥 = 옆면이 6개인 원기둥. 30도 돌려 뾰족한 쪽이 위아래로 오게 합니다(DOM 판과 같은 방향).
      const mesh = CreateCylinder(`t${tile.key}`, { height, diameter: 1.1, tessellation: 6 }, scene);
      mesh.rotation.y = Math.PI / 6;
      const { x, z } = spot(tile.c, tile.r);
      mesh.position.set(x, height / 2, z);
      mesh.metadata = { key: tile.key };
      tiles.set(tile.key, mesh);
    }
    frame();
  }

  /** 막대 하나(받침 + 기둥 + 지휘관 덮개). 3D 모델을 받으면 이 함수만 바꿉니다. @param {BarLook} look */
  function makeBar(look) {
    const root = CreateCylinder(
      `b${look.uid}`,
      { height: 0.07, diameter: 0.82, tessellation: look.side === 0 ? 24 : 4 },
      scene,
    );
    root.material = materialOf(BASE[look.side]);
    const bar = CreateBox(`p${look.uid}`, { width: 0.4, depth: 0.4, height: 1 }, scene);
    bar.parent = root;
    bar.material = materialOf(hueRgb(look.hue));
    let cap = null;
    if (look.leader) {
      cap = CreateBox(`c${look.uid}`, { width: 0.52, depth: 0.52, height: 0.1 }, scene);
      cap.parent = root;
      cap.material = materialOf([0.96, 0.94, 0.88]);
    }
    /** @type {{ root: Mesh, bar: Mesh, cap: Mesh | null, goal: Vector3, model: TransformNode | null }} */
    const entry = { root, bar, cap, goal: new Vector3(), model: null };
    // 3D 모델이 있는 인물은 모델을 받아 막대와 바꿉니다. 받는 동안·받지 못하면 막대 그대로 둡니다.
    const url = modelUrl(look.ref);
    if (url)
      void import("./model-loader.js")
        .then(({ loadModel }) => loadModel(scene, url))
        .then((node) => {
          const model = /** @type {TransformNode} */ (node);
          // 그사이 유닛이 쓰러져 막대를 치웠으면 모델도 버립니다.
          if (root.isDisposed()) {
            model.dispose();
            return;
          }
          // 발이 받침 위에 오고, 키가 종류에 맞게(신이 가장 큼) 크기를 맞춥니다.
          const { min, max } = model.getHierarchyBoundingVectors();
          const scale = look.tall / Math.max(0.001, max.y - min.y);
          model.scaling.scaleInPlace(scale);
          model.position.y = 0.035 - min.y * scale;
          model.parent = root;
          bar.setEnabled(false);
          if (cap) cap.position.y = 0.035 + look.tall + 0.05;
          entry.model = model;
          warming.push(...model.getChildMeshes());
          dirty = true;
        })
        .catch(() => undefined);
    return entry;
  }

  /** 그 칸의 윗면 높이 @param {BoardLook} look @param {number} c @param {number} r */
  const topOf = (look, c, r) => TERRAIN[look.tiles[r * look.cols + c]?.terrain]?.height ?? 0.12;

  return {
    engine,
    /** 판의 지금 모습을 반영합니다. @param {BoardLook} look */
    update(look) {
      if (look.id !== boardId) buildTiles(look);
      for (const tile of look.tiles) {
        const mesh = tiles.get(tile.key);
        if (!mesh) continue;
        const base = (TERRAIN[tile.terrain] ?? TERRAIN.plain).rgb;
        const mark = MARK[tile.mark];
        mesh.material = materialOf(
          mark ? /** @type {Rgb} */ (base.map((v, i) => v + (mark.rgb[i] - v) * mark.mix)) : base,
        );
      }
      // 쓰러진 유닛의 막대는 치웁니다.
      const alive = new Set(look.bars.map((bar) => bar.uid));
      for (const [uid, entry] of bars) {
        if (alive.has(uid)) continue;
        entry.root.dispose();
        bars.delete(uid);
      }
      for (const bar of look.bars) {
        let entry = bars.get(bar.uid);
        const fresh = !entry;
        if (!entry) {
          entry = makeBar(bar);
          bars.set(bar.uid, entry);
        }
        const { x, z } = spot(bar.c, bar.r);
        entry.goal.set(x, topOf(look, bar.c, bar.r) + 0.035, z);
        // 새로 놓은 막대는 바로 그 자리에, 있던 막대는 그리는 동안 조금씩 옮깁니다.
        if (fresh) entry.root.position.copyFrom(entry.goal);
        // 체력이 줄수록 낮아집니다(바닥까지 사라지지는 않게 35%는 남김).
        const height = bar.tall * (0.35 + 0.65 * Math.max(0, bar.hp));
        entry.bar.scaling.y = height;
        entry.bar.position.y = 0.035 + height / 2;
        // 모델은 키를 바꾸지 않습니다(남은 체력은 판의 글자로 봄).
        if (entry.cap && !entry.model) entry.cap.position.y = 0.035 + height + 0.05;
        const key = `${bar.c},${bar.r}`;
        for (const mesh of [entry.root, entry.bar, entry.cap, ...(entry.model?.getChildMeshes() ?? [])])
          if (mesh) mesh.metadata = { key };
      }
      dirty = true;
    },
    /** 화면의 그 자리(캔버스 안 좌표)에 있는 칸의 열쇠. 없으면 null @param {number} x @param {number} y */
    pick(x, y) {
      const hit = scene.pick(x, y);
      return hit?.pickedMesh?.metadata?.key ?? null;
    },
    resize() {
      engine.resize();
      frame();
      dirty = true;
    },
    resume() {
      dirty = true;
      engine.stopRenderLoop();
      engine.runRenderLoop(() => {
        // 막대를 목표 자리로 조금씩 옮깁니다. 다 왔으면 그리기를 쉽니다.
        for (const entry of bars.values()) {
          if (Vector3.DistanceSquared(entry.root.position, entry.goal) < 0.0001) continue;
          Vector3.LerpToRef(entry.root.position, entry.goal, 0.22, entry.root.position);
          dirty = true;
        }
        // 모델의 재질은 처음 그릴 때 셰이더를 만들므로, 다 준비될 때까지 그립니다.
        if (warming.length) {
          warming = warming.filter((mesh) => !mesh.isDisposed() && !mesh.isReady(true));
          dirty = true;
        }
        if (!dirty) return;
        dirty = false;
        scene.render();
      });
    },
    pause() {
      engine.stopRenderLoop();
    },
    onPick,
  };
}
