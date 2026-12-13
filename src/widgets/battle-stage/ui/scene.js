/**
 * Babylon.js 전장 장면. 이 파일과 Babylon 모듈은 전장에 처음 들어갈 때만 받는 묶음이 됩니다. (stage.js의 import())
 * 전체 묶음(`@babylonjs/core`)이 아니라 쓰는 모듈만 경로로 가져와 크기를 줄입니다.
 *
 * 장면: 하늘 구(셰이더), 안개 낀 땅(셰이더), 영역마다 다른 떠다니는 입자.
 * 연출: 입자 폭발(카드·맞음·방어·회복·무구), 빛줄기(무구 발동), 카메라 흔들림, 하늘 번쩍임.
 *
 * 3D의 기본 낱말: Engine(그리는 엔진) → Scene(장면: 물체·카메라가 놓이는 무대) → Camera(보는 눈),
 * Mesh(물체의 모양), Material(물체의 겉모습), ParticleSystem(작은 점 수백 개를 뿌리는 장치)
 */
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { Scene } from "@babylonjs/core/scene.js";
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";

import { positionOf, shakeOf } from "../model/events.js";
import { planFoes } from "../model/foes.js";
import { armUrl, enemyUrl } from "../model/models.js";
import { startMotion } from "../model/motion.js";
import { LOOKS, MAX_SKY } from "../model/looks.js";
import { QUALITY_LEVELS, nextQuality } from "../model/quality.js";
import { BEAM_FRAGMENT, BEAM_VERTEX, GROUND_FRAGMENT, GROUND_VERTEX, SKY_FRAGMENT, SKY_VERTEX } from "./shaders.js";

/**
 * @typedef {import("../model/looks.js").StageRealm} StageRealm
 * @typedef {import("../model/events.js").StageEvent} StageEvent
 * @typedef {import("../model/quality.js").QualityState} QualityState
 * @typedef {import("../model/foes.js").Foe} Foe
 */

// 카메라의 자리와 바라보는 곳. Vector3(x, y, z)는 3차원 좌표입니다(x 좌우, y 위아래, z 앞뒤).
const EYE = new Vector3(0, 1.9, -10);
const LOOK_AT = new Vector3(0, 1.7, 2);
// 미리 만들어 두고 돌려 쓰는 입자 폭발과 빛줄기의 수(연출 때마다 새로 만들면 끊김이 생김)
const BURSTS = 6;
const BEAMS = 3;

// [빨강, 초록, 파랑] 배열을 Babylon의 색 객체로 바꾸는 도우미(c4는 투명도까지)
/** @param {[number, number, number]} rgb */
const c3 = ([r, g, b]) => new Color3(r, g, b);
/** @param {[number, number, number]} rgb @param {number} [a] */
const c4 = ([r, g, b], a = 1) => new Color4(r, g, b, a);

/** 입자 하나의 모양: 가운데가 밝고 가장자리로 사라지는 둥근 점(32×32). 그림 파일 없이 만듭니다. */
function dotPixels() {
  const size = 32;
  // 점 하나에 4칸(빨강·초록·파랑·투명도)씩, 0~255의 숫자를 담는 배열
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      // 가운데에서의 거리로 밝기를 정합니다(가운데 1, 가장자리 0).
      const v = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 2);
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(v ** 1.5 * 255);
    }
  }
  return { data, size };
}

/**
 * 장면을 만들어, 바깥에서 조종할 수 있는 함수 묶음을 돌려줍니다.
 * @param {HTMLCanvasElement} canvas
 * @param {{ realm: StageRealm, quality: QualityState, onQuality?: (q: QualityState) => void }} options
 */
export function createBattleScene(canvas, { realm, quality, onQuality }) {
  // 엔진을 만듭니다. 둘째 인수 false는 계단 현상 줄이기(antialias)를 끈다는 뜻으로, 흐릿한 배경이라 필요 없습니다.
  const engine = new Engine(
    canvas,
    false,
    {
      stencil: false,
      preserveDrawingBuffer: false,
      premultipliedAlpha: false,
      powerPreference: "default",
      doNotHandleTouchAction: true,
    },
    false,
  );
  const scene = new Scene(engine);

  // 장식 배경이라 누르기·키보드를 받지 않습니다. Babylon이 입력을 붙이며 넣은 tabindex도 지워 Tab 순서에 들지 않게 합니다.
  scene.detachControl();
  canvas.removeAttribute("tabindex");
  scene.skipPointerMovePicking = true;
  scene.autoClear = true;
  // 멀수록 안개색에 묻히게 합니다.
  scene.fogMode = Scene.FOGMODE_EXP2;

  // 카메라: 자리와 바라보는 곳, 시야각(fov), 보이는 거리 범위(minZ~maxZ)
  const camera = new TargetCamera("eye", EYE.clone(), scene);
  camera.setTarget(LOOK_AT);
  camera.fov = 0.9;
  camera.minZ = 0.1;
  camera.maxZ = 1000;

  // 하늘: 카메라를 감싸는 큰 공의 "안쪽 면"에 셰이더로 하늘을 그립니다.
  const sky = CreateSphere("sky", { diameter: 140, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
  sky.isPickable = false;
  sky.infiniteDistance = true;
  // 셰이더 재질. uniforms는 자바스크립트에서 셰이더로 넘겨 줄 값의 이름들입니다.
  const skyMat = new ShaderMaterial(
    "sky",
    scene,
    { vertexSource: SKY_VERTEX, fragmentSource: SKY_FRAGMENT },
    {
      attributes: ["position"],
      uniforms: [
        "worldViewProjection",
        "skyTop",
        "skyHorizon",
        "fogColor",
        "accent",
        "flashColor",
        "time",
        "rays",
        "stars",
        "swirl",
        "flash",
        "maxSky",
      ],
    },
  );
  skyMat.backFaceCulling = false;
  skyMat.disableDepthWrite = true;
  sky.material = skyMat;

  // 땅: 넓은 판 한 장
  const ground = CreateGround("ground", { width: 600, height: 600, subdivisions: 1 }, scene);
  ground.isPickable = false;
  const groundMat = new ShaderMaterial(
    "ground",
    scene,
    { vertexSource: GROUND_VERTEX, fragmentSource: GROUND_FRAGMENT },
    {
      attributes: ["position"],
      uniforms: [
        "world",
        "worldViewProjection",
        "groundColor",
        "fogColor",
        "accent",
        "eye",
        "fogDensity",
        "time",
        "flash",
        "maxSky",
      ],
    },
  );
  ground.material = groundMat;

  // 위에서 만든 점 그림을 텍스처(물체에 입히는 그림)로 올립니다.
  const { data, size } = dotPixels();
  const dot = RawTexture.CreateRGBATexture(data, size, size, scene, false, false);

  // 떠다니는 입자(영역마다 색·방향이 다름). 아래 값들은 뿌리는 범위, 수명, 빠르기입니다.
  const motes = new ParticleSystem("motes", 400, scene);
  motes.particleTexture = dot;
  motes.blendMode = ParticleSystem.BLENDMODE_ADD;
  motes.emitter = new Vector3(0, 0, 4);
  motes.minEmitBox = new Vector3(-14, -0.5, -10);
  motes.maxEmitBox = new Vector3(14, 7, 14);
  motes.minLifeTime = 5;
  motes.maxLifeTime = 10;
  motes.minEmitPower = 0.05;
  motes.maxEmitPower = 0.2;
  motes.updateSpeed = 1 / 60;
  // 켜자마자 이미 떠다니는 것처럼 보이게 미리 돌려 둡니다.
  motes.preWarmCycles = 120;

  // 연출용 입자 폭발. 돌려 쓰면서 자리·색만 바꿉니다.
  const bursts = Array.from({ length: BURSTS }, (_, i) => {
    const ps = new ParticleSystem(`burst-${i}`, 240, scene);
    ps.particleTexture = dot;
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.emitter = new Vector3(0, 0, 0);
    ps.minEmitBox = new Vector3(-0.2, -0.2, -0.2);
    ps.maxEmitBox = new Vector3(0.2, 0.2, 0.2);
    ps.direction1 = new Vector3(-1, -0.4, -1);
    ps.direction2 = new Vector3(1, 1.4, 1);
    ps.minLifeTime = 0.5;
    ps.maxLifeTime = 1.2;
    ps.minSize = 0.14;
    ps.maxSize = 0.45;
    ps.emitRate = 0;
    ps.updateSpeed = 1 / 60;
    ps.colorDead = new Color4(0, 0, 0, 0);
    ps.start();

    // 첫 연출이 셰이더 준비로 늦지 않도록, 땅 밑에서 입자 하나를 미리 띄워 둡니다.
    ps.emitter = new Vector3(0, -50, 0);
    ps.manualEmitCount = 1;
    return ps;
  });
  let nextBurst = 0;

  // 빛줄기(무구 발동)
  const beamMat = new ShaderMaterial(
    "beam",
    scene,
    { vertexSource: BEAM_VERTEX, fragmentSource: BEAM_FRAGMENT },
    {
      attributes: ["position", "uv"],
      uniforms: ["worldViewProjection", "beamColor", "intensity", "time"],
      needAlphaBlending: true,
    },
  );
  const beams = Array.from({ length: BEAMS }, (_, i) => {
    const mesh = CreatePlane(`beam-${i}`, { width: 1.1, height: 12 }, scene);
    mesh.isPickable = false;

    // 늘 카메라를 보는 세로 판(세로축만 돌림)
    mesh.billboardMode = Mesh.BILLBOARDMODE_Y;
    const mat = beamMat.clone(`beam-${i}`);
    mat.alphaMode = Constants.ALPHA_ADD;
    mat.disableDepthWrite = true;
    mat.backFaceCulling = false;
    mesh.material = mat;
    mesh.setEnabled(false);
    return { mesh, mat, life: 0 };
  });
  beamMat.dispose();
  let nextBeam = 0;

  // 괴물 모델(public/enemies): 줄의 순서마다 { 괴물 id, 줄의 괴물 수, 받는 차례 번호, 놓인 노드, 애니메이션, 가로 자리, 흔들림 }.
  // 모델이 없는 괴물은 비워 둡니다.
  /**
   * @typedef {{ id: string, of: number, token: number, node: TransformNode | null,
   *   clips: import("@babylonjs/core/Animations/animationGroup.js").AnimationGroup[], x: number, jolt: number }} FoeEntry
   * @type {(FoeEntry | undefined)[]}
   */
  const foes = [];
  /** 떠오른 무구 모델(무구를 휘두를 때): 다 보여 주면 치웁니다. @type {{ node: TransformNode, t: number, y: number }[]} */
  const relics = [];

  /**
   * 무구를 휘두르면 빛줄기 속에 그 무구 모델(public/arms)을 띄웁니다. 천천히 돌며 떠올랐다가 사라집니다. 모델이 없으면 빛줄기만.
   * @param {StageEvent} event
   */
  function showArm(event) {
    const url = armUrl(event.ref);
    if (!url) return;
    const [x, , z] = positionOf(event);
    void import("./model-loader.js")
      .then(({ loadModel }) => loadModel(scene, url))
      .then(({ root: node, animations }) => {
        for (const g of animations) g.dispose();
        const arm = /** @type {TransformNode} */ (node);
        const holder = new TransformNode("relic", scene);
        arm.parent = holder;
        const { min, max } = arm.getHierarchyBoundingVectors();
        // 가장 긴 변을 1.6으로 맞추고 가운데를 빛줄기에 둡니다.
        const scale = 1.6 / Math.max(max.x - min.x, max.y - min.y, max.z - min.z, 0.001);
        holder.scaling.setAll(scale);
        arm.position.set(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2);
        holder.position.set(x, 1.2, z);
        for (const mesh of holder.getChildMeshes()) mesh.isPickable = false;
        relics.push({ node: holder, t: 0, y: 1.2 });
      })
      .catch(() => undefined);
  }

  /** 쓰러져 가라앉는 중인 괴물: 다 가라앉으면 치웁니다. @type {{ node: TransformNode, clips: FoeEntry["clips"], t: number }[]} */
  const sinking = [];
  let foeToken = 0;

  /**
   * 그 순서의 괴물 모델을 받아 괴물 카드 뒤쪽 멀리, 안개 속에 크게 솟은 실루엣으로 세웁니다.
   * 가로 순서는 연출(positionOf)의 먼 쪽 줄과 같아, 맞을 때 터지는 불꽃이 그 괴물 앞에 보입니다.
   * @param {Foe} foe @param {number} slot @param {number} of @param {string} url
   */
  function placeFoe(foe, slot, of, url) {
    const token = ++foeToken;
    foes[slot] = { id: foe.id, of, token, node: null, clips: [], x: 0, jolt: 0 };
    void import("./model-loader.js")
      .then(({ loadModel }) => loadModel(scene, url))
      .then(({ root: node, animations }) => {
        const model = /** @type {TransformNode} */ (node);
        // 그사이 다른 전투로 바뀌었거나 쓰러졌으면 버립니다.
        if (foes[slot]?.token !== token) {
          for (const g of animations) g.dispose();
          model.dispose();
          return;
        }
        const holder = new TransformNode(`foe-${slot}`, scene);
        // glTF의 앞쪽(+Z)은 화면 안쪽이므로 반 바퀴 돌려 카메라(사서) 쪽을 보게 합니다.
        holder.rotation.y = Math.PI;
        model.parent = holder;
        const { min, max } = model.getHierarchyBoundingVectors();
        // 키: 보통 4.6, 우두머리 6. 가까이 세우면 화면 아래의 사서 정보와 겹치므로 멀리 크게 둡니다.
        // 옆으로 넓은 모델은 폭 4(우두머리 5)를 넘지 않게 폭 기준으로 줄입니다(화면을 덮지 않게).
        const wide = Math.max(max.x - min.x, max.z - min.z, 0.001);
        const scale = Math.min((foe.boss ? 6 : 4.6) / Math.max(0.001, max.y - min.y), (foe.boss ? 5 : 4) / wide);
        holder.scaling.setAll(scale);
        const [x] = positionOf({ lane: "far", slot, of });
        // z 10: 연출(z 4)보다 멀어 원근만큼 가로를 벌려(×1.4) 같은 줄에 보이게 합니다. 발은 땅(y = 0)에 닿게.
        holder.position.set(x * 1.4, -min.y * scale, 10);
        for (const mesh of holder.getChildMeshes()) mesh.isPickable = false;
        foes[slot].node = holder;
        foes[slot].x = x * 1.4;
        foes[slot].clips = animations;
        // 모델에 든 대기 동작을 반복합니다(없으면 정지한 채 섬).
        startMotion(animations, "idle");
      })
      .catch(() => undefined);
  }

  // 장면이 기억하는 값: 흐른 시간, 번쩍임 세기, 흔들림 세기, 번쩍임 색, 지금 영역의 분위기, 품질
  let time = 0;
  let flash = 0;
  let shake = 0;
  let flashColor = new Color3(0, 0, 0);
  let look = LOOKS[realm];
  let q = quality;

  // 영역의 분위기(색·안개·입자)를 장면에 적용합니다.
  function applyLook() {
    scene.clearColor = c4(look.skyHorizon);
    scene.fogColor = c3(look.fog);
    scene.fogDensity = look.fogDensity;
    skyMat.setColor3("skyTop", c3(look.skyTop));
    skyMat.setColor3("skyHorizon", c3(look.skyHorizon));
    skyMat.setColor3("fogColor", c3(look.fog));
    skyMat.setColor3("accent", c3(look.accent));
    skyMat.setFloat("rays", look.rays);
    skyMat.setFloat("stars", look.stars);
    skyMat.setFloat("swirl", look.swirl);
    skyMat.setFloat("maxSky", MAX_SKY);
    groundMat.setColor3("groundColor", c3(look.ground));
    groundMat.setColor3("fogColor", c3(look.fog));
    groundMat.setColor3("accent", c3(look.accent));
    groundMat.setVector3("eye", EYE);
    groundMat.setFloat("fogDensity", look.fogDensity);
    groundMat.setFloat("maxSky", MAX_SKY);
    const m = look.motes;
    motes.color1 = c4(m.color, 0.55);
    motes.color2 = c4(m.colorAlt, 0.4);
    motes.colorDead = new Color4(0, 0, 0, 0);
    motes.minSize = m.size[0];
    motes.maxSize = m.size[1];
    motes.direction1 = new Vector3(-0.3, m.rise, -0.3);
    motes.direction2 = new Vector3(0.3, m.rise * 1.6 + 0.02, 0.3);
    motes.gravity = new Vector3(0, m.rise * 0.05, 0);
    applyQuality();
  }

  // 품질 단계를 적용합니다: 그리는 해상도를 낮추고 입자 수를 줄입니다.
  function applyQuality() {
    const level = QUALITY_LEVELS[q.level];
    engine.setHardwareScalingLevel(level.scaling);
    motes.emitRate = Math.round((look.motes.count / 7.5) * level.particles);
  }

  // 입자 폭발 하나를 띄웁니다. 미리 만든 것을 차례로 돌려 씁니다(% 로 끝에서 처음으로 돌아감).
  /** @param {StageEvent} event @param {[number, number, number]} color @param {number} count @param {number} power */
  function burst(event, color, count, power) {
    const ps = bursts[nextBurst];
    nextBurst = (nextBurst + 1) % bursts.length;
    const [x, y, z] = positionOf(event);
    ps.emitter = new Vector3(x, y, z);

    // 가까운 줄은 글자(손패·버튼) 뒤에 터지므로 흐리게 합니다.
    const alpha = event.lane === "near" ? 0.5 : 1;
    ps.color1 = c4(color, alpha);
    ps.color2 = c4(look.accent, alpha);
    ps.minEmitPower = power * 0.5;
    ps.maxEmitPower = power;
    ps.manualEmitCount = Math.max(8, Math.round(count * QUALITY_LEVELS[q.level].particles));
  }

  // 빛줄기 하나를 내립니다.
  /** @param {StageEvent} event @param {[number, number, number]} color */
  function beam(event, color) {
    const slot = beams[nextBeam];
    nextBeam = (nextBeam + 1) % beams.length;
    const [x, , z] = positionOf(event);
    slot.mesh.position.set(x, 6, z);
    slot.mat.setColor3("beamColor", c3(color));
    slot.life = 1;
    slot.mesh.setEnabled(true);
  }

  // 게임 이벤트 하나를 연출로 바꿉니다: 종류마다 색·입자 수·세기가 다릅니다.
  /** @param {StageEvent} event */
  function playOne(event) {
    shake = Math.max(shake, shakeOf(event));
    switch (event.kind) {
      case "card":
        burst(event, look.accent, 70, 3.5);
        break;
      case "hit":
        burst(event, [1, 0.42, 0.2], 60 + event.amount * 6, 5 + Math.min(4, event.amount * 0.2));
        // 맞은 괴물 모델은 옆으로 흔들리고, 피격 동작이 있으면 재생합니다.
        if (event.lane === "far") {
          const foe = foes[event.slot];
          if (foe?.node) {
            foe.jolt = 1;
            startMotion(foe.clips, "hit");
          }
        }
        if (event.lane === "near") {
          flash = Math.max(flash, 0.06);
          flashColor = new Color3(0.6, 0.08, 0.04);
        }
        break;
      case "ward":
        burst(event, [0.45, 0.7, 1], 50, 2.4);
        break;
      case "heal":
        burst(event, [0.5, 1, 0.6], 50, 2);
        break;
      case "armament":
        beam(event, look.accent);
        showArm(event);
        burst(event, [1, 0.9, 0.6], 90, 5);
        flash = Math.max(flash, 0.05);
        flashColor = c3(look.accent);
        break;
      default:
        break;
    }
  }

  // 매 프레임 그리기 직전에 불리는 함수. dt는 앞 프레임에서 흐른 시간(초)입니다.
  let fpsTimer = 0;
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.1, engine.getDeltaTime() / 1000);
    time += dt;
    // 번쩍임과 흔들림은 시간이 지나며 잦아듭니다.
    flash = Math.max(0, flash - dt * 0.18);
    shake = Math.max(0, shake - dt * 0.9);
    // 흔들림만큼 카메라를 무작위로 살짝 옮깁니다(게임 결과와 무관한 연출이라 Math.random을 씀).
    camera.position.set(
      EYE.x + (Math.random() - 0.5) * shake,
      EYE.y + (Math.random() - 0.5) * shake,
      EYE.z + (Math.random() - 0.5) * shake * 0.5,
    );
    skyMat.setFloat("time", time);
    skyMat.setFloat("flash", flash);
    skyMat.setColor3("flashColor", flashColor);
    groundMat.setFloat("time", time);
    groundMat.setFloat("flash", flash);
    // 빛줄기는 나타났다 사라지는 곡선(sin)으로 밝기를 바꾸고, 수명이 다하면 끕니다.
    for (const slot of beams) {
      if (slot.life <= 0) continue;
      slot.life = Math.max(0, slot.life - dt * 1.4);
      slot.mat.setFloat("intensity", Math.sin(slot.life * Math.PI) * 0.9);
      slot.mat.setFloat("time", time);
      slot.mesh.scaling.set(1 + (1 - slot.life) * 0.8, 1, 1);
      if (slot.life === 0) slot.mesh.setEnabled(false);
    }

    // 맞은 괴물은 잦아드는 흔들림으로 옆으로 떨고, 쓰러진 괴물은 잠깐 뒤 땅으로 가라앉아 사라집니다.
    for (const foe of foes) {
      if (!foe?.node || foe.jolt <= 0) continue;
      foe.jolt = Math.max(0, foe.jolt - dt * 2.5);
      foe.node.position.x = foe.x + Math.sin(time * 55) * 0.3 * foe.jolt;
    }
    // 떠오른 무구: 1.6초 동안 돌며 떠오르고, 끝 무렵 작아지며 사라집니다.
    for (let i = relics.length - 1; i >= 0; i -= 1) {
      const relic = relics[i];
      relic.t += dt;
      relic.node.rotation.y += dt * 2.4;
      relic.node.position.y = relic.y + relic.t * 0.9;
      if (relic.t > 1.2) relic.node.scaling.scaleInPlace(Math.max(0, 1 - dt * 4));
      if (relic.t < 1.6) continue;
      relic.node.dispose();
      relics.splice(i, 1);
    }
    for (let i = sinking.length - 1; i >= 0; i -= 1) {
      const sink = sinking[i];
      sink.t += dt;
      if (sink.t > 0.7) sink.node.position.y -= dt * 2.2;
      if (sink.t < 3) continue;
      for (const g of sink.clips) g.dispose();
      sink.node.dispose();
      sinking.splice(i, 1);
    }

    // 1초마다 초당 프레임을 재고, 느리면 품질을 낮춥니다.
    fpsTimer += dt;
    if (fpsTimer >= 1) {
      fpsTimer = 0;
      const next = nextQuality(q, engine.getFps());
      if (next.level !== q.level) {
        q = next;
        applyQuality();
        onQuality?.(q);
      } else q = next;
    }
  });

  applyLook();
  motes.start();

  // 그리기 루프가 도는 중인지
  let running = false;
  const loop = () => scene.render();

  return {
    engine,
    // 영역을 바꿉니다(같은 영역이면 아무것도 하지 않음).
    /** @param {StageRealm} next */
    setRealm(next) {
      if (LOOKS[next] === look) return;
      look = LOOKS[next];
      applyLook();
    },
    // 전투의 괴물들을 세웁니다. 모델이 없는 괴물은 건너뛰고, 쓰러진 괴물은 치웁니다. 같은 괴물은 다시 받지 않습니다.
    /** @param {Foe[]} list */
    setFoes(list) {
      const { remove, place } = planFoes(foes, list, (id) => enemyUrl(id) !== null);
      for (const slot of remove) {
        const foe = foes[slot];
        foes[slot] = undefined;
        if (!foe?.node) continue;
        // 쓰러진 괴물은 쓰러짐 동작(있으면) 뒤에 땅으로 가라앉아 사라집니다. 다른 전투로 바뀐 것이면 바로 치웁니다.
        if (list[slot]?.down && list[slot].id === foe.id) {
          const sink = { node: foe.node, clips: foe.clips, t: 0 };
          sinking.push(sink);
          startMotion(foe.clips, "death", () => undefined);
        } else {
          for (const g of foe.clips) g.dispose();
          foe.node.dispose();
        }
      }
      foes.length = list.length;
      for (const slot of place)
        placeFoe(list[slot], slot, list.length, /** @type {string} */ (enemyUrl(list[slot].id)));
    },
    // 이벤트를 차례로 조금씩(90ms 간격) 띄워 겹치지 않게 보여 줍니다.
    /** @param {StageEvent[]} events */
    play(events) {
      events.forEach((event, i) => (i === 0 ? playOne(event) : setTimeout(() => playOne(event), i * 90)));
    },
    // 그리기를 시작·멈춤·크기 맞춤·정리하는 함수들
    resume() {
      if (running) return;
      running = true;
      engine.runRenderLoop(loop);
    },
    pause() {
      running = false;
      engine.stopRenderLoop(loop);
    },
    resize: () => engine.resize(),
    get quality() {
      return q;
    },
    dispose() {
      running = false;
      engine.stopRenderLoop();
      scene.dispose();
      engine.dispose();
    },
  };
}
