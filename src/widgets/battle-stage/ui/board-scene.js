/**
 * 피규어 게임의 3D 판(Babylon.js). 육각 칸과, 인물을 대신하는 색 막대를 그립니다.
 * 이 파일과 Babylon 모듈은 피규어 게임의 판에 처음 들어갈 때만 받는 묶음이 됩니다. (board.js의 import())
 *
 * - 칸: 육각기둥 하나씩. 지형마다 색과 높이가 다르고, 갈 수 있는 칸·칠 수 있는 칸·고른 칸은 색을 섞어 알립니다.
 * - 막대: 인물마다 색이 다른 네모 기둥. 종류에 따라 키가 다르고, 체력이 줄면 낮아집니다.
 *   받침으로 편을 가릅니다(1번 편은 둥근 금빛, 2번 편은 네모난 붉은빛). 지휘관은 머리에 흰 덮개를 씁니다.
 * - 나중에 3D 모델을 받으면 막대를 만드는 makeBar만 바꾸면 됩니다.
 */
import { Ray } from "@babylonjs/core/Culling/ray.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { Scene } from "@babylonjs/core/scene.js";
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { armUrl, enemyUrl, modelUrl, tileUrl } from "../model/models.js";
import { barMotion, startMotion } from "../model/motion.js";
import { BOARD_FRAGMENT, BOARD_VERTEX } from "./shaders.js";

/**
 * 판이 그릴 정보. 피규어 게임 화면(pages/skirmish)이 만들어 넘깁니다.
 * @typedef {{ key: string, c: number, r: number, terrain: string, mark: string }} TileLook
 * @typedef {{ uid: string, ref: string, source?: "figure" | "enemy" | "summon", arms?: string[], c: number, r: number, side: 0 | 1, hue: number, tall: number, leader: boolean, hp: number }} BarLook
 * @typedef {{ id: string, cols: number, rows: number, tiles: TileLook[], bars: BarLook[] }} BoardLook
 * @typedef {[number, number, number]} Rgb
 */

/** 육각 칸의 줄 간격(가로 폭 1일 때 √3/2) */
const ROW = 0.866;
/** 지형마다 색과 높이. 색은 칸 모델(public/tiles)의 금속 색과 같습니다(모델이 없거나 받는 동안 보이는 육각기둥). */
const TERRAIN = /** @type {Record<string, { rgb: Rgb, height: number }>} */ ({
  plain: { rgb: [0.35, 0.38, 0.44], height: 0.12 },
  forest: { rgb: [0.08, 0.37, 0.24], height: 0.2 },
  water: { rgb: [0.09, 0.23, 0.55], height: 0.05 },
  high: { rgb: [0.59, 0.37, 0.18], height: 0.45 },
  wall: { rgb: [0.2, 0.2, 0.24], height: 0.95 },
  shrine: { rgb: [0.75, 0.55, 0.16], height: 0.24 },
  rift: { rgb: [0.35, 0.14, 0.55], height: 0.08 },
  lava: { rgb: [0.59, 0.09, 0.09], height: 0.08 },
  swamp: { rgb: [0.29, 0.33, 0.14], height: 0.06 },
  void: { rgb: [0.12, 0.09, 0.18], height: 0.01 },
  snare: { rgb: [0.67, 0.69, 0.73], height: 0.1 },
  spring: { rgb: [0.08, 0.45, 0.47], height: 0.1 },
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
  /** @param {Rgb} rgb @param {number} [gloss] 광택(유광 금속은 1, 빛만 받는 무광 표시 테두리는 0) */
  const materialOf = (rgb, gloss = 1) => {
    const name = `${rgb.map((v) => v.toFixed(2)).join(",")}/${gloss}`;
    let mat = materials.get(name);
    if (!mat) {
      mat = new ShaderMaterial(
        `m${name}`,
        scene,
        { vertexSource: BOARD_VERTEX, fragmentSource: BOARD_FRAGMENT },
        {
          attributes: ["position", "normal"],
          uniforms: ["world", "worldViewProjection", "color", "gloss", "cameraPosition"],
        },
      );
      mat.setColor3("color", new Color3(rgb[0], rgb[1], rgb[2]));
      mat.setFloat("gloss", gloss);
      materials.set(name, mat);
    }
    return mat;
  };

  /** @type {Map<string, import("@babylonjs/core/Meshes/mesh.js").Mesh>} */
  const tiles = new Map();
  /**
   * @typedef {import("@babylonjs/core/Meshes/mesh.js").Mesh} Mesh
   * @typedef {import("@babylonjs/core/Animations/animationGroup.js").AnimationGroup} AnimationGroup
   * @typedef {{ root: Mesh, bar: Mesh, cap: Mesh | null, goal: Vector3, model: TransformNode | null, cell: string,
   *   clips: AnimationGroup[], state: import("../model/motion.js").BarState | null, moving: boolean }} BarEntry
   * clips: 모델의 애니메이션, state: 지난 칸·체력(동작 고르기용), moving: 걷기 동작 중인지
   * @type {Map<string, BarEntry>}
   */
  const bars = new Map();
  /**
   * 모델의 동작 하나를 재생합니다(규칙은 model/motion.js의 startMotion).
   * @param {BarEntry} entry @param {import("../model/motion.js").MotionKind} kind @param {() => void} [then]
   */
  function playMotion(entry, kind, then) {
    if (startMotion(entry.clips, kind, then)) dirty = true;
  }

  /** 쓰러지는 동작을 하는 중인 유닛(동작이 끝나면 치움). 이 동안에도 그립니다. @type {Set<BarEntry>} */
  const dying = new Set();

  /** 유닛 하나를 치웁니다(모델의 애니메이션도 함께). @param {BarEntry} entry */
  function removeBar(entry) {
    for (const g of entry.clips) g.dispose();
    entry.root.dispose();
    dying.delete(entry);
    dirty = true;
  }

  /** 칸 모델(public/tiles)로 그린 칸: 칸 열쇠 → 모델을 담은 노드 @type {Map<string, TransformNode>} */
  const tileModels = new Map();
  /** 칸 모델의 윗면 높이(가운데에 위에서 쏜 광선이 닿은 곳). 유닛이 이 높이에 섭니다. @type {Map<string, number>} */
  const tops = new Map();
  /** 칸 모델 위의 표시 테두리(이동 가능·공격 대상·선택). 모델은 색을 섞을 수 없어 테두리로 보입니다. @type {Map<string, Mesh>} */
  const rings = new Map();
  /** 칸마다 지금 표시 @type {Map<string, string>} */
  const marks = new Map();
  let boardId = "";
  let cols = 1;
  let rows = 1;
  /** 다시 그려야 하는지(바뀐 것이 없으면 그리지 않아 전기를 아낍니다) */
  let dirty = true;
  /** 받았지만 재질(셰이더)이 아직 준비되지 않은 모델 조각. 준비될 때까지는 쉬지 않고 그립니다. @type {import("@babylonjs/core/Meshes/abstractMesh.js").AbstractMesh[]} */
  let warming = [];
  /** 재질 준비를 기다리는 끝 시각. 텍스처를 받지 못해 끝내 준비되지 않으면 이때 그만 기다립니다. */
  let warmUntil = 0;
  /** 모델이 준비되면 숨길 육각기둥: 칸 열쇠 → 그 칸 모델의 조각. 준비 전에는 육각기둥이 보여 판이 비지 않습니다. @type {Map<string, import("@babylonjs/core/Meshes/abstractMesh.js").AbstractMesh[]>} */
  const hiding = new Map();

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
    for (const node of [...tileModels.values(), ...rings.values()]) node.dispose();
    tileModels.clear();
    hiding.clear();
    rings.clear();
    tops.clear();
    marks.clear();
    for (const entry of [...bars.values(), ...dying]) removeBar(entry);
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
      // 이 지형의 칸 모델이 있으면 받아서 육각기둥과 바꿉니다. 받는 동안·받지 못하면 육각기둥 그대로 둡니다.
      const url = tileUrl(tile.terrain);
      if (url) placeTile(tile.key, x, z, url, look.id);
    }
    frame();
  }

  /**
   * 칸 모델 하나를 칸 자리에 놓습니다.
   * @param {string} key @param {number} x @param {number} z @param {string} url @param {string} id 받기 시작할 때의 판
   */
  function placeTile(key, x, z, url, id) {
    void import("./model-loader.js")
      .then(({ loadModel }) => loadModel(scene, url, { instanced: true }))
      .then(({ root: node }) => {
        const model = /** @type {TransformNode} */ (node);
        const column = tiles.get(key);
        // 그사이 판이 바뀌었으면 버립니다.
        if (boardId !== id || !column || column.isDisposed()) {
          model.dispose();
          return;
        }
        // glTF의 뿌리 노드는 좌표계를 바꾸려고 회전을 쓰므로, 빈 노드(holder)에 담아 옮기고 돌립니다.
        const holder = new TransformNode(`h${key}`, scene);
        model.parent = holder;
        const { min, max } = model.getHierarchyBoundingVectors();
        // 마주 보는 평평한 변 사이를 칸 간격(1)에 맞춥니다. 뾰족한 꼭짓점이 ±X 쪽인 모델은 30도 돌려 ±Z 쪽으로 둡니다.
        // 0.97: 칸 사이에 가는 이음매를 남겨 육각 칸 경계가 보이게 합니다.
        const scale = 0.97 / Math.max(0.001, Math.min(max.x - min.x, max.z - min.z));
        if (max.x - min.x > max.z - min.z) holder.rotation.y = Math.PI / 6;
        holder.scaling.setAll(scale);
        // 바닥이 판(y = 0)에 닿게 놓습니다.
        holder.position.set(x, -min.y * scale, z);
        const meshes = model.getChildMeshes();
        for (const mesh of meshes) mesh.metadata = { key };
        hiding.set(key, meshes);
        tileModels.set(key, holder);
        // 가운데에 위에서 광선을 쏘아 윗면 높이를 잽니다(언덕이면 언덕 꼭대기, 성이면 안뜰).
        holder.computeWorldMatrix(true);
        for (const mesh of meshes) mesh.computeWorldMatrix(true);
        const hit = scene.pickWithRay(new Ray(new Vector3(x, 20, z), new Vector3(0, -1, 0), 40), (mesh) =>
          meshes.includes(mesh),
        );
        tops.set(key, hit?.pickedPoint?.y ?? 0.12);
        // 이 칸에 선 유닛을 새 높이로 올리고, 지금 표시를 테두리로 다시 그립니다.
        for (const entry of bars.values()) if (entry.cell === key) entry.goal.y = tops.get(key) + 0.035;
        paintRing(key, x, z);
        warming.push(...meshes);
        warmUntil = performance.now() + 10000;
        dirty = true;
      })
      .catch(() => undefined);
  }

  /** 칸 모델 위의 표시 테두리를 지금 표시에 맞춥니다(표시가 없으면 숨김). @param {string} key @param {number} x @param {number} z */
  function paintRing(key, x, z) {
    const mark = MARK[marks.get(key) ?? ""];
    let ring = rings.get(key);
    if (!mark) {
      ring?.setEnabled(false);
      return;
    }
    if (!ring) {
      // 옆면이 6개인 고리 = 육각 테두리. 30도 돌려 칸과 같은 방향으로 둡니다.
      ring = CreateTorus(`r${key}`, { diameter: 0.86, thickness: 0.06, tessellation: 6 }, scene);
      ring.rotation.y = Math.PI / 6;
      ring.position.set(x, (tops.get(key) ?? 0.12) + 0.03, z);
      ring.metadata = { key };
      rings.set(key, ring);
    }
    // 테두리는 광택 없이 또렷하게 둡니다(금속 칸 위에서 잘 보이게).
    ring.material = materialOf(mark.rgb, 0);
    ring.setEnabled(true);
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
    /** @type {BarEntry} */
    const entry = { root, bar, cap, goal: new Vector3(), model: null, cell: "", clips: [], state: null, moving: false };
    // 3D 모델이 있는 인물·괴물은 모델을 받아 막대와 바꿉니다. 받는 동안·받지 못하면 막대 그대로 둡니다.
    // 원정의 괴물은 카드 전투와 같은 public/enemies 모델을 씁니다.
    const url = look.source === "enemy" ? enemyUrl(look.ref) : modelUrl(look.ref);
    // 모델이 없는 유닛은 막대 옆에 무구를 세웁니다(모델이 있으면 모델을 받은 뒤 손에 쥐어 줌).
    if (!url) placeArm(entry, look, null);
    if (url)
      void import("./model-loader.js")
        .then(({ loadModel }) => loadModel(scene, url))
        .then(({ root: node, animations }) => {
          const model = /** @type {TransformNode} */ (node);
          // 그사이 유닛이 쓰러져 막대를 치웠으면 모델도 버립니다.
          if (root.isDisposed()) {
            for (const g of animations) g.dispose();
            model.dispose();
            return;
          }
          // 두 편이 마주 보게 돌립니다. glTF의 앞쪽(+Z)은 판 안쪽이므로 1번 편(왼쪽)은 오른쪽(+X), 2번 편은 왼쪽을 보게 합니다.
          const facing = new TransformNode(`f${look.uid}`, scene);
          facing.rotation.y = look.side === 0 ? Math.PI / 2 : -Math.PI / 2;
          facing.parent = root;
          // 발이 받침 위에 오고, 키가 종류에 맞게(신이 가장 큼) 크기를 맞춥니다.
          const { min, max } = model.getHierarchyBoundingVectors();
          // 옆으로 긴 모델(네발짐승 등)은 칸 폭 1.1을 넘지 않게 줄여 옆 칸을 덮지 않게 합니다.
          const wide = Math.max(max.x - min.x, max.z - min.z, 0.001);
          const scale = Math.min(look.tall / Math.max(0.001, max.y - min.y), 1.1 / wide);
          model.scaling.scaleInPlace(scale);
          model.position.y = 0.035 - min.y * scale;
          model.parent = facing;
          bar.setEnabled(false);
          // 지휘관 덮개는 모델의 실제 키(폭 때문에 줄었을 수 있음) 바로 위에 둡니다.
          if (cap) cap.position.y = 0.035 + (max.y - min.y) * scale + 0.05;
          entry.model = model;
          entry.clips = animations;
          // 모델에 든 대기 동작을 반복합니다(없으면 정지한 채 섬).
          playMotion(entry, entry.moving ? "move" : "idle");
          warming.push(...model.getChildMeshes());
          placeArm(entry, look, model);
          dirty = true;
        })
        .catch(() => undefined);
    return entry;
  }

  /** 받침 둘레에 무구를 세울 자리(x, z, 기울기). 앞쪽 양옆 → 옆 → 뒤 순서라 카메라 쪽 무구가 먼저 보입니다. */
  const ARM_SPOTS = [
    [0.3, -0.22, -0.25],
    [-0.3, -0.22, 0.25],
    [0.38, 0.1, -0.2],
    [-0.38, 0.1, 0.2],
    [0, 0.36, 0],
  ];

  /**
   * 유닛이 든 무구들의 모델(public/arms)을 놓습니다(최대 다섯 점). 첫째 무구는 인물 모델에 손 뼈대(이름에 hand가 든 노드, 오른손 먼저)가
   * 있으면 손에 쥐어 주고, 나머지(와 손이 없을 때의 첫째)는 받침 둘레에 세웁니다. 모델이 없거나 받지 못한 무구는 건너뜁니다.
   * @param {BarEntry} entry @param {BarLook} look @param {TransformNode | null} figure 인물 모델(없으면 막대)
   */
  function placeArm(entry, look, figure) {
    (look.arms ?? []).forEach((id, i) => placeOneArm(entry, look, figure, id, i));
  }

  /**
   * 무구 하나를 놓습니다. @param {BarEntry} entry @param {BarLook} look @param {TransformNode | null} figure
   * @param {string} id 무구 id @param {number} i 몇째 무구인지(자리를 정함)
   */
  function placeOneArm(entry, look, figure, id, i) {
    const url = armUrl(id);
    if (!url) return;
    void import("./model-loader.js")
      .then(({ loadModel }) => loadModel(scene, url))
      .then(({ root: node, animations }) => {
        const arm = /** @type {TransformNode} */ (node);
        for (const g of animations) g.dispose();
        if (entry.root.isDisposed()) {
          arm.dispose();
          return;
        }
        const holder = new TransformNode(`arm${look.uid}-${i}`, scene);
        arm.parent = holder;
        const { min, max } = arm.getHierarchyBoundingVectors();
        // 무구의 길이(가장 긴 변)를 키의 0.6배로 맞춥니다(받침 둘레의 둘째부터는 0.45배로 작게).
        const size = Math.max(max.x - min.x, max.y - min.y, max.z - min.z, 0.001);
        const want = (look.tall * (i === 0 ? 0.6 : 0.45)) / size;
        const nodes =
          figure && i === 0 ? [...figure.getChildTransformNodes(false), ...figure.getChildMeshes(false)] : [];
        const hand =
          nodes.find((n) => /right.?hand|hand.?r(\b|_|$)|r.?hand/i.test(n.name)) ??
          nodes.find((n) => /hand/i.test(n.name));
        if (hand) {
          // 손 노드의 월드 크기만큼 나눠, 손 아래에서도 원하는 크기가 되게 합니다.
          hand.computeWorldMatrix(true);
          const s = hand.absoluteScaling;
          holder.scaling.set(want / (s.x || 1), want / (s.y || 1), want / (s.z || 1));
          holder.parent = hand;
        } else {
          // 받침 둘레에 살짝 기울여 세웁니다(첫째는 앞쪽 옆이라 막대·모델에 가리지 않음).
          const [x, z, tilt] = ARM_SPOTS[i % ARM_SPOTS.length];
          holder.scaling.setAll(want);
          holder.position.set(x, 0.035 - min.y * want, z);
          holder.rotation.z = tilt;
          holder.parent = entry.root;
        }
        // 무구는 장식이라 누르기 판정에서 뺍니다(칸은 인물·받침으로 고름).
        for (const mesh of arm.getChildMeshes()) mesh.isPickable = false;
        warming.push(...arm.getChildMeshes());
        dirty = true;
      })
      .catch(() => undefined);
  }

  /** 그 칸의 윗면 높이(칸 모델이 있으면 잰 높이) @param {BoardLook} look @param {number} c @param {number} r */
  const topOf = (look, c, r) =>
    tops.get(`${c},${r}`) ?? TERRAIN[look.tiles[r * look.cols + c]?.terrain]?.height ?? 0.12;

  return {
    engine,
    /** 판의 지금 모습을 반영합니다. @param {BoardLook} look */
    update(look) {
      if (look.id !== boardId) buildTiles(look);
      for (const tile of look.tiles) {
        const mesh = tiles.get(tile.key);
        if (!mesh) continue;
        marks.set(tile.key, tile.mark);
        // 칸 모델로 그린 칸은 색 대신 테두리로 표시합니다.
        if (tileModels.has(tile.key)) {
          const { x, z } = spot(tile.c, tile.r);
          paintRing(tile.key, x, z);
          continue;
        }
        const base = (TERRAIN[tile.terrain] ?? TERRAIN.plain).rgb;
        const mark = MARK[tile.mark];
        mesh.material = materialOf(
          mark ? /** @type {Rgb} */ (base.map((v, i) => v + (mark.rgb[i] - v) * mark.mix)) : base,
        );
      }
      // 쓰러진 유닛은 치웁니다. 모델에 쓰러지는 동작이 있으면 그 동작이 끝난 뒤에 치웁니다.
      const alive = new Set(look.bars.map((bar) => bar.uid));
      for (const [uid, entry] of bars) {
        if (alive.has(uid)) continue;
        bars.delete(uid);
        dying.add(entry);
        playMotion(entry, "death", () => removeBar(entry));
      }
      for (const bar of look.bars) {
        let entry = bars.get(bar.uid);
        const fresh = !entry;
        if (!entry) {
          entry = makeBar(bar);
          bars.set(bar.uid, entry);
        }
        const { x, z } = spot(bar.c, bar.r);
        entry.cell = `${bar.c},${bar.r}`;
        entry.goal.set(x, topOf(look, bar.c, bar.r) + 0.035, z);
        // 새로 놓은 막대는 바로 그 자리에, 있던 막대는 그리는 동안 조금씩 옮깁니다.
        if (fresh) entry.root.position.copyFrom(entry.goal);
        // 칸·체력이 바뀐 만큼 모델의 동작을 고릅니다(피격은 한 번, 이동은 도착할 때까지 걷기).
        const motion = barMotion(entry.state ?? undefined, bar);
        entry.state = { c: bar.c, r: bar.r, hp: bar.hp };
        if (motion === "move") entry.moving = true;
        if (motion) playMotion(entry, motion);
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
          if (Vector3.DistanceSquared(entry.root.position, entry.goal) < 0.0001) {
            // 도착하면 걷기를 멈추고 대기 동작으로 돌아갑니다.
            if (entry.moving) {
              entry.moving = false;
              playMotion(entry, "idle");
            }
            continue;
          }
          Vector3.LerpToRef(entry.root.position, entry.goal, 0.22, entry.root.position);
          dirty = true;
        }
        // 모델의 애니메이션이 도는 동안은 쉬지 않고 그립니다(모델이 없으면 그대로 쉼).
        if (dying.size || scene.animationGroups.some((g) => g.isPlaying)) dirty = true;
        // 모델의 재질은 처음 그릴 때 셰이더를 만들므로, 다 준비될 때까지 그립니다.
        if (warming.length) {
          warming = warming.filter((mesh) => !mesh.isDisposed() && !mesh.isReady(true));
          // 칸 모델이 다 준비된 칸만 육각기둥을 숨깁니다.
          for (const [key, meshes] of hiding) {
            if (!meshes.every((mesh) => mesh.isDisposed() || mesh.isReady(true))) continue;
            const column = tiles.get(key);
            if (column) column.isVisible = false;
            hiding.delete(key);
          }
          // 오래 준비되지 않으면(텍스처를 받지 못함 등) 그만 기다리고 육각기둥을 그대로 둡니다.
          if (performance.now() > warmUntil) {
            warming = [];
            hiding.clear();
          }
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
