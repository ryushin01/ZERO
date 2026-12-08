// ZERO 피규어 시안(버릴 코드). 부품을 조립해 미니어처를 만들고, 무구·동반자를 손·받침에 끼웁니다.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/RoomEnvironment.js";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#141116");
scene.fog = new THREE.Fog("#141116", 16, 34);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 1.2;
controls.maxDistance = 24;

scene.add(new THREE.HemisphereLight("#ffe9cf", "#2a2030", 0.7));
const key = new THREE.DirectionalLight("#fff1dc", 2.6);
key.position.set(4, 8, 6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key);
const rim = new THREE.DirectionalLight("#8fb0ff", 1.8);
rim.position.set(-5, 4, -6);
scene.add(rim);
const fill = new THREE.DirectionalLight("#ffd2a8", 0.5);
fill.position.set(-4, 2, 5);
scene.add(fill);

/* ---------- 결 텍스처 ---------- */
function noiseTexture(size, scale, repeat) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = i % size;
    const y = (i / size) | 0;
    const v = 128 + (Math.random() - 0.5) * 120 * scale + Math.sin(x * 0.3) * 6 + Math.sin(y * 0.21 + x * 0.05) * 6;
    img.data.set([v, v, v, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}
const grain = noiseTexture(256, 1, 3);
const stoneGrain = noiseTexture(256, 1.6, 2);

/* ---------- 재질 ---------- */
let painted = true;
const resin = new THREE.MeshStandardMaterial({ color: "#8d8881", roughness: 0.8, bumpMap: grain, bumpScale: 0.4 });
const M = (color, o = {}) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness: o.rough ?? 0.66,
    metalness: o.metal ?? 0,
    bumpMap: o.bump === false ? null : grain,
    bumpScale: o.bumpScale ?? 0.35,
    ...o.extra,
  });
const metal = (color, rough = 0.34) => M(color, { metal: 0.9, rough, bumpScale: 0.15 });
const glow = (color, i = 1.6) => M(color, { bump: false, extra: { emissive: color, emissiveIntensity: i } });
const DOUBLE = { side: THREE.DoubleSide };

function mesh(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.paint = mat;
  return m;
}
const V2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
/** 회전체의 둘레에 주름을 넣습니다. 아래로 갈수록 깊게. */
function folds(geo, amp, freq, top, bottom = 0) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(z, x);
    const w = THREE.MathUtils.clamp((top - y) / (top - bottom), 0, 1);
    const k = 1 + amp * w * (Math.sin(a * freq) * 0.7 + Math.sin(a * freq * 2.3 + 1.3) * 0.3);
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}
const lathe = (pts, mat, seg = 64, f) => {
  const geo = new THREE.LatheGeometry(V2(pts), seg);
  if (f) folds(geo, ...f);
  return mesh(geo, mat);
};
const ring = (y, r, tube, mat, sx = 1) =>
  mesh(new THREE.TorusGeometry(r, tube, 10, 64), mat, [0, y, 0], [Math.PI / 2, 0, 0], [sx, 1, 1]);

/* ---------- 받침 ---------- */
function nameplate(text, color) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2b2218";
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.fillStyle = color;
  ctx.font = "600 52px 'Apple SD Gothic Neo', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.4 });
}
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function plinth(radius, ringColor, name, terrain) {
  const g = new THREE.Group();
  const stone = M("#34302f", { rough: 0.95, extra: { bumpMap: stoneGrain }, bumpScale: 1.2 });
  g.add(
    lathe(
      [
        [0, 0],
        [radius * 1.05, 0],
        [radius * 1.06, 0.02],
        [radius * 1.02, 0.11],
        [radius * 0.99, 0.13],
        [0, 0.13],
      ],
      stone,
      64,
    ),
  );
  g.add(ring(0.065, radius * 1.055, 0.022, metal(ringColor)));
  const rnd = mulberry(name.length * 97 + Math.round(radius * 13));
  if (terrain === "sand")
    g.add(
      mesh(
        new THREE.CylinderGeometry(radius * 0.96, radius * 0.98, 0.02, 48),
        M("#b39a6a", { rough: 1 }),
        [0, 0.135, 0],
      ),
    );
  for (let i = 0; i < (terrain === "grass" ? 10 : 6); i++) {
    const a = rnd() * Math.PI * 2;
    const d = radius * (0.55 + rnd() * 0.35);
    const s = 0.03 + rnd() * 0.05;
    g.add(
      mesh(
        new THREE.DodecahedronGeometry(s, 0),
        M(terrain === "sand" ? "#9c8256" : "#4b4643", { rough: 1 }),
        [Math.cos(a) * d, 0.13 + s * 0.3, Math.sin(a) * d],
        [rnd() * 3, rnd() * 3, 0],
      ),
    );
  }
  if (terrain === "grass")
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2;
      const d = radius * (0.5 + rnd() * 0.45);
      g.add(
        mesh(
          new THREE.ConeGeometry(0.012, 0.07 + rnd() * 0.05, 4),
          M("#5d6b34"),
          [Math.cos(a) * d, 0.16, Math.sin(a) * d],
          [rnd() * 0.5 - 0.25, 0, rnd() * 0.5 - 0.25],
        ),
      );
    }
  if (terrain === "ruin") {
    g.add(
      mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 16), M("#cfc6b4", { rough: 0.9 }), [
        radius * 0.7,
        0.21,
        -radius * 0.35,
      ]),
    );
    g.add(
      mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.24, 16),
        M("#cfc6b4", { rough: 0.9 }),
        [-radius * 0.68, 0.16, -radius * 0.2],
        [0, 0, Math.PI / 2 - 0.2],
      ),
    );
  }
  const plateMat = nameplate(name, "#e2c06a");
  const plate = mesh(
    new THREE.BoxGeometry(radius * 0.9, 0.075, 0.012),
    plateMat,
    [0, 0.065, radius * 1.03],
    [-0.08, 0, 0],
  );
  g.add(plate);
  return g;
}

/* ---------- 무구 (손 기준: +Y가 날 방향, 앞은 -Z) ---------- */
const leather = () => M("#4a2e1f", { rough: 0.8 });
function wrapped(g, y0, y1, r, mat) {
  for (let y = y0; y < y1; y += 0.022)
    g.add(mesh(new THREE.TorusGeometry(r, r * 0.35, 6, 14), mat, [0, y, 0], [Math.PI / 2 + 0.25, 0, 0]));
}
function bladeGeo(points, depth, y) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const p of points.slice(1)) shape.lineTo(...p);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, y, -depth / 2);
  return geo;
}
const WEAPONS = {
  sword() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 12), leather()));
    wrapped(g, -0.08, 0.08, 0.024, M("#2b1b10"));
    g.add(mesh(new THREE.SphereGeometry(0.042, 16, 12), metal("#d4af37"), [0, -0.11, 0], [0, 0, 0], [1, 0.8, 1]));
    g.add(mesh(new THREE.SphereGeometry(0.016, 8, 8), glow("#4aa3ff", 1), [0, -0.11, 0.035]));
    g.add(mesh(new THREE.BoxGeometry(0.26, 0.03, 0.045), metal("#d4af37"), [0, 0.1, 0]));
    for (const x of [-0.13, 0.13]) g.add(mesh(new THREE.SphereGeometry(0.025, 10, 8), metal("#d4af37"), [x, 0.11, 0]));
    g.add(
      mesh(
        bladeGeo(
          [
            [-0.034, 0],
            [-0.03, 0.66],
            [0, 0.78],
            [0.03, 0.66],
            [0.034, 0],
          ],
          0.006,
          0.115,
        ),
        metal("#e1e6ec", 0.18),
      ),
    );
    g.add(mesh(new THREE.BoxGeometry(0.012, 0.5, 0.017), metal("#9aa3ad", 0.3), [0, 0.42, 0]));
    return g;
  },
  spear() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.024, 1.75, 10), M("#5b3a22", { rough: 0.7 }), [0, 0.25, 0]));
    wrapped(g, -0.08, 0.1, 0.024, M("#2b1b10"));
    for (let i = 0; i < 5; i++)
      g.add(
        mesh(
          new THREE.TorusGeometry(0.026, 0.006, 6, 16),
          glow("#7fd3ff", 1.2),
          [0, 0.7 + i * 0.07, 0],
          [Math.PI / 2, 0, 0],
        ),
      );
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.1, 12), metal("#d4af37"), [0, 1.1, 0]));
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.08, 0.1, 0, 0.34);
    shape.quadraticCurveTo(-0.08, 0.1, 0, 0);
    const tip = new THREE.ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    tip.translate(0, 1.14, -0.004);
    g.add(mesh(tip, metal("#d3dbe3", 0.18)));
    g.add(mesh(new THREE.ConeGeometry(0.02, 0.08, 6), metal("#d4af37"), [0, -0.64, 0], [Math.PI, 0, 0]));
    return g;
  },
  hammer() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.3, 12), leather(), [0, 0.06, 0]));
    wrapped(g, -0.07, 0.16, 0.027, M("#2b1b10"));
    g.add(mesh(new THREE.TorusGeometry(0.035, 0.009, 8, 16), metal("#8a8f96"), [0, -0.13, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.03, 12, 10), metal("#8a8f96"), [0, -0.1, 0]));
    const w = 0.16,
      hh = 0.085,
      c = 0.03;
    const headShape = new THREE.Shape();
    headShape.moveTo(-w + c, -hh);
    headShape.lineTo(w - c, -hh);
    headShape.lineTo(w, -hh + c);
    headShape.lineTo(w, hh - c);
    headShape.lineTo(w - c, hh);
    headShape.lineTo(-w + c, hh);
    headShape.lineTo(-w, hh - c);
    headShape.lineTo(-w, -hh + c);
    headShape.closePath();
    const head = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    head.translate(0, 0, -0.07);
    g.add(mesh(head, metal("#9aa0a8", 0.4), [0, 0.3, 0]));
    for (const x of [-0.11, 0.11]) g.add(mesh(new THREE.BoxGeometry(0.018, 0.2, 0.185), metal("#d4af37"), [x, 0.3, 0]));
    const knot = new THREE.TorusKnotGeometry(0.035, 0.007, 64, 6, 2, 3);
    g.add(mesh(knot, glow("#7fc8ff", 1.1), [0, 0.3, -0.087]));
    g.add(mesh(knot, glow("#7fc8ff", 1.1), [0, 0.3, 0.087]));
    return g;
  },
  bolt() {
    const g = new THREE.Group();
    const mk = (seed) => {
      const pts = [];
      const r = mulberry(seed);
      for (let i = 0; i <= 12; i++)
        pts.push(new THREE.Vector3((i % 2 ? 0.06 : -0.06) + (r() - 0.5) * 0.03, -0.42 + i * 0.085, (r() - 0.5) * 0.04));
      return new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0);
    };
    g.add(mesh(new THREE.TubeGeometry(mk(3), 120, 0.026, 8), glow("#ffd34d", 2)));
    g.add(mesh(new THREE.TubeGeometry(mk(9), 120, 0.012, 6), glow("#fff6c9", 2.4), [0.02, 0, 0.02]));
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.2, 6), glow("#fff2b0", 2), [0, 0.7, 0]));
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.2, 6), glow("#fff2b0", 2), [0, -0.52, 0], [Math.PI, 0, 0]));
    for (const y of [-0.08, 0.08])
      g.add(mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 18), metal("#d4af37"), [0, y, 0], [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 14), metal("#c79a2e")));
    const light = new THREE.PointLight("#ffd34d", 1.6, 2.4);
    light.position.y = 0.2;
    g.add(light);
    return g;
  },
  hwando() {
    // 조선 환도: 검은 손잡이, 둥근 코등이, 붉은 술, 긴 외날
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 12), M("#141216")));
    for (let i = 0; i < 9; i++)
      g.add(
        mesh(
          new THREE.TorusGeometry(0.023, 0.004, 4, 12),
          metal("#d4af37"),
          [0, -0.12 + i * 0.03, 0],
          [Math.PI / 2, 0, i * 0.5],
        ),
      );
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 24), metal("#d4af37"), [0, 0.14, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.025, 10, 8), metal("#d4af37"), [0, -0.15, 0]));
    for (let i = 0; i < 6; i++)
      g.add(
        mesh(new THREE.CapsuleGeometry(0.006, 0.18, 3, 4), M("#a8202a"), [
          Math.sin(i) * 0.012,
          -0.27,
          Math.cos(i) * 0.012,
        ]),
      );
    g.add(
      mesh(
        bladeGeo(
          [
            [-0.03, 0],
            [-0.028, 1.1],
            [0.005, 1.2],
            [0.03, 1.08],
            [0.03, 0],
          ],
          0.005,
          0.15,
        ),
        metal("#e6eaee", 0.15),
      ),
    );
    return g;
  },
  dokkaebi() {
    // 금빛 귀면(도깨비) 큰 방패: 각진 판에 튀어나온 눈, 뿔, 송곳니
    const g = new THREE.Group();
    const face = new THREE.Group();
    face.position.set(0.0, 0.05, 0.12);
    face.rotation.y = Math.PI;
    g.add(face);
    const gold = metal("#c9962e", 0.35);
    const hi = metal("#e8c25a", 0.25);
    const slab = new THREE.BoxGeometry(0.62, 0.78, 0.08, 6, 6, 1);
    const sp = slab.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i),
        y = sp.getY(i);
      if (sp.getZ(i) < 0) sp.setZ(i, sp.getZ(i) - 0.06 * (1 - (x / 0.31) ** 2) * (1 - (y / 0.39) ** 2));
      sp.setX(i, x * (1 + 0.12 * Math.sin(y * 9)));
    }
    slab.computeVertexNormals();
    face.add(mesh(slab, gold));
    for (const x of [-1, 1]) {
      face.add(mesh(new THREE.SphereGeometry(0.06, 16, 12), hi, [x * 0.12, 0.08, -0.12]));
      face.add(
        mesh(new THREE.SphereGeometry(0.03, 12, 10), M("#3a2010", { metal: 0.6, rough: 0.3 }), [x * 0.12, 0.08, -0.17]),
      );
      face.add(
        mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 20, Math.PI), hi, [x * 0.12, 0.12, -0.12], [0, 0, x * 0.15]),
      );
      face.add(
        mesh(
          new THREE.TorusGeometry(0.06, 0.02, 8, 16, Math.PI * 1.3),
          hi,
          [x * 0.24, 0.3, -0.08],
          [0, 0, x > 0 ? -0.3 : Math.PI * 0.95],
        ),
      );
      face.add(
        mesh(
          new THREE.ConeGeometry(0.018, 0.08, 8),
          M("#f2ead6", { rough: 0.4 }),
          [x * 0.07, -0.17, -0.12],
          [Math.PI, 0, 0],
        ),
      );
      face.add(mesh(new THREE.SphereGeometry(0.045, 12, 10), hi, [x * 0.24, -0.25, -0.08], [0, 0, 0], [1, 1, 0.6]));
    }
    face.add(mesh(new THREE.SphereGeometry(0.05, 14, 10), hi, [0, -0.04, -0.14], [0, 0, 0], [1.2, 0.9, 0.9]));
    face.add(mesh(new THREE.BoxGeometry(0.26, 0.05, 0.04), M("#2a1a10"), [0, -0.14, -0.1]));
    for (let i = 0; i < 5; i++)
      face.add(mesh(new THREE.BoxGeometry(0.03, 0.035, 0.02), M("#f2ead6"), [-0.08 + i * 0.04, -0.12, -0.125]));
    face.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), hi, [0, 0.3, -0.1]));
    return g;
  },
  shield() {
    const g = new THREE.Group();
    const face = new THREE.Group();
    face.position.set(0, 0.1, -0.08);
    g.add(face);
    face.add(
      mesh(
        new THREE.SphereGeometry(0.6, 48, 12, 0, Math.PI * 2, 0, 0.6),
        metal("#b07a35", 0.42),
        [0, 0, 0.53],
        [-Math.PI / 2, 0, 0],
      ),
    );
    face.add(mesh(new THREE.TorusGeometry(0.34, 0.03, 12, 64), metal("#e2c06a", 0.3), [0, 0, -0.02]));
    face.add(mesh(new THREE.TorusGeometry(0.25, 0.012, 8, 64), metal("#e2c06a", 0.3), [0, 0, -0.045]));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      face.add(
        mesh(
          new THREE.SphereGeometry(0.022, 8, 6),
          metal("#8e5f28"),
          [Math.cos(a) * 0.29, Math.sin(a) * 0.29, -0.035],
          [0, 0, 0],
          [1, 1, 0.4],
        ),
      );
    }
    face.add(
      mesh(new THREE.SphereGeometry(0.085, 24, 16), metal("#e2c06a", 0.28), [0, 0, -0.07], [0, 0, 0], [1, 1.1, 0.55]),
    );
    for (const x of [-0.03, 0.03])
      face.add(mesh(new THREE.SphereGeometry(0.012, 8, 8), glow("#7ee07e", 1.2), [x, 0.015, -0.115]));
    face.add(mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), M("#5a3a1a"), [0, -0.035, -0.112]));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 0.08, Math.sin(a) * 0.09, -0.07),
        new THREE.Vector3(Math.cos(a + 0.25) * 0.14, Math.sin(a + 0.25) * 0.15, -0.06),
        new THREE.Vector3(Math.cos(a - 0.1) * 0.19, Math.sin(a - 0.1) * 0.2, -0.05),
      ]);
      face.add(mesh(new THREE.TubeGeometry(curve, 12, 0.009, 6), M("#4b7a3f", { rough: 0.5 })));
    }
    return g;
  },
  bow() {
    const g = new THREE.Group();
    const half = (sign) => {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        pts.push(new THREE.Vector3(0, sign * t * 0.52, -0.12 * Math.sin(t * Math.PI * 0.9) + 0.05 * t * t));
      }
      return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 8), M("#7a4a22", { rough: 0.5 }));
    };
    g.add(half(1), half(-1));
    for (const s of [1, -1]) g.add(mesh(new THREE.SphereGeometry(0.02, 8, 8), metal("#d4af37"), [0, s * 0.52, 0.05]));
    g.add(mesh(new THREE.CylinderGeometry(0.003, 0.003, 1.04, 4), M("#efe6cc", { bump: false }), [0, 0, 0.05]));
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 12), leather()));
    wrapped(g, -0.06, 0.07, 0.032, metal("#d4af37"));
    return g;
  },
  staff() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.019, 0.019, 1.55, 10), metal("#2f5d8a", 0.4), [0, 0.2, 0]));
    for (let y = -0.4; y < 0.9; y += 0.16)
      g.add(mesh(new THREE.TorusGeometry(0.023, 0.007, 6, 14), metal("#d4af37"), [0, y, 0], [Math.PI / 2, 0, 0]));
    const top = new THREE.Group();
    top.position.set(0, 0.98, 0);
    top.rotation.x = 0.9;
    top.add(mesh(new THREE.CapsuleGeometry(0.03, 0.12, 6, 12), metal("#d4af37"), [0, 0.06, 0]));
    top.add(mesh(new THREE.ConeGeometry(0.022, 0.08, 8), metal("#d4af37"), [0, 0.18, 0]));
    top.add(mesh(new THREE.ConeGeometry(0.012, 0.06, 4), metal("#d4af37"), [0.015, 0.06, 0.03], [-0.9, 0, 0]));
    top.add(mesh(new THREE.ConeGeometry(0.012, 0.06, 4), metal("#d4af37"), [-0.015, 0.06, 0.03], [-0.9, 0, 0]));
    g.add(top);
    for (const x of [-0.035, 0.035])
      g.add(mesh(new THREE.CapsuleGeometry(0.012, 0.08, 4, 8), metal("#d4af37"), [x, -0.62, 0], [0, 0, x * 6]));
    return g;
  },
};

/* ---------- 동반자 ---------- */
function raven() {
  const g = new THREE.Group();
  const black = M("#17171d", { rough: 0.35 });
  const sheen = M("#20243a", { rough: 0.3, metal: 0.2 });
  g.add(mesh(new THREE.SphereGeometry(0.07, 18, 12), black, [0, 0, 0], [0, 0, 0], [0.8, 0.8, 1.35]));
  g.add(mesh(new THREE.SphereGeometry(0.045, 16, 12), black, [0, 0.06, 0.07]));
  g.add(
    mesh(
      new THREE.ConeGeometry(0.016, 0.075, 8),
      M("#2b2b30", { rough: 0.3 }),
      [0, 0.055, 0.135],
      [Math.PI / 2 + 0.15, 0, 0],
    ),
  );
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(s * 0.05, 0.02, 0);
    wing.rotation.set(-0.15, 0, s * 0.2);
    for (let i = 0; i < 5; i++)
      wing.add(
        mesh(
          new THREE.BoxGeometry(0.012, 0.035, 0.12 - i * 0.012),
          sheen,
          [s * 0.004 * i, -0.008 * i, -0.03 - i * 0.012],
          [0.08 * i, 0, 0],
        ),
      );
    g.add(wing);
  }
  for (let i = 0; i < 4; i++)
    g.add(
      mesh(
        new THREE.BoxGeometry(0.02, 0.006, 0.1),
        black,
        [(i - 1.5) * 0.012, -0.01, -0.13],
        [-0.4, (i - 1.5) * 0.12, 0],
      ),
    );
  for (const x of [-0.025, 0.025]) g.add(mesh(new THREE.SphereGeometry(0.009, 6, 6), glow("#f2c14e"), [x, 0.07, 0.1]));
  for (const x of [-0.02, 0.02])
    g.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 4), M("#2b2b30"), [x, -0.065, 0.01]));
  return g;
}
function hound() {
  const g = new THREE.Group();
  const fur = M("#2a1f1c", { rough: 0.85, bumpScale: 0.8 });
  g.add(mesh(new THREE.CapsuleGeometry(0.11, 0.26, 6, 14), fur, [0, 0.26, 0], [Math.PI / 2, 0, 0], [1, 1.05, 1]));
  for (let i = 0; i < 7; i++)
    g.add(mesh(new THREE.ConeGeometry(0.015, 0.06, 4), M("#5a3a2a"), [0, 0.37, 0.16 - i * 0.05], [-0.3, 0, 0]));
  for (const [x, z] of [
    [-0.07, 0.12],
    [0.07, 0.12],
    [-0.07, -0.12],
    [0.07, -0.12],
  ]) {
    g.add(mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.2, 10), fur, [x, 0.1, z]));
    g.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), fur, [x, 0.01, z + 0.015], [0, 0, 0], [1, 0.6, 1.3]));
  }
  const tail = new THREE.CatmullRomCurve3(
    [
      [0, 0.3, -0.24],
      [0, 0.42, -0.34],
      [0.06, 0.5, -0.3],
      [0.08, 0.55, -0.22],
    ].map((p) => new THREE.Vector3(...p)),
  );
  g.add(mesh(new THREE.TubeGeometry(tail, 20, 0.018, 8), M("#3f6b45")));
  [-0.11, 0, 0.11].forEach((x, i) => {
    const head = new THREE.Group();
    head.position.set(x, 0.42 + (i === 1 ? 0.05 : 0), 0.2);
    head.rotation.y = -x * 2.5;
    head.add(mesh(new THREE.SphereGeometry(0.065, 16, 12), fur));
    head.add(mesh(new THREE.BoxGeometry(0.06, 0.035, 0.1), fur, [0, -0.005, 0.07]));
    head.add(mesh(new THREE.BoxGeometry(0.055, 0.02, 0.09), M("#3a1512"), [0, -0.03, 0.065], [0.25, 0, 0]));
    for (const tx of [-0.02, 0.02])
      head.add(mesh(new THREE.ConeGeometry(0.006, 0.02, 4), M("#efe6cc"), [tx, -0.02, 0.11], [Math.PI, 0, 0]));
    head.add(mesh(new THREE.SphereGeometry(0.012, 8, 8), M("#111"), [0, 0.01, 0.12]));
    for (const ex of [-0.035, 0.035])
      head.add(mesh(new THREE.ConeGeometry(0.02, 0.06, 4), fur, [ex, 0.07, -0.01], [0, 0, -ex * 4]));
    for (const ex of [-0.025, 0.025])
      head.add(mesh(new THREE.SphereGeometry(0.011, 6, 6), glow("#ff5a2a", 2), [ex, 0.02, 0.055]));
    g.add(head);
  });
  return g;
}

/* ---------- 사람 모양 피규어 ---------- */
function fist(skin, side, glove) {
  const g = new THREE.Group();
  const mat = glove ?? skin;
  g.add(mesh(new THREE.SphereGeometry(0.05, 16, 12), mat, [0, 0, 0], [0, 0, 0], [0.85, 1.1, 1]));
  for (let i = 0; i < 4; i++)
    g.add(
      mesh(
        new THREE.CapsuleGeometry(0.014, 0.03, 4, 8),
        mat,
        [side * 0.012, -0.03 + i * 0.022, -0.04],
        [Math.PI / 2, 0, 0],
      ),
    );
  g.add(mesh(new THREE.CapsuleGeometry(0.014, 0.03, 4, 8), mat, [-side * 0.035, 0.03, -0.02], [0.4, 0, side * 0.6]));
  return g;
}
function arm(side, sleeve, skin, s) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.29, 1.48, 0);
  shoulder.add(mesh(new THREE.CapsuleGeometry(0.066, 0.2, 6, 16), s.bareArms ? skin : sleeve, [0, -0.15, 0]));
  if (!s.bareArms && !s.robe)
    shoulder.add(mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.05, 16), sleeve, [0, -0.25, 0]));
  if (s.armor) {
    for (let i = 0; i < 3; i++)
      shoulder.add(
        mesh(
          new THREE.SphereGeometry(0.105 - i * 0.008, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.4),
          metal(s.armor),
          [side * 0.015, 0.02 - i * 0.045, 0],
          [0, 0, -side * (0.5 + i * 0.12)],
        ),
      );
    shoulder.add(mesh(new THREE.SphereGeometry(0.018, 8, 8), metal(s.trim ?? "#c9a24a"), [side * 0.07, 0.04, 0]));
  }
  if (s.armband) shoulder.add(ring(-0.1, 0.07, 0.012, metal(s.armband)));
  const elbow = new THREE.Group();
  elbow.position.y = -0.3;
  elbow.add(mesh(new THREE.SphereGeometry(0.06, 14, 10), s.bareArms ? skin : sleeve));
  elbow.add(mesh(new THREE.CapsuleGeometry(0.055, 0.17, 6, 16), skin, [0, -0.12, 0]));
  if (s.bracers) {
    elbow.add(
      mesh(
        new THREE.CylinderGeometry(0.066, 0.06, 0.13, 16),
        s.bracers === "metal" ? metal(s.armor ?? "#8a8f96") : leather(),
        [0, -0.17, 0],
      ),
    );
    elbow.add(ring(-0.11, 0.066, 0.008, metal(s.trim ?? "#c9a24a")));
    elbow.add(ring(-0.23, 0.061, 0.008, metal(s.trim ?? "#c9a24a")));
  }
  if (s.wideSleeves) {
    const sl = new THREE.CylinderGeometry(0.07, 0.13, 0.28, 24, 1, true);
    folds(sl, 0.04, 7, 0.14, -0.14);
    elbow.add(mesh(sl, M(s.sleeve ?? s.cloth, { rough: 0.85, extra: DOUBLE }), [0, -0.13, 0]));
    elbow.add(ring(-0.27, 0.13, 0.008, M(s.trim ?? "#c9a24a")));
  }
  if (s.wristband) elbow.add(ring(-0.22, 0.058, 0.014, metal(s.wristband)));
  const hand = new THREE.Group();
  hand.position.y = -0.29;
  hand.rotation.x = Math.PI / 2;
  hand.add(fist(skin, side, s.gloves ? M(s.gloves, { rough: 0.8 }) : null));
  elbow.add(hand);
  shoulder.add(elbow);
  return { shoulder, elbow, hand };
}

function face(head, s, skin) {
  head.add(mesh(new THREE.SphereGeometry(0.135, 32, 24), skin, [0, 0, 0], [0, 0, 0], [0.95, 1.05, 1]));
  if (!s.beard)
    head.add(mesh(new THREE.SphereGeometry(0.05, 16, 12), skin, [0, -0.07, 0.07], [0, 0, 0], [1.2, 0.8, 1]));
  head.add(mesh(new THREE.SphereGeometry(0.024, 16, 12), skin, [0, -0.008, 0.128], [0.35, 0, 0], [0.75, 1.2, 0.9]));
  for (const x of [-0.048, 0.048]) {
    // 머리(0.95·1.05·1로 늘인 구) 표면 위치를 구해 눈을 표면에 붙이고 바깥을 보게 돌립니다
    const ey = 0.022;
    const ez = 0.135 * Math.sqrt(1 - (x / 0.128) ** 2 - (ey / 0.142) ** 2);
    const eye = new THREE.Group();
    eye.position.set(x, ey, ez - 0.001);
    eye.rotation.set(-0.1, Math.atan2(x, ez) * 0.9, 0);
    head.add(eye);
    if (s.eyesClosed) {
      eye.add(
        mesh(
          new THREE.TorusGeometry(0.022, 0.0035, 6, 24, Math.PI * 0.85),
          M("#141014", { bump: false }),
          [0, 0.006, 0.002],
          [0, 0, Math.PI * 1.07],
          [1.2, 0.5, 0.6],
        ),
      );
    } else if (!(s.eyepatch && x > 0)) {
      eye.add(
        mesh(
          new THREE.SphereGeometry(0.022, 20, 12),
          M("#efe8dc", { bump: false, rough: 0.35 }),
          [0, 0, 0],
          [0, 0, 0],
          [1.3, 0.78, 0.28],
        ),
      );
      eye.add(
        mesh(
          new THREE.SphereGeometry(0.0145, 18, 12),
          M(s.eyes ?? "#3a5a7a", { bump: false, rough: 0.25 }),
          [0, -0.001, 0.003],
          [0, 0, 0],
          [1, 1, 0.3],
        ),
      );
      eye.add(
        mesh(
          new THREE.SphereGeometry(0.0075, 12, 8),
          M("#0c0a0a", { bump: false, rough: 0.1 }),
          [0, -0.001, 0.0055],
          [0, 0, 0],
          [1, 1, 0.3],
        ),
      );
      eye.add(mesh(new THREE.SphereGeometry(0.003, 8, 6), glow("#ffffff", 0.6), [0.004, 0.004, 0.0078]));
      // 윗눈꺼풀: 눈 위를 덮는 피부 선(눈이 튀어나와 보이지 않게)
      eye.add(
        mesh(
          new THREE.TorusGeometry(0.027, 0.005, 6, 24, Math.PI),
          skin,
          [0, -0.008, 0.001],
          [0.15, 0, 0],
          [1.1, 0.75, 0.6],
        ),
      );
      eye.add(
        mesh(
          new THREE.TorusGeometry(0.026, 0.003, 6, 24, Math.PI * 0.8),
          M("#2a1810", { bump: false }),
          [0, -0.006, 0.003],
          [0.15, 0, Math.PI * 0.1],
          [1.1, 0.72, 0.5],
        ),
      );
    }
    head.add(
      mesh(
        new THREE.CapsuleGeometry(0.006, 0.035, 4, 8),
        M(s.brow ?? s.hair ?? "#3a2a1e"),
        [x, 0.058, 0.118],
        [0, 0, Math.PI / 2 - x * 4],
      ),
    );
    head.add(mesh(new THREE.SphereGeometry(0.025, 10, 8), skin, [x * 2.95, 0.01, 0], [0, 0, 0], [0.5, 1, 0.8]));
  }
  if (!s.beard)
    head.add(mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), M("#8a4a3a", { bump: false }), [0, -0.06, 0.122]));
  if (s.eyepatch) {
    head.add(
      mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.01, 16),
        M("#141414"),
        [0.045, 0.025, 0.125],
        [Math.PI / 2, 0, 0],
      ),
    );
    head.add(mesh(new THREE.TorusGeometry(0.137, 0.004, 6, 48), M("#141414"), [0, 0.03, 0], [Math.PI / 2, 0.25, 0]));
  }
  const hair = M(s.hair ?? "#5a4030", { rough: 0.85, bumpScale: 1 });
  head.add(
    mesh(
      new THREE.SphereGeometry(0.143, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
      hair,
      [0, 0.03, -0.012],
      [-0.45, 0, 0],
    ),
  );
  head.add(
    mesh(new THREE.SphereGeometry(0.146, 32, 20, Math.PI, Math.PI, 0, Math.PI * 0.82), hair, [0, 0.005, -0.008]),
  );
  if (s.hairStyle === "veil") {
    // 이마에서 오른쪽 눈 앞으로 흘러내리는 긴 앞머리 가닥과 옆머리
    for (let i = 0; i < 7; i++) {
      const x0 = -0.09 + i * 0.03;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0 * 0.6, 0.13, 0.08),
        new THREE.Vector3(x0 * 0.9 - 0.02, 0.07, 0.138),
        new THREE.Vector3(x0 - 0.035, -0.0, 0.142),
        new THREE.Vector3(x0 - 0.05 - (i > 3 ? 0.02 : 0), -0.06 - (i < 4 ? 0.04 : 0), 0.128),
      ]);
      head.add(mesh(new THREE.TubeGeometry(curve, 16, 0.016 - i * 0.0008, 8), hair, [0, 0, 0], [0, 0, 0], [1, 1, 0.7]));
    }
    for (const x of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x * 0.13, 0.05, 0.05),
        new THREE.Vector3(x * 0.15, -0.08, 0.06),
        new THREE.Vector3(x * 0.16, -0.25, 0.05),
        new THREE.Vector3(x * 0.17, -0.4, 0.03),
      ]);
      head.add(mesh(new THREE.TubeGeometry(curve, 16, 0.024, 8), hair, [0, 0, 0], [0, 0, 0], [1, 1, 0.8]));
    }
  } else if (s.hairStyle === "spiky") {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const up = i % 3 === 0 ? 0.3 : 0.6;
      head.add(
        mesh(
          new THREE.ConeGeometry(0.04, 0.12, 6),
          hair,
          [Math.sin(a) * 0.12, 0.1, Math.cos(a) * 0.12 - 0.01],
          [Math.cos(a) * up, 0, -Math.sin(a) * up],
        ),
      );
    }
    for (let i = 0; i < 5; i++)
      head.add(
        mesh(new THREE.ConeGeometry(0.03, 0.1, 6), hair, [-0.06 + i * 0.03, 0.07, 0.13], [1.9, 0, (i - 2) * 0.25]),
      );
    head.add(mesh(new THREE.ConeGeometry(0.02, 0.1, 6), hair, [0.01, 0.2, 0.02], [-0.5, 0, 0.3]));
  }
  if (s.longHair) {
    const len = s.longHair + 0.12;
    const geo = new THREE.LatheGeometry(
      V2([
        [0.146, 0.06],
        [0.15, 0.0],
        [0.145, -0.08],
        [0.15, -0.06 - len * 0.6],
        [0.18, -0.06 - len],
      ]),
      64,
      Math.PI / 2 + 0.25,
      Math.PI - 0.5,
    );
    const lp = geo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const x = lp.getX(i);
      const y = lp.getY(i);
      const z = lp.getZ(i);
      const phi = Math.atan2(x, z);
      const depth = THREE.MathUtils.clamp(-y / (len + 0.06), 0, 1);
      const k = 1 + 0.05 * depth * Math.sin(phi * 18) + 0.02 * depth * Math.sin(phi * 41);
      lp.setXYZ(i, x * k, y, z * k - depth * 0.03);
    }
    geo.computeVertexNormals();
    head.add(mesh(geo, M(s.hair, { rough: 0.85, bumpScale: 0.8, extra: DOUBLE })));
  }
  if (s.beard) {
    const beard = M(s.beard, { rough: 0.85, bumpScale: 0.6, extra: DOUBLE });
    const len = s.beardLong ? 0.36 : 0.26;
    // 볼에서 턱 끝까지 한 덩어리로 흐르는 수염: 앞쪽 반원만 돌려 깎고, 결 홈을 판 뒤 앞으로 내밀며 끝을 모읍니다.
    const profile = [
      [0.118, -0.07],
      [0.13, -0.09],
      [0.138, -0.11],
      [0.13, -0.08 - len * 0.35],
      [0.1, -0.08 - len * 0.6],
      [0.06, -0.08 - len * 0.85],
      [0.012, -0.08 - len],
    ];
    const geo = new THREE.LatheGeometry(V2(profile), 72, -1.45, 2.9);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const phi = Math.atan2(x, z);
      const depth = THREE.MathUtils.clamp((-0.07 - y) / (len + 0.04), 0, 1);
      const groove = 1 + 0.07 * depth * Math.sin(phi * 16) + 0.03 * depth * Math.sin(phi * 37 + y * 40);
      const forward = depth * 0.06 * Math.cos(phi); // 턱 아래로 갈수록 앞으로 내밉니다
      const flat = 1 - depth * 0.25; // 옆은 좁게
      // 입과 얼굴은 비우고, 옆(귀 쪽)만 구레나룻으로 끌어올립니다
      const side = 1 - Math.abs(Math.cos(phi));
      const lift = Math.pow(side, 1.5) * 0.1 * (1 - depth);
      p.setXYZ(i, x * groove * flat, y + lift, z * groove + forward);
    }
    geo.computeVertexNormals();
    head.add(mesh(geo, beard, [0, 0, 0.012]));
    head.add(
      mesh(
        new THREE.SphereGeometry(0.11, 24, 16),
        beard,
        [0, -0.1 - len * 0.2, 0.03],
        [0, 0, 0],
        [1, 1 + len * 2, 0.85],
      ),
    );
    // 아랫입술 아래 작은 수염
    head.add(mesh(new THREE.SphereGeometry(0.02, 12, 10), beard, [0, -0.08, 0.125], [0, 0, 0], [1, 1.2, 0.6]));
    // 늘어진 콧수염 두 갈래
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.045, 0.135),
        new THREE.Vector3(side * 0.04, -0.055, 0.128),
        new THREE.Vector3(side * 0.065, -0.07, 0.115),
        new THREE.Vector3(side * 0.08, -0.1, 0.1),
      ]);
      const tube = new THREE.TubeGeometry(curve, 24, 0.012, 10);
      const tp = tube.attributes.position;
      for (let i = 0; i < tp.count; i++) {
        const t = Math.floor(i / 11) / 24;
        const c = curve.getPointAt(Math.min(1, t));
        const k = 1 - t * 0.7;
        tp.setXYZ(i, c.x + (tp.getX(i) - c.x) * k, c.y + (tp.getY(i) - c.y) * k, c.z + (tp.getZ(i) - c.z) * k);
      }
      tube.computeVertexNormals();
      head.add(mesh(tube, beard));
    }
    if (s.braids)
      for (const x of [-0.045, 0.045]) {
        // 마디가 엇갈린 땋은 수염과 금 고리
        const top = -0.08 - len * 0.75;
        for (let k = 0; k < 6; k++)
          head.add(
            mesh(
              new THREE.SphereGeometry(0.019 - k * 0.0012, 10, 8),
              beard,
              [x + (k % 2 ? 0.006 : -0.006), top - k * 0.026, 0.11 + k * 0.004],
              [0, 0, k % 2 ? 0.5 : -0.5],
              [1, 1.25, 0.9],
            ),
          );
        head.add(
          mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 14), metal("#d4af37"), [x, top - 6 * 0.026, 0.115]),
        );
        head.add(
          mesh(new THREE.ConeGeometry(0.014, 0.04, 8), beard, [x, top - 6 * 0.026 - 0.03, 0.115], [Math.PI, 0, 0]),
        );
      }
  }
}

function humanoid(s) {
  const g = new THREE.Group();
  const skin = M(s.skin ?? "#d9a878", { rough: 0.55, bumpScale: 0.15 });
  const cloth = M(s.cloth, { rough: 0.8 });
  const trim = metal(s.trim ?? "#c9a24a");

  if (s.robe) {
    g.add(
      lathe(
        [
          [0, 0],
          [0.4, 0],
          [0.42, 0.04],
          [0.37, 0.32],
          [0.29, 0.7],
          [0.22, 1.0],
          [0, 1.0],
        ],
        cloth,
        96,
        [0.08, 14, 1.0, 0],
      ),
    );
    g.add(ring(0.04, 0.42, 0.022, trim));
    if (s.hemBand) g.add(ring(0.12, 0.405, 0.016, M(s.hemBand)));
    for (const x of [-0.09, 0.09])
      g.add(
        mesh(
          new THREE.SphereGeometry(0.06, 14, 10),
          M(s.boots ?? "#5a3a24"),
          [x, 0.03, 0.36],
          [0, 0, 0],
          [1, 0.55, 1.5],
        ),
      );
  } else {
    for (const x of [-0.11, 0.11]) {
      g.add(
        mesh(new THREE.CapsuleGeometry(0.075, 0.48, 6, 14), s.legs ? M(s.legs, { rough: 0.85 }) : skin, [x, 0.38, 0]),
      );
      if (s.greaves)
        g.add(
          mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.26, 16, 1, false, -Math.PI / 2, Math.PI), metal(s.greaves), [
            x,
            0.26,
            0.005,
          ]),
        );
      if (s.sandals) {
        g.add(mesh(new THREE.BoxGeometry(0.1, 0.025, 0.2), M(s.boots ?? "#6a4a2a"), [x, 0.012, 0.04]));
        for (let i = 0; i < 4; i++) {
          const band = ring(0.06 + i * 0.05, 0.078, 0.008, metal(s.boots ?? "#6a4a2a"));
          band.position.x = x;
          g.add(band);
        }
      } else {
        g.add(
          mesh(new THREE.CylinderGeometry(0.092, 0.1, 0.22, 16), M(s.boots ?? "#3a2a1e", { rough: 0.85 }), [
            x,
            0.11,
            0.005,
          ]),
        );
        g.add(
          mesh(
            new THREE.SphereGeometry(0.07, 14, 10),
            M(s.boots ?? "#3a2a1e"),
            [x, 0.035, 0.07],
            [0, 0, 0],
            [1, 0.6, 1.4],
          ),
        );
        const cuff = ring(0.21, 0.098, 0.016, M(s.bootCuff ?? "#6b5a48", { rough: 1, bumpScale: 1.5 }));
        cuff.position.x = x;
        g.add(cuff);
      }
    }
    g.add(
      lathe(
        [
          [0, 0.5],
          [0.31, 0.5],
          [0.33, 0.55],
          [0.28, 0.8],
          [0.22, 1.0],
          [0, 1.0],
        ],
        cloth,
        96,
        [s.pleats ? 0.05 : 0.07, s.pleats ? 36 : 12, 1.0, 0.5],
      ),
    );
    g.add(ring(0.52, 0.32, 0.014, s.hemBand ? metal(s.hemBand) : trim));
  }
  const torsoMat = s.robe && !s.armor ? cloth : M(s.tunic ?? s.cloth, { rough: 0.8, bumpScale: s.mail ? 1.6 : 0.35 });
  g.add(
    lathe(
      [
        [0, 0.96],
        [0.21, 0.96],
        [0.24, 1.12],
        [0.28, 1.34],
        [0.26, 1.48],
        [0.14, 1.57],
        [0.065, 1.62],
        [0, 1.62],
      ],
      torsoMat,
      64,
      s.robe ? [0.04, 10, 1.6, 0.96] : null,
    ),
  );
  if (s.mail)
    for (let y = 1.0; y < 1.45; y += 0.035) g.add(ring(y, 0.225 + (y - 1) * 0.12, 0.006, metal("#6e747b", 0.5)));
  if (s.armor) {
    g.add(
      lathe(
        [
          [0, 1.06],
          [0.235, 1.06],
          [0.262, 1.22],
          [0.27, 1.36],
          [0.24, 1.47],
          [0.14, 1.54],
          [0, 1.54],
        ],
        metal(s.armor, 0.38),
        64,
      ),
    );
    for (const x of [-0.08, 0.08])
      g.add(
        mesh(new THREE.SphereGeometry(0.1, 18, 12), metal(s.armor, 0.38), [x, 1.34, 0.19], [0, 0, 0], [1, 0.7, 0.45]),
      );
    for (let i = 0; i < 3; i++) g.add(ring(1.08 + i * 0.045, 0.24 + i * 0.01, 0.008, trim));
    if (s.gorgon) {
      g.add(
        mesh(new THREE.SphereGeometry(0.045, 16, 12), metal("#e2c06a", 0.3), [0, 1.36, 0.27], [0, 0, 0], [1, 1, 0.5]),
      );
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(
          mesh(
            new THREE.ConeGeometry(0.008, 0.04, 4),
            M("#4b7a3f"),
            [Math.cos(a) * 0.055, 1.36 + Math.sin(a) * 0.055, 0.265],
            [0, 0, a - Math.PI / 2],
          ),
        );
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.15 + (i / 6) * 0.7);
      g.add(
        mesh(
          new THREE.BoxGeometry(0.06, 0.16, 0.012),
          s.pteruges ? M(s.pteruges) : metal(s.armor),
          [Math.cos(a) * 0.27, 0.92, Math.sin(a) * 0.27],
          [0.12, -a + Math.PI / 2, 0],
        ),
      );
    }
  }
  g.add(ring(0.99, 0.222, 0.03, s.belt ? M(s.belt, { rough: 0.7 }) : trim));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.07, 0.025), trim, [0, 0.99, 0.235]));
  if (s.beltKnot)
    g.add(mesh(new THREE.TorusKnotGeometry(0.022, 0.006, 48, 6, 2, 3), glow("#7fc8ff", 0.8), [0, 0.99, 0.25]));
  if (s.usekh) {
    ["#d4af37", "#2c4f8f", "#d4af37", "#a83a2a", "#d4af37", "#3aa5a0"].forEach((c, i) => {
      g.add(
        mesh(
          new THREE.CylinderGeometry(0.1 + i * 0.03, 0.13 + i * 0.03, 0.022, 48),
          c === "#d4af37" ? metal(c) : M(c, { rough: 0.4 }),
          [0, 1.58 - i * 0.018, 0.01],
        ),
      );
    });
  } else if (s.collar) g.add(mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.05, 48), metal(s.collar), [0, 1.53, 0]));
  if (s.sash)
    g.add(
      mesh(
        new THREE.TorusGeometry(0.27, 0.035, 10, 48),
        M(s.sash, { rough: 0.85 }),
        [0, 1.28, 0.0],
        [Math.PI / 2 + 0.75, 0.25, 0],
        [1, 0.95, 1],
      ),
    );

  if (s.hanbok) {
    // 흰 동정(V자로 여민 깃)과 길게 늘어진 고름 두 가닥
    const white = M("#f2eee6", { rough: 0.6 });
    for (const [x0, x1, z] of [
      [-0.07, 0.11, 0.2],
      [0.07, -0.03, 0.215],
    ]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, 1.6, 0.06),
        new THREE.Vector3((x0 + x1) / 2, 1.46, 0.2),
        new THREE.Vector3(x1, 1.32, z + 0.03),
      ]);
      g.add(mesh(new THREE.TubeGeometry(curve, 16, 0.016, 6), white, [0, 0, 0], [0, 0, 0], [1, 1, 0.6]));
    }
    for (const [x, len, rz] of [
      [0.09, 0.42, 0.04],
      [0.15, 0.62, -0.06],
    ])
      g.add(mesh(new THREE.BoxGeometry(0.035, len, 0.008), white, [x, 1.31 - len / 2, 0.255], [0.06, 0, rz]));
    g.add(mesh(new THREE.SphereGeometry(0.025, 10, 8), white, [0.12, 1.32, 0.25], [0, 0, 0], [1.4, 0.8, 0.6]));
  }
  if (s.studs) {
    const stud = metal(s.studs, 0.3);
    for (let y = 0.25; y < 0.95; y += 0.09)
      for (let k = 0; k < 14; k++) {
        const a = Math.PI * (0.12 + (k / 13) * 0.76);
        const r = 0.4 - (y - 0.04) * 0.2 + 0.012;
        g.add(mesh(new THREE.SphereGeometry(0.011, 6, 4), stud, [Math.cos(a) * r, y, Math.sin(a) * r]));
      }
  }
  if (s.furTrim) {
    const fur = M(s.furTrim, { rough: 1, bumpScale: 2.5 });
    g.add(ring(0.06, 0.41, 0.04, fur));
    g.add(ring(1.5, 0.22, 0.05, fur));
    g.add(ring(0.97, 0.26, 0.035, fur));
  }
  if (s.sashTails) {
    const sash = M(s.sashTails, { rough: 0.85 });
    g.add(mesh(new THREE.TorusKnotGeometry(0.035, 0.014, 48, 6), sash, [0, 0.93, 0.27]));
    for (const x of [-0.05, 0.04])
      g.add(
        mesh(new THREE.BoxGeometry(0.06, 0.5, 0.012), sash, [x, 0.64, 0.3 + (x > 0 ? 0.01 : 0)], [0.12, 0, x * 1.5]),
      );
  }
  if (s.straps) {
    const st = leather();
    for (const [x, y] of [
      [-0.12, 1.3],
      [0.12, 1.3],
      [-0.14, 0.86],
      [0.14, 0.86],
      [0, 0.82],
    ]) {
      g.add(mesh(new THREE.BoxGeometry(0.035, 0.11, 0.012), st, [x, y, 0.27 - Math.abs(x) * 0.15]));
      g.add(
        mesh(new THREE.BoxGeometry(0.03, 0.025, 0.016), metal("#c9c9c9"), [x, y + 0.02, 0.28 - Math.abs(x) * 0.15]),
      );
    }
  }
  if (s.quiver) {
    const q = new THREE.Group();
    q.position.set(-0.14, 1.25, -0.26);
    q.rotation.set(0.15, 0, 0.45);
    q.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.5, 16), M("#3a1a14", { rough: 0.7 })));
    q.add(ring(0.2, 0.05, 0.008, metal("#d4af37")));
    for (let i = 0; i < 6; i++) {
      q.add(
        mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), M("#c9c0b0"), [
          (i % 3) * 0.02 - 0.02,
          0.38,
          i < 3 ? 0.01 : -0.01,
        ]),
      );
      q.add(
        mesh(new THREE.BoxGeometry(0.004, 0.08, 0.025), M(i % 2 ? "#e8e4dc" : "#a8322a"), [
          (i % 3) * 0.02 - 0.02,
          0.5,
          i < 3 ? 0.01 : -0.01,
        ]),
      );
    }
    g.add(q);
  }
  if (s.tatteredCape) {
    // 칼날처럼 찢어진 긴 망토: 왼쪽 어깨에 걸쳐 뒤와 옆으로 갈라져 흩날림
    const cm = M(s.tatteredCape, { rough: 0.6, extra: DOUBLE });
    const lining = M(s.tatteredLining ?? "#2a0e12", { rough: 0.6, extra: DOUBLE });
    g.add(
      mesh(
        new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        cm,
        [0.27, 1.47, -0.02],
        [0, 0, -0.35],
        [1.1, 0.7, 1.3],
      ),
    );
    const strips = [
      [0.3, -0.12, 1.25, 0.0, 0.1],
      [0.22, -0.2, 1.3, 0.15, -0.05],
      [0.1, -0.22, 1.25, 0.25, 0.08],
      [0.36, -0.02, 1.05, -0.5, 0.25],
      [0.4, 0.05, 0.75, -0.9, 0.35],
      [0.34, -0.15, 0.9, -0.25, 0.5],
      [-0.02, -0.22, 1.15, 0.35, -0.12],
    ];
    strips.forEach(([x, z, len, rz, rx], i) => {
      const geo = new THREE.ConeGeometry(0.075 - i * 0.004, len, 4, 6, true);
      geo.scale(1, 1, 0.18);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const t = 0.5 - pos.getY(k) / len;
        pos.setX(k, pos.getX(k) + Math.sin(t * 3.2 + i) * 0.04 * t);
        pos.setZ(k, pos.getZ(k) - t * t * 0.12);
      }
      geo.translate(0, -len / 2, 0);
      geo.computeVertexNormals();
      g.add(mesh(geo, i % 2 ? lining : cm, [x, 1.48, z], [-rx * 0.6, 0, rz]));
    });
  }

  if (s.cape) {
    // 몸통 곡선 바깥을 따라 내려오는 망토(어깨 뒤에서 시작해 팔 뒤로 양 끝을 숨김)
    const geo = new THREE.LatheGeometry(
      V2([
        [0.5, 0.14],
        [0.46, 0.45],
        [0.4, 0.85],
        [0.365, 1.15],
        [0.345, 1.35],
        [0.3, 1.5],
        [0.2, 1.6],
      ]),
      72,
      Math.PI / 2 + 0.3,
      Math.PI - 0.6,
    );
    folds(geo, 0.07, 9, 1.25, 0.14);
    g.add(mesh(geo, M(s.cape, { rough: 0.85, extra: { side: THREE.FrontSide } }), [0, 0, -0.02]));
    if (s.capeLining) g.add(mesh(geo, M(s.capeLining, { rough: 0.8, extra: { side: THREE.BackSide } }), [0, 0, -0.02]));
    // 망토 아래 단 장식
    const hem = new THREE.TorusGeometry(0.5, 0.012, 6, 64, Math.PI - 0.6);
    g.add(mesh(hem, metal(s.trim ?? "#c9a24a"), [0, 0.15, -0.02], [Math.PI / 2, 0, Math.PI + 0.3]));
    // 어깨 망토 깃: 목과 망토 사이 빈 곳을 덮습니다
    // 뒤·옆 어깨만 감싸고 앞은 비웁니다(가슴을 가리지 않게)
    const mantle = new THREE.LatheGeometry(
      V2([
        [0.13, 1.67],
        [0.2, 1.64],
        [0.28, 1.58],
        [0.34, 1.5],
        [0.37, 1.43],
        [0.355, 1.41],
      ]),
      64,
      Math.PI / 2 - 0.45,
      Math.PI + 0.9,
    );
    if (s.fur) folds(mantle, 0.06, 26, 1.7, 1.4);
    g.add(mesh(mantle, M(s.fur ?? s.cape, { rough: 0.95, bumpScale: s.fur ? 2.5 : 0.4, extra: DOUBLE })));
    for (const x of [-0.2, 0.2])
      g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.018, 20), trim, [x, 1.5, 0.17], [Math.PI / 2 - 0.5, 0, 0]));
  }

  const head = new THREE.Group();
  head.position.y = 1.78;
  g.add(head);
  g.add(mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 16), skin, [0, 1.66, 0]));
  if (s.headKind === "jackal") {
    const fur = M("#141416", { rough: 0.45, bumpScale: 0.6 });
    head.add(mesh(new THREE.SphereGeometry(0.13, 28, 20), fur, [0, 0, -0.01], [0, 0, 0], [0.9, 1, 1.05]));
    head.add(
      mesh(
        new THREE.CylinderGeometry(0.035, 0.07, 0.2, 16),
        fur,
        [0, -0.03, 0.15],
        [Math.PI / 2 + 0.1, 0, 0],
        [1, 1, 0.8],
      ),
    );
    head.add(mesh(new THREE.SphereGeometry(0.022, 10, 8), M("#0b0b0c", { rough: 0.2 }), [0, -0.04, 0.25]));
    head.add(mesh(new THREE.BoxGeometry(0.05, 0.008, 0.12), M("#3a1d1a"), [0, -0.07, 0.17], [0.15, 0, 0]));
    for (const x of [-0.065, 0.065]) {
      const ear = new THREE.Group();
      ear.position.set(x, 0.15, -0.03);
      ear.rotation.z = -x * 1.6;
      ear.add(mesh(new THREE.ConeGeometry(0.045, 0.22, 4), fur, [0, 0.03, 0], [0, Math.PI / 4, 0], [1, 1, 0.45]));
      ear.add(
        mesh(
          new THREE.ConeGeometry(0.025, 0.15, 4),
          metal("#d4af37"),
          [0, 0.02, 0.016],
          [0, Math.PI / 4, 0],
          [1, 1, 0.3],
        ),
      );
      head.add(ear);
    }
    for (const x of [-0.05, 0.05]) {
      head.add(mesh(new THREE.SphereGeometry(0.016, 10, 8), glow("#e7b84a", 1.3), [x, 0.035, 0.11]));
      head.add(
        mesh(new THREE.BoxGeometry(0.05, 0.006, 0.01), metal("#d4af37"), [x * 1.3, 0.03, 0.105], [0, x * 6, -x * 3]),
      );
    }
    const nemes = new THREE.CylinderGeometry(0.13, 0.22, 0.32, 48, 1, true, Math.PI / 2 + 0.2, Math.PI - 0.4);
    head.add(mesh(nemes, M("#2c4f8f", { extra: DOUBLE }), [0, -0.12, -0.02]));
    for (let i = 0; i < 6; i++)
      head.add(
        mesh(
          new THREE.TorusGeometry(0.135 + i * 0.016, 0.006, 6, 40, Math.PI - 0.4),
          metal("#d4af37"),
          [0, -0.0 - i * 0.05, -0.02],
          [Math.PI / 2, 0, Math.PI + 0.2],
        ),
      );
  } else if (s.headKind === "falcon") {
    // 매 머리(호루스): 깃털 머리, 갈고리 부리, 눈 아래 무늬, 뒤로 내린 네메스
    const plume = M("#2f3b4a", { rough: 0.6, bumpScale: 0.8 });
    head.add(mesh(new THREE.SphereGeometry(0.135, 28, 20), plume, [0, 0, 0], [0, 0, 0], [0.92, 1, 1.05]));
    head.add(
      mesh(
        new THREE.SphereGeometry(0.08, 18, 12),
        M("#e9e2d2", { rough: 0.7 }),
        [0, -0.06, 0.07],
        [0, 0, 0],
        [1.1, 0.8, 0.9],
      ),
    );
    head.add(
      mesh(
        new THREE.ConeGeometry(0.04, 0.12, 16),
        metal("#d4a63a", 0.4),
        [0, -0.01, 0.17],
        [Math.PI / 2 + 0.35, 0, 0],
        [1, 1, 0.8],
      ),
    );
    head.add(mesh(new THREE.SphereGeometry(0.02, 10, 8), metal("#d4a63a", 0.4), [0, -0.055, 0.2]));
    for (const x of [-0.06, 0.06]) {
      head.add(
        mesh(
          new THREE.SphereGeometry(0.022, 12, 8),
          glow("#e7b84a", 1.2),
          [x, 0.03, 0.105],
          [0, x * 6, 0],
          [1, 1, 0.5],
        ),
      );
      head.add(
        mesh(new THREE.CapsuleGeometry(0.006, 0.07, 4, 8), M("#101014"), [x * 1.25, -0.02, 0.1], [0.2, 0, x * 4]),
      );
    }
    const nemes = new THREE.CylinderGeometry(0.13, 0.22, 0.32, 48, 1, true, Math.PI / 2 + 0.2, Math.PI - 0.4);
    head.add(mesh(nemes, M("#1f3a6a", { extra: DOUBLE }), [0, -0.12, -0.02]));
    for (let i = 0; i < 6; i++)
      head.add(
        mesh(
          new THREE.TorusGeometry(0.135 + i * 0.016, 0.006, 6, 40, Math.PI - 0.4),
          metal("#d4af37"),
          [0, -i * 0.05, -0.02],
          [Math.PI / 2, 0, Math.PI + 0.2],
        ),
      );
  } else {
    face(head, s, skin);
  }
  if (s.headgear === "winged") {
    head.add(
      mesh(
        new THREE.SphereGeometry(0.15, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        metal("#9ca3ab", 0.38),
        [0, 0.07, -0.005],
        [0, 0, 0],
        [1, 0.9, 1],
      ),
    );
    head.add(ring(0.075, 0.15, 0.012, metal("#d4af37")));
    head.add(mesh(new THREE.TorusGeometry(0.14, 0.008, 6, 40, Math.PI), metal("#d4af37"), [0, 0.075, -0.005]));
    for (const x of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(x * 0.14, 0.12, -0.02);
      wing.rotation.set(-0.2, x * 0.25, x * -0.45);
      for (let i = 0; i < 5; i++)
        wing.add(
          mesh(
            new THREE.CapsuleGeometry(0.012, 0.12 - i * 0.015, 4, 8),
            M("#f4f0e6", { rough: 0.9 }),
            [x * 0.012 * i, 0.06 + i * 0.01, -0.022 * i],
            [-0.28 * i, 0, x * 0.05 * i],
            [1, 1, 2.2],
          ),
        );
      head.add(wing);
    }
  } else if (s.headgear === "laurel") {
    const wreath = new THREE.Group();
    wreath.position.y = 0.06;
    for (let i = 0; i < 28; i++) {
      const a = Math.PI * (0.05 + (i / 27) * 0.9);
      const sign = i % 2 ? 1 : -1;
      wreath.add(
        mesh(
          new THREE.SphereGeometry(0.03, 10, 6),
          metal("#d4af37", 0.3),
          [Math.cos(a) * 0.15, sign * 0.012, -Math.sin(a) * 0.15],
          [0, a, sign * 0.6],
          [0.45, 0.45, 1.3],
        ),
      );
    }
    wreath.rotation.set(-0.15, Math.PI, 0);
    head.add(wreath);
  } else if (s.headgear === "crest") {
    const helm = metal("#b8863b", 0.36);
    head.add(mesh(new THREE.SphereGeometry(0.158, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), helm));
    head.add(
      mesh(
        new THREE.CylinderGeometry(0.155, 0.17, 0.09, 40, 1, true, Math.PI * 0.75, Math.PI * 1.5),
        M("#b8863b", { metal: 0.9, rough: 0.36, extra: DOUBLE }),
        [0, -0.07, 0],
      ),
    );
    head.add(ring(0.0, 0.158, 0.01, metal("#e2c06a")));
    head.add(mesh(new THREE.BoxGeometry(0.1, 0.02, 0.03), helm, [0, 0.09, 0.15], [0.3, 0, 0]));
    head.add(mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.05, 12), metal("#e2c06a"), [0, 0.17, 0]));
    for (let i = 0; i < 26; i++) {
      const a = (i / 25) * Math.PI;
      head.add(
        mesh(
          new THREE.BoxGeometry(0.035, 0.07 + Math.sin(a) * 0.06, 0.018),
          M("#a52a2a", { rough: 0.95, bumpScale: 1.5 }),
          [0, 0.12 + Math.sin(a) * 0.12, Math.cos(a) * 0.19],
          [a - Math.PI / 2, 0, 0],
        ),
      );
    }
  } else if (s.headgear === "hat") {
    const felt = M("#3b3f4f", { rough: 0.95, bumpScale: 1 });
    const brim = new THREE.CylinderGeometry(0.31, 0.32, 0.018, 48, 1);
    folds(brim, 0.05, 5, 1, -1);
    head.add(mesh(brim, felt, [0, 0.085, 0], [-0.14, 0, 0.06]));
    head.add(mesh(new THREE.ConeGeometry(0.16, 0.34, 40), felt, [0, 0.25, -0.02], [-0.15, 0, 0.05]));
    head.add(mesh(new THREE.CylinderGeometry(0.155, 0.16, 0.035, 40), M("#6b4a2a"), [0, 0.11, 0], [-0.14, 0, 0.06]));
  }

  if (s.headgear === "joseon") {
    // 조선 투구: 검은 발, 금 띠, 높은 정수리 꼭지와 붉은 상모, 목가리개
    const black = M("#16141a", { rough: 0.4, metal: 0.4 });
    const gold = metal("#d4af37", 0.3);
    head.add(mesh(new THREE.SphereGeometry(0.16, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), black, [0, 0.02, 0]));
    for (let i = 0; i < 8; i++)
      head.add(
        mesh(
          new THREE.TorusGeometry(0.16, 0.007, 4, 24, Math.PI * 0.55),
          gold,
          [0, 0.02, 0],
          [0, (i / 8) * Math.PI, Math.PI / 2],
        ),
      );
    head.add(ring(0.03, 0.163, 0.014, gold));
    head.add(mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.012, 40), black, [0, 0.03, 0.02], [0.08, 0, 0]));
    head.add(mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.22, 10), gold, [0, 0.27, 0]));
    head.add(mesh(new THREE.SphereGeometry(0.03, 12, 10), gold, [0, 0.39, 0], [0, 0, 0], [1, 1.4, 1]));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      head.add(
        mesh(
          new THREE.CapsuleGeometry(0.008, 0.12, 3, 4),
          M("#b0202a", { rough: 0.9 }),
          [Math.sin(a) * 0.03, 0.17, Math.cos(a) * 0.03],
          [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6],
        ),
      );
    }
    const flap = new THREE.CylinderGeometry(0.17, 0.22, 0.2, 40, 1, true, Math.PI / 2 + 0.6, Math.PI * 1.5 - 1.2);
    head.add(mesh(flap, M("#16141a", { rough: 0.6, extra: DOUBLE }), [0, -0.08, -0.01], [0, -Math.PI * 0.25, 0]));
  } else if (s.headgear === "crown") {
    // 왕관: 띠 + 뾰족 장식(높이·색은 인물마다)
    const c = metal(s.crown ?? "#d4af37", 0.3);
    const tall = s.crownTall ?? 1;
    head.add(
      mesh(
        new THREE.CylinderGeometry(0.152, 0.148, 0.05, 48, 1, true),
        M(s.crown ?? "#d4af37", { metal: 0.9, rough: 0.3, extra: DOUBLE }),
        [0, 0.075, 0],
      ),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      head.add(
        mesh(
          new THREE.ConeGeometry(0.022, 0.08 * tall, 4),
          c,
          [Math.sin(a) * 0.15, 0.13 + 0.02 * (tall - 1), Math.cos(a) * 0.15],
          [0, a, 0],
        ),
      );
    }
    if (s.crownGem)
      head.add(
        mesh(new THREE.SphereGeometry(0.02, 12, 8), glow(s.crownGem, 0.9), [0, 0.08, 0.155], [0, 0, 0], [1, 1, 0.5]),
      );
    if (tall > 1.5) head.add(mesh(new THREE.ConeGeometry(0.1, 0.2, 24), c, [0, 0.2, 0]));
  } else if (s.headgear === "lion") {
    // 네메아 사자 가죽: 머리 위·뒤를 덮고 윗턱이 이마에 걸침, 앞발은 가슴에서 묶음
    const pelt = M("#a8823f", { rough: 0.95, bumpScale: 2.2 });
    head.add(mesh(new THREE.SphereGeometry(0.168, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), pelt, [0, 0.01, -0.012]));
    head.add(mesh(new THREE.SphereGeometry(0.1, 20, 12), pelt, [0, 0.1, 0.1], [0, 0, 0], [1, 0.55, 1]));
    head.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), M("#2a1a12"), [0, 0.1, 0.2]));
    for (const x of [-0.05, 0.05])
      head.add(mesh(new THREE.ConeGeometry(0.008, 0.035, 6), M("#efe8dc"), [x, 0.065, 0.17], [Math.PI, 0, 0]));
    for (const x of [-0.11, 0.11])
      head.add(mesh(new THREE.SphereGeometry(0.035, 12, 8), pelt, [x, 0.16, 0.02], [0, 0, 0], [1, 1, 0.5]));
    const mane = new THREE.LatheGeometry(
      V2([
        [0.17, 0.05],
        [0.2, -0.05],
        [0.24, -0.2],
        [0.28, -0.32],
      ]),
      48,
      Math.PI / 2 + 0.5,
      Math.PI - 1.0,
    );
    folds(mane, 0.05, 18, 0.05, -0.32);
    head.add(mesh(mane, M("#8a6530", { rough: 1, bumpScale: 2.5, extra: DOUBLE })));
    for (const x of [-1, 1]) {
      const paw = mesh(
        new THREE.CapsuleGeometry(0.035, 0.26, 4, 10),
        pelt,
        [x * 0.11, -0.25, 0.17],
        [0.35, 0, x * -0.9],
      );
      head.add(paw);
    }
    head.add(mesh(new THREE.SphereGeometry(0.04, 12, 10), pelt, [0, -0.33, 0.215]));
  } else if (s.headgear === "crescent") {
    head.add(
      mesh(
        new THREE.TorusGeometry(0.143, 0.007, 6, 48),
        metal("#dfe4ea", 0.25),
        [0, 0.06, 0],
        [Math.PI / 2 - 0.15, 0, 0],
      ),
    );
    head.add(
      mesh(
        new THREE.TorusGeometry(0.045, 0.012, 8, 32, Math.PI * 1.3),
        glow("#e8eef8", 0.7),
        [0, 0.15, 0.1],
        [-0.2, 0, Math.PI * 1.35],
      ),
    );
  } else if (s.headgear === "horns") {
    head.add(
      mesh(new THREE.TorusGeometry(0.143, 0.01, 6, 48), metal("#b8a24a"), [0, 0.06, 0], [Math.PI / 2 - 0.15, 0, 0]),
    );
    for (const x of [-1, 1]) {
      const horn = new THREE.Group();
      horn.position.set(x * 0.1, 0.1, 0.05);
      horn.rotation.set(0.3, 0, x * -0.4);
      for (let i = 0; i < 6; i++)
        horn.add(
          mesh(
            new THREE.CylinderGeometry(0.014 - i * 0.002, 0.016 - i * 0.002, 0.04, 10),
            metal("#2d6b3a", 0.4),
            [x * i * 0.012, i * 0.035, -i * i * 0.004],
            [-i * 0.12, 0, x * -i * 0.1],
          ),
        );
      head.add(horn);
    }
  } else if (s.headgear === "flowers") {
    const leaf = M("#4f7a3a", { rough: 0.7 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const p = [Math.sin(a) * 0.15, 0.07 + Math.sin(a * 2) * 0.008, Math.cos(a) * 0.15];
      head.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), leaf, p, [0, a, 0.5], [0.5, 0.4, 1.4]));
      if (i % 2 === 0)
        head.add(
          mesh(new THREE.SphereGeometry(0.024, 12, 8), M(["#e8a0b0", "#f2e6c8", "#e7c25a"][i % 3], { rough: 0.6 }), [
            p[0] * 1.04,
            p[1] + 0.01,
            p[2] * 1.04,
          ]),
        );
    }
  }

  const sleeve = s.robe ? cloth : M(s.sleeve ?? s.tunic ?? s.cloth, { rough: 0.85, bumpScale: s.mail ? 1.6 : 0.35 });
  const R = arm(-1, sleeve, skin, s);
  const L = arm(1, sleeve, skin, s);
  g.add(R.shoulder, L.shoulder);
  return { group: g, R, L };
}

/** 손에 든 무구에 맞춰 팔 자세를 바꿉니다. */
function pose(fig) {
  const { R, L } = fig.body;
  const form = fig.arm ? ARMS[fig.arm].form : null;
  const set = (a, side, sx, sz, ex) => {
    a.shoulder.rotation.set(sx, 0, side * sz);
    a.elbow.rotation.set(ex, 0, 0);
  };
  set(R, -1, 0.05, 0.12, -0.25);
  set(L, 1, 0.05, 0.12, -0.25);
  if (!form) return;
  if (form === "shield") set(L, 1, -0.5, 0.22, -1.25);
  else if (form === "bow") {
    set(L, 1, -1.35, 0.05, -0.1);
    set(R, -1, -1.1, -0.2, -1.6);
  } else if (form === "spear" || form === "staff") set(R, -1, -0.15, 0.25, -1.45);
  else set(R, -1, -0.45, 0.2, -1.2);
}

/* ---------- 불사조 ---------- */
function phoenix() {
  // 날개를 위로 펼친 불새: 몸은 빛나고, 꼬리깃이 받침까지 불길처럼 흘러내림
  const g = new THREE.Group();
  const hot = glow("#fff1b0", 2.2);
  const mid = glow("#ffb02e", 1.8);
  const deep = glow("#e8461a", 1.6);
  const blood = glow("#b81e12", 1.2);
  g.add(mesh(new THREE.SphereGeometry(0.22, 24, 18), mid, [0, 1.55, 0], [0.2, 0, 0], [0.8, 1.3, 0.9]));
  g.add(mesh(new THREE.SphereGeometry(0.16, 20, 14), hot, [0, 1.62, 0.09], [0, 0, 0], [0.8, 1.1, 0.7]));
  const neck = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.75, 0.05),
    new THREE.Vector3(0.02, 2.0, 0.1),
    new THREE.Vector3(0.06, 2.22, 0.06),
    new THREE.Vector3(0.0, 2.38, 0.1),
  ]);
  g.add(mesh(new THREE.TubeGeometry(neck, 24, 0.07, 12), mid));
  const head = new THREE.Group();
  head.position.set(0, 2.42, 0.12);
  head.add(mesh(new THREE.SphereGeometry(0.075, 16, 12), hot, [0, 0, 0], [0, 0, 0], [0.9, 1, 1.2]));
  head.add(
    mesh(new THREE.ConeGeometry(0.03, 0.12, 10), metal("#ffd56a", 0.3), [0, -0.02, 0.11], [Math.PI / 2 + 0.4, 0, 0]),
  );
  for (const x of [-0.035, 0.035])
    head.add(mesh(new THREE.SphereGeometry(0.012, 8, 6), glow("#ffffff", 2.5), [x, 0.02, 0.06]));
  for (let i = 0; i < 5; i++)
    head.add(
      mesh(
        new THREE.ConeGeometry(0.018, 0.22 - i * 0.02, 6),
        i % 2 ? mid : hot,
        [(i - 2) * 0.02, 0.1, -0.04 - i * 0.01],
        [-0.6 - i * 0.12, 0, (i - 2) * 0.15],
      ),
    );
  g.add(head);
  const feather = (len, w, mat, bend = 0.15) => {
    const geo = new THREE.ConeGeometry(w, len, 5, 8);
    geo.scale(1, 1, 0.22);
    geo.translate(0, len / 2, 0);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / len;
      p.setZ(k, p.getZ(k) - t * t * bend * len);
    }
    geo.computeVertexNormals();
    return mesh(geo, mat);
  };
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.15, 1.75, -0.02);
    wing.rotation.set(-0.15, side * 0.35, 0);
    for (let i = 0; i < 11; i++) {
      const f = feather(1.15 - i * 0.05, 0.07, [hot, mid, mid, deep][i % 4], 0.12);
      f.rotation.z = -side * (0.25 + i * 0.13);
      f.position.set(side * i * 0.03, -i * 0.02, -i * 0.004);
      wing.add(f);
    }
    for (let i = 0; i < 7; i++) {
      const f = feather(0.55, 0.06, i % 2 ? mid : hot, 0.1);
      f.rotation.z = -side * (0.5 + i * 0.18);
      f.position.set(side * 0.04, 0.02, 0.04);
      wing.add(f);
    }
    g.add(wing);
  }
  for (let i = 0; i < 13; i++) {
    const x0 = (i - 6) * 0.035;
    const spread = (i - 6) * 0.07;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x0, 1.45, -0.02),
      new THREE.Vector3(x0 + spread * 0.4, 1.0, 0.05 + Math.sin(i) * 0.05),
      new THREE.Vector3(x0 + spread * 0.8, 0.5, 0.02 + Math.cos(i) * 0.08),
      new THREE.Vector3(x0 + spread + Math.sin(i * 1.7) * 0.12, 0.08, Math.sin(i * 2.3) * 0.15),
      new THREE.Vector3(x0 + spread * 1.3 + Math.sin(i * 1.7) * 0.2, 0.2, Math.sin(i * 2.3) * 0.2 + 0.1),
    ]);
    const tube = new THREE.TubeGeometry(curve, 40, 0.035, 6);
    const tp = tube.attributes.position;
    for (let k = 0; k < tp.count; k++) {
      const t = Math.floor(k / 7) / 40;
      const c = curve.getPointAt(Math.min(1, t));
      const w = (1 - t * 0.85) * (1 + 0.6 * Math.sin(t * Math.PI));
      tp.setXYZ(
        k,
        c.x + (tp.getX(k) - c.x) * w * 1.4,
        c.y + (tp.getY(k) - c.y) * w,
        c.z + (tp.getZ(k) - c.z) * w * 0.4,
      );
    }
    tube.computeVertexNormals();
    g.add(mesh(tube, [hot, mid, deep, blood, mid][i % 5]));
  }
  const rnd = mulberry(7);
  for (let i = 0; i < 40; i++)
    g.add(
      mesh(new THREE.SphereGeometry(0.008 + rnd() * 0.01, 6, 4), glow("#ffcf6a", 3), [
        (rnd() - 0.5) * 1.6,
        0.3 + rnd() * 2.2,
        (rnd() - 0.5) * 0.8,
      ]),
    );
  const light = new THREE.PointLight("#ff8a2a", 6, 6, 1.6);
  light.position.set(0, 1.6, 0.4);
  g.add(light);
  return g;
}

/* ---------- 히드라 ---------- */
function hydra() {
  const g = new THREE.Group();
  const scale = M("#3f6b45", { rough: 0.4, bumpScale: 2.2, extra: { bumpMap: stoneGrain } });
  const belly = M("#b9a86a", { rough: 0.7, bumpScale: 0.8 });
  const spine = M("#7a2e22", { rough: 0.5 });
  g.add(mesh(new THREE.SphereGeometry(0.55, 40, 24), scale, [0, 0.4, -0.1], [0, 0, 0], [1.15, 0.65, 1]));
  for (let i = 0; i < 7; i++)
    g.add(
      mesh(
        new THREE.TorusGeometry(0.36 - Math.abs(i - 3) * 0.04, 0.03, 8, 32, Math.PI),
        belly,
        [0, 0.14 + i * 0.02, 0.2 - i * 0.08],
        [0, 0, Math.PI],
        [1.2, 0.5, 1],
      ),
    );
  for (let i = 0; i < 9; i++)
    g.add(
      mesh(
        new THREE.ConeGeometry(0.04, 0.16 - Math.abs(i - 4) * 0.012, 6),
        spine,
        [0, 0.76 - Math.abs(i - 4) * 0.025, 0.2 - i * 0.1],
        [-0.4, 0, 0],
      ),
    );
  const tail = new THREE.CatmullRomCurve3(
    [
      [0, 0.3, -0.6],
      [0.4, 0.15, -1.0],
      [0.9, 0.1, -0.8],
      [1.05, 0.08, -0.35],
      [0.95, 0.07, -0.1],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const tailGeo = new THREE.TubeGeometry(tail, 60, 0.12, 14);
  const p = tailGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 15) / 60;
    const c = tail.getPointAt(Math.min(1, t));
    const k = 1 - t * 0.85;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
  }
  tailGeo.computeVertexNormals();
  g.add(mesh(tailGeo, scale));
  for (const [x, z] of [
    [-0.45, 0.25],
    [0.45, 0.25],
    [-0.45, -0.35],
    [0.45, -0.35],
  ]) {
    g.add(mesh(new THREE.CapsuleGeometry(0.1, 0.18, 6, 12), scale, [x, 0.2, z], [0, 0, x * 0.5]));
    for (let c = -1; c <= 1; c++)
      g.add(
        mesh(
          new THREE.ConeGeometry(0.02, 0.08, 6),
          M("#e8dcc0"),
          [x * 1.15 + c * 0.04, 0.03, z + 0.08],
          [Math.PI / 2 + 0.6, 0, 0],
        ),
      );
  }
  const necks = [
    [-0.75, 1.25, 0.35],
    [-0.38, 1.6, 0.4],
    [0, 1.85, 0.42],
    [0.38, 1.6, 0.4],
    [0.75, 1.25, 0.35],
  ];
  necks.forEach(([x, y, z], i) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x * 0.3, 0.55, 0.05),
      new THREE.Vector3(x * 0.8, (y + 0.55) / 2, -0.2 + Math.sin(i * 2) * 0.12),
      new THREE.Vector3(x * 0.95, y - 0.15, z - 0.05),
      new THREE.Vector3(x, y, z - 0.12),
    ]);
    g.add(mesh(new THREE.TubeGeometry(curve, 50, 0.085, 14), scale));
    for (let k = 1; k < 8; k++) {
      const pt = curve.getPointAt(k / 8);
      g.add(mesh(new THREE.ConeGeometry(0.025, 0.08, 5), spine, [pt.x, pt.y + 0.06, pt.z - 0.05], [-0.6, 0, 0]));
    }
    const head = new THREE.Group();
    head.position.set(x, y, z);
    head.rotation.set(0.25, -x * 0.5, 0);
    head.add(mesh(new THREE.SphereGeometry(0.12, 22, 14), scale, [0, 0, 0], [0, 0, 0], [0.9, 0.75, 1.2]));
    head.add(mesh(new THREE.ConeGeometry(0.085, 0.22, 16), scale, [0, 0.015, 0.18], [Math.PI / 2, 0, 0], [1, 1, 0.5]));
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.04, 0.06);
    jaw.rotation.x = 0.45;
    jaw.add(mesh(new THREE.ConeGeometry(0.07, 0.2, 16), belly, [0, -0.01, 0.1], [Math.PI / 2, 0, 0], [1, 1, 0.4]));
    head.add(jaw);
    head.add(
      mesh(
        new THREE.SphereGeometry(0.06, 12, 10),
        M("#5a1414", { rough: 0.3 }),
        [0, -0.04, 0.12],
        [0, 0, 0],
        [1, 0.4, 1.4],
      ),
    );
    for (const tx of [-0.035, 0.035])
      for (let k = 0; k < 3; k++)
        head.add(
          mesh(
            new THREE.ConeGeometry(0.007, 0.04, 4),
            M("#efe6cc", { bump: false }),
            [tx * (1 - k * 0.2), -0.01, 0.08 + k * 0.05],
            [Math.PI, 0, 0],
          ),
        );
    head.add(
      mesh(new THREE.CapsuleGeometry(0.006, 0.1, 4, 6), M("#b03040"), [0, -0.05, 0.3], [Math.PI / 2 + 0.3, 0, 0]),
    );
    for (const ex of [-0.058, 0.058]) {
      head.add(mesh(new THREE.SphereGeometry(0.02, 10, 8), glow("#ff8a1f", 2), [ex, 0.045, 0.09]));
      head.add(mesh(new THREE.BoxGeometry(0.05, 0.012, 0.02), scale, [ex, 0.07, 0.09], [0, 0, -ex * 6]));
    }
    for (const hx of [-0.05, 0.05])
      head.add(mesh(new THREE.ConeGeometry(0.018, 0.14, 6), belly, [hx, 0.09, -0.06], [-0.9, 0, -hx * 2]));
    g.add(head);
  });
  return g;
}

/* ---------- 자료 ---------- */
const ARMS = {
  mjolnir: { name: "묠니르", form: "hammer", owner: "thor", mod: { atk: 2, note: "주변 1칸 모두 타격" } },
  keraunos: { name: "케라우노스", form: "bolt", owner: "zeus", mod: { atk: 3, range: 3, note: "직선 3칸 관통" } },
  gungnir: { name: "궁니르", form: "spear", owner: "odin", mod: { atk: 2, range: 1, note: "방어 무시" } },
  aegis: { name: "아이기스", form: "shield", owner: "athena", mod: { def: 4, note: "인접한 적 약화 1" } },
  was: { name: "와스 홀", form: "staff", owner: "anubis", mod: { move: 1, note: "턴마다 행동력 +1" } },
  hwando: { name: "환도", form: "hwando", owner: "chiyou", mod: { atk: 3, note: "명중하면 약화 1" } },
  excalibur: { name: "엑스칼리버", form: "sword", owner: "arthur", mod: { atk: 3, note: "모든 인접한 적" } },
  gandiva: { name: "간디바", form: "bow", owner: "arjuna", mod: { atk: 1, range: 4, note: "3번 나눠 쏨" } },
  trident: {
    name: "트리아이나",
    form: "spear",
    owner: "poseidon",
    mod: { atk: 2, range: 1, note: "물 칸에서 이동 +2" },
  },
  bident: { name: "바이덴트", form: "spear", owner: "hades", mod: { atk: 2, note: "명중하면 침식 1" } },
  silverbow: { name: "은활", form: "bow", owner: "artemis", mod: { atk: 1, range: 4, note: "숲에서 사거리 +1" } },
};
const PARTNERS = {
  ravens: {
    name: "후긴과 무닌",
    owner: "odin",
    note: "정찰: 시야 +2, 적 약화 1",
    build: () => {
      const g = new THREE.Group();
      const a = raven();
      a.position.set(-0.32, 1.64, -0.02);
      a.rotation.y = 0.5;
      const b = raven();
      b.position.set(0.32, 1.64, -0.02);
      b.rotation.y = -0.5;
      g.add(a, b);
      return g;
    },
  },
  cerberus: {
    name: "케르베로스",
    owner: "hades",
    note: "수호: 옆 칸에 서서 방어 5",
    build: () => {
      const g = hound();
      g.position.set(0.46, 0, 0.22);
      g.rotation.y = -0.3;
      return g;
    },
  },
};

const FIGS = [
  {
    id: "thor",
    name: "토르",
    en: "Thor",
    line: "북유럽 · 戰 전투",
    terrain: "grass",
    stat: { hp: 14, atk: 4, def: 2, move: 3, range: 1 },
    ring: "#7fa6c9",
    arm: "mjolnir",
    spec: {
      cloth: "#6e2a22",
      tunic: "#4b5560",
      mail: true,
      armor: "#7f8790",
      cape: "#9b2a22",
      capeLining: "#3a1512",
      legs: "#3b3027",
      beard: "#b5491f",
      braids: true,
      hair: "#b5491f",
      longHair: 0.12,
      headgear: "winged",
      trim: "#a77b3a",
      bracers: "leather",
      belt: "#4a2e1f",
      beltKnot: true,
      gloves: "#4a2e1f",
      bootCuff: "#8a7a62",
      fur: "#6b5a48",
    },
  },
  {
    id: "zeus",
    name: "제우스",
    en: "Zeus",
    line: "그리스 · 天 하늘",
    terrain: "ruin",
    stat: { hp: 13, atk: 3, def: 2, move: 3, range: 2 },
    ring: "#e2c06a",
    arm: "keraunos",
    spec: {
      robe: true,
      cloth: "#efe9dc",
      hemBand: "#2d4f8c",
      cape: "#2d4f8c",
      capeLining: "#d4af37",
      sash: "#2d4f8c",
      beard: "#e8e4dc",
      beardLong: true,
      hair: "#e8e4dc",
      longHair: 0.14,
      headgear: "laurel",
      trim: "#d4af37",
      bareArms: true,
      armband: "#d4af37",
      wristband: "#d4af37",
      eyes: "#4a6fa5",
    },
  },
  {
    id: "athena",
    name: "아테나",
    en: "Athena",
    line: "그리스 · 守 수호",
    terrain: "ruin",
    stat: { hp: 12, atk: 3, def: 3, move: 3, range: 1 },
    ring: "#e2c06a",
    arm: "aegis",
    spec: {
      robe: true,
      cloth: "#d8cbb0",
      hemBand: "#7a2430",
      armor: "#b8863b",
      gorgon: true,
      pteruges: "#7a2430",
      cape: "#7a2430",
      capeLining: "#e2c06a",
      hair: "#2a1d16",
      longHair: 0.18,
      headgear: "crest",
      skin: "#e0b48c",
      bareArms: true,
      wristband: "#b8863b",
      eyes: "#6b7f8a",
    },
  },
  {
    id: "odin",
    name: "오딘",
    en: "Odin",
    line: "북유럽 · 天 하늘 · 智 지혜",
    terrain: "grass",
    stat: { hp: 12, atk: 3, def: 1, move: 3, range: 1 },
    ring: "#7fa6c9",
    arm: "gungnir",
    partner: "ravens",
    spec: {
      robe: true,
      cloth: "#33384a",
      hemBand: "#9aa3b0",
      cape: "#22252f",
      capeLining: "#5a3a2a",
      beard: "#9a9a98",
      beardLong: true,
      braids: true,
      hair: "#9a9a98",
      longHair: 0.16,
      headgear: "hat",
      eyepatch: true,
      fur: "#4a4038",
      trim: "#9aa3b0",
      belt: "#3a2a1e",
      bracers: "leather",
    },
  },
  {
    id: "anubis",
    name: "아누비스",
    en: "Anubis",
    line: "이집트 · 死 죽음",
    terrain: "sand",
    stat: { hp: 11, atk: 3, def: 1, move: 4, range: 1 },
    ring: "#3aa5a0",
    arm: "was",
    spec: {
      cloth: "#efe9d8",
      pleats: true,
      hemBand: "#d4af37",
      tunic: "#1d1d22",
      skin: "#2a2420",
      boots: "#c9a24a",
      sandals: true,
      headKind: "jackal",
      usekh: true,
      trim: "#c9a24a",
      bareArms: true,
      armband: "#d4af37",
      wristband: "#d4af37",
    },
  },
  {
    id: "hades",
    name: "하데스",
    en: "Hades",
    line: "그리스 · 死 죽음",
    terrain: "ruin",
    stat: { hp: 13, atk: 3, def: 2, move: 3, range: 1 },
    ring: "#e2c06a",
    arm: "bident",
    partner: "cerberus",
    spec: {
      robe: true,
      cloth: "#1f1b24",
      hemBand: "#5a2a6a",
      cape: "#2a1830",
      capeLining: "#6a2a2a",
      beard: "#1a1a1e",
      beardLong: true,
      hair: "#1a1a1e",
      longHair: 0.14,
      headgear: "crown",
      crown: "#6e6a72",
      crownGem: "#8a3ab0",
      trim: "#8a8090",
      skin: "#c9b2a0",
      eyes: "#4a3a5a",
      fur: "#2a2228",
    },
  },
  {
    id: "poseidon",
    name: "포세이돈",
    en: "Poseidon",
    line: "그리스 · 戰 전투",
    terrain: "ruin",
    stat: { hp: 13, atk: 4, def: 2, move: 3, range: 1 },
    ring: "#e2c06a",
    arm: "trident",
    spec: {
      robe: true,
      cloth: "#d9e4e2",
      hemBand: "#1f6b6a",
      cape: "#1f6b6a",
      capeLining: "#c9b06a",
      sash: "#1f6b6a",
      beard: "#3a5a6a",
      beardLong: true,
      hair: "#3a5a6a",
      longHair: 0.16,
      headgear: "crown",
      crown: "#c9a24a",
      trim: "#c9a24a",
      bareArms: true,
      armband: "#c9a24a",
      wristband: "#c9a24a",
      eyes: "#2f7a7a",
    },
  },
  {
    id: "artemis",
    name: "아르테미스",
    en: "Artemis",
    line: "그리스 · 生 생명",
    terrain: "grass",
    stat: { hp: 11, atk: 3, def: 2, move: 4, range: 3 },
    ring: "#e2c06a",
    arm: "silverbow",
    spec: {
      cloth: "#cfd6c4",
      pleats: true,
      hemBand: "#5a6e4a",
      tunic: "#cfd6c4",
      cape: "#5a6e4a",
      capeLining: "#cfd6c4",
      hair: "#5a3a22",
      longHair: 0.2,
      headgear: "crescent",
      skin: "#e0b48c",
      trim: "#c0c6cc",
      bareArms: true,
      wristband: "#c0c6cc",
      boots: "#6a4a2a",
      bootCuff: "#8a7a62",
      eyes: "#5a7a5a",
      fur: "#7a6a52",
    },
  },
  {
    id: "heracles",
    name: "헤라클레스",
    en: "Heracles",
    line: "그리스 · 戰 전투",
    terrain: "sand",
    stat: { hp: 15, atk: 4, def: 2, move: 3, range: 1 },
    ring: "#e2c06a",
    arm: "mjolnir",
    spec: {
      cloth: "#8a5a3a",
      tunic: "#8a5a3a",
      headgear: "lion",
      beard: "#3a2418",
      hair: "#3a2418",
      skin: "#c48a5a",
      trim: "#a87a3a",
      bareArms: true,
      wristband: "#6a4a2a",
      belt: "#4a2e1f",
      legs: "#c48a5a",
      sandals: true,
      boots: "#5a3a22",
      cape: "#a8823f",
      capeLining: "#6a4a2a",
      fur: "#8a6530",
    },
  },
  {
    id: "horus",
    name: "호루스",
    en: "Horus",
    line: "이집트 · 天 하늘",
    terrain: "sand",
    stat: { hp: 12, atk: 3, def: 2, move: 4, range: 1 },
    ring: "#3aa5a0",
    arm: "was",
    spec: {
      cloth: "#efe9d8",
      pleats: true,
      hemBand: "#d4af37",
      tunic: "#efe9d8",
      skin: "#a8734a",
      boots: "#c9a24a",
      sandals: true,
      headKind: "falcon",
      usekh: true,
      trim: "#c9a24a",
      bareArms: true,
      armband: "#d4af37",
      wristband: "#d4af37",
    },
  },
  {
    id: "arjuna",
    name: "아르주나",
    en: "Arjuna",
    line: "인도 · 戰 전투",
    terrain: "sand",
    stat: { hp: 12, atk: 3, def: 2, move: 3, range: 3 },
    ring: "#d98a3a",
    arm: "gandiva",
    spec: {
      cloth: "#e8b84a",
      pleats: true,
      hemBand: "#a8322a",
      tunic: "#a8322a",
      skin: "#a8724a",
      hair: "#141018",
      longHair: 0.16,
      headgear: "crown",
      crown: "#d4af37",
      crownTall: 2,
      crownGem: "#2a8a5a",
      trim: "#d4af37",
      bareArms: true,
      armband: "#d4af37",
      wristband: "#d4af37",
      sash: "#a8322a",
      sandals: true,
      boots: "#6a4a2a",
      collar: "#d4af37",
      eyes: "#2a1a12",
    },
  },
  {
    id: "arthur",
    name: "아서 왕",
    en: "King Arthur",
    line: "켈트 · 守 수호",
    terrain: "grass",
    stat: { hp: 13, atk: 3, def: 3, move: 3, range: 1 },
    ring: "#6aa56a",
    arm: "excalibur",
    spec: {
      robe: true,
      cloth: "#24306e",
      hemBand: "#e8e4dc",
      tunic: "#24306e",
      sleeve: "#24306e",
      armor: "#d9dee4",
      hair: "#e6c25a",
      hairStyle: "spiky",
      trim: "#c9c9c9",
      straps: true,
      belt: "#6a4126",
      gloves: "#3a3a40",
      eyes: "#2f9a6a",
      skin: "#f0caa8",
    },
  },
  {
    id: "ryushin",
    name: "유신",
    en: "Ryushin",
    line: "히든 · 死 죽음",
    terrain: "ruin",
    stat: { hp: 12, atk: 4, def: 1, move: 4, range: 1 },
    ring: "#a8202a",
    spec: {
      robe: true,
      cloth: "#1b1a1e",
      hemBand: "#1b1a1e",
      tunic: "#1b1a1e",
      sleeve: "#1b1a1e",
      hanbok: true,
      wideSleeves: true,
      hair: "#0c0b0e",
      hairStyle: "veil",
      longHair: 0.34,
      eyesClosed: true,
      skin: "#f1e6dc",
      trim: "#2a282e",
      belt: "#1b1a1e",
      boots: "#141216",
      tatteredCape: "#0b0a0d",
      tatteredLining: "#18161b",
      pose: "hip",
    },
  },
  {
    id: "chiyou",
    name: "치우",
    en: "Chiyou",
    line: "동이 · 戰 전투",
    terrain: "ruin",
    stat: { hp: 15, atk: 4, def: 3, move: 3, range: 1 },
    ring: "#c9962e",
    arm: "hwando",
    offhand: "dokkaebi",
    spec: {
      robe: true,
      cloth: "#8e1f22",
      hemBand: "#16141a",
      tunic: "#8e1f22",
      sleeve: "#8e1f22",
      armor: "#c9962e",
      studs: "#e0b84a",
      furTrim: "#eadfcc",
      sashTails: "#c8283a",
      headgear: "joseon",
      cape: "#141218",
      capeLining: "#6e1a1e",
      quiver: true,
      trim: "#d4af37",
      gloves: "#1e1a1a",
      bracers: "metal",
      boots: "#2a2024",
      skin: "#c99a74",
      eyes: "#2a1a12",
    },
  },
  {
    id: "phoenix",
    name: "불사조의 군주",
    en: "Lord of the Phoenix",
    line: "괴물 · 生 생명 · 불",
    monster: true,
    build: "phoenix",
    terrain: "sand",
    stat: { hp: 26, atk: 4, def: 1, move: 4, range: 2 },
    ring: "#ff7a1a",
  },
  {
    id: "hydra",
    name: "레르나의 히드라",
    en: "Lernaean Hydra",
    line: "괴물 · 그리스",
    monster: true,
    terrain: "sand",
    stat: { hp: 30, atk: 3, def: 2, move: 2, range: 1 },
    ring: "#6b2a2a",
  },
];

/* ---------- 판 ---------- */
const HEX = 1.15;
const tileMats = ["#2e2a2f", "#28242a", "#25212a"].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, bumpMap: stoneGrain, bumpScale: 1.4 }),
);
for (let q = -7; q <= 7; q++)
  for (let r = -4; r <= 4; r++) {
    const x = HEX * 1.5 * q;
    const z = HEX * Math.sqrt(3) * (r + (q & 1 ? 0.5 : 0));
    if (Math.hypot(x, z) > 13) continue;
    const t = new THREE.Mesh(
      new THREE.CylinderGeometry(HEX * 0.96, HEX * 0.96, 0.12, 6),
      tileMats[Math.abs(q * 3 + r) % 3],
    );
    t.rotation.y = Math.PI / 6;
    t.position.set(x, -0.06 - (Math.abs(q + r * 2) % 3) * 0.01, z);
    t.receiveShadow = true;
    scene.add(t);
  }

const SLOTS = [-7, -3.45, 0, 3.45, 6.9];
FIGS.forEach((f, i) => {
  const root = new THREE.Group();
  if (f.monster) {
    root.position.set(f.build === "phoenix" ? -6.2 : 0, 0, f.build === "phoenix" ? -5.2 : -3.98);
    root.add(plinth(1.05, f.ring, f.name, f.terrain));
    const body = f.build === "phoenix" ? phoenix() : hydra();
    body.position.y = 0.13;
    root.add(body);
  } else {
    const j = FIGS.slice(6, i).filter((x) => !x.monster).length;
    if (i < 5) root.position.set(SLOTS[i], 0, i % 2 ? 1.0 : 0);
    else root.position.set(SLOTS[j % 5], 0, 4.0 + Math.floor(j / 5) * 3.0 + (j % 2 ? 0.6 : 0));
    root.add(plinth(0.55, f.ring, f.name, f.terrain));
    const body = humanoid(f.spec);
    body.group.position.y = 0.13;
    root.add(body.group);
    f.body = body;
    f.mount = body.group;
    f.resonanceRing = mesh(
      new THREE.TorusGeometry(0.6, 0.016, 8, 64),
      glow("#f0c674", 2),
      [0, 0.07, 0],
      [Math.PI / 2, 0, 0],
    );
    root.add(f.resonanceRing);
  }
  root.rotation.y = f.monster ? 0 : -root.position.x * 0.03;
  f.root = root;
  scene.add(root);
  equip(f);
});

function equip(f) {
  if (f.monster) return;
  if (f.armObj) f.armObj.removeFromParent();
  if (f.partnerObj) f.partnerObj.removeFromParent();
  f.armObj = null;
  f.partnerObj = null;
  if (f.arm) {
    const def = ARMS[f.arm];
    f.armObj = WEAPONS[def.form]();
    (def.form === "shield" || def.form === "bow" ? f.body.L.hand : f.body.R.hand).add(f.armObj);
  }
  if (f.offhand) {
    f.offObj?.removeFromParent();
    f.offObj = WEAPONS[f.offhand]();
    f.body.L.hand.add(f.offObj);
  }
  if (f.partner) {
    f.partnerObj = PARTNERS[f.partner].build();
    f.mount.add(f.partnerObj);
  }
  pose(f);
  if (f.offhand) {
    f.body.L.shoulder.rotation.set(-0.35, 0, 0.28);
    f.body.L.elbow.rotation.set(-1.1, 0, 0);
  }
  if (f.spec.pose === "hip") {
    f.body.R.shoulder.rotation.set(0.1, 0, -0.75);
    f.body.R.elbow.rotation.set(-0.3, 0, 1.9);
  }
  f.resonanceRing.visible = Boolean(
    (f.arm && ARMS[f.arm].owner === f.id) || (f.partner && PARTNERS[f.partner].owner === f.id),
  );
  applyPaint();
}

/* ---------- 채색 / 레진 ---------- */
function applyPaint() {
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.userData.paint) o.material = painted ? o.userData.paint : resin;
  });
}

/* ---------- 화면 ---------- */
let selected = FIGS[0];
const figList = document.getElementById("figures");
const detail = document.getElementById("detail");

function statsOf(f) {
  const s = { ...f.stat };
  const notes = [];
  let resonance = "";
  if (f.arm) {
    const a = ARMS[f.arm];
    const mult = a.owner === f.id ? 1.5 : 1;
    for (const k of ["atk", "def", "move", "range"])
      if (a.mod[k]) s[k] += Math.ceil(a.mod[k] * (k === "range" || k === "move" ? 1 : mult));
    notes.push(`${a.name}: ${a.mod.note}`);
    if (mult > 1) resonance = `주인 공명: ${a.name}의 힘이 50% 커집니다`;
  }
  if (f.partner) notes.push(`${PARTNERS[f.partner].name}: ${PARTNERS[f.partner].note}`);
  if (f.partner && PARTNERS[f.partner].owner === f.id) resonance ||= `결속: ${PARTNERS[f.partner].name}`;
  return { s, notes, resonance };
}

function render() {
  figList.replaceChildren(
    ...FIGS.map((f) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = f.name;
      b.setAttribute("aria-pressed", String(f === selected));
      b.onclick = () => select(f);
      return b;
    }),
  );
  const f = selected;
  const { s, notes, resonance } = statsOf(f);
  const stat = (label, k) => `<div><b class="${s[k] > f.stat[k] ? "up" : ""}">${s[k]}</b><small>${label}</small></div>`;
  const buttons = (list, key, cur) =>
    [["none", "비우기"], ...Object.entries(list).map(([id, a]) => [id, a.name])]
      .map(
        ([id, n]) => `<button type="button" data-${key}="${id}" aria-pressed="${(cur ?? "none") === id}">${n}</button>`,
      )
      .join("");
  detail.innerHTML = `
    <p class="name">${f.name}</p>
    <p class="sub">${f.en} · ${f.line}</p>
    <div class="stats">${stat("체력", "hp")}${stat("공격", "atk")}${stat("방어", "def")}${stat("사거리", "range")}</div>
    <p class="resonance" role="status">${resonance}</p>
    ${
      f.monster
        ? `<p class="note">괴물은 무구를 들지 않습니다. 머리 5개가 각자 한 번씩 물고, 머리를 베면 두 개로 자라납니다(시안 규칙).</p>`
        : `<h2>무구 칸</h2><div class="row">${buttons(ARMS, "arm", f.arm)}</div>
           <h2 style="margin-top:12px">동반자 칸</h2><div class="row">${buttons(PARTNERS, "partner", f.partner)}</div>
           <p class="note">${notes.join("<br>") || "빈 손"}</p>`
    }
    <p class="note">수치와 효과는 시안용 임시 값입니다.</p>`;
  detail.querySelectorAll("[data-arm]").forEach(
    (b) =>
      (b.onclick = () => {
        f.arm = b.dataset.arm === "none" ? null : b.dataset.arm;
        equip(f);
        render();
      }),
  );
  detail.querySelectorAll("[data-partner]").forEach(
    (b) =>
      (b.onclick = () => {
        f.partner = b.dataset.partner === "none" ? null : b.dataset.partner;
        equip(f);
        render();
      }),
  );
}

const focus = { target: new THREE.Vector3(), cam: new THREE.Vector3(), t: 1 };
function select(f) {
  selected = f;
  const p = f.root.position;
  focus.target.set(p.x, 1.0, p.z);
  focus.cam.set(p.x + 0.7, f.monster ? 2.4 : 1.7, p.z + (f.monster ? 5.0 : 3.4));
  focus.t = 0;
  render();
}

document.getElementById("paint").onclick = (e) => {
  painted = !painted;
  e.currentTarget.setAttribute("aria-pressed", String(painted));
  applyPaint();
};
const spinBtn = document.getElementById("spin");
spinBtn.onclick = () => {
  controls.autoRotate = !controls.autoRotate;
  spinBtn.setAttribute("aria-pressed", String(controls.autoRotate));
};

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* 주소 옵션: ?fig=thor(초점) &clean=1(패널 숨김) &resin=1 &thor=excalibur,cerberus(장착) &close=1(더 가까이) */
const params = new URLSearchParams(location.search);
for (const [k, v] of params) {
  const f = FIGS.find((x) => x.id === k);
  if (f && !f.monster) {
    const [armId, partner] = v.split(",");
    if (armId) f.arm = armId === "none" ? null : armId;
    if (partner) f.partner = partner === "none" ? null : partner;
    equip(f);
  }
}
if (params.get("fig")) {
  select(FIGS.find((f) => f.id === params.get("fig")) ?? FIGS[0]);
  if (params.get("close")) {
    const ty = Number(params.get("y") ?? 1.85);
    const d = Number(params.get("d") ?? 0.3);
    focus.cam.sub(focus.target).multiplyScalar(d).add(focus.target);
    focus.cam.y += ty - focus.target.y;
    focus.target.y = ty;
  }
  if (params.get("az")) {
    const off = focus.cam.clone().sub(focus.target);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), (Number(params.get("az")) * Math.PI) / 180);
    focus.cam.copy(focus.target).add(off);
  }
  controls.target.copy(focus.target);
  camera.position.copy(focus.cam);
  focus.t = 1;
} else {
  controls.target.set(0, 0.6, 1.5);
  camera.position.set(0, 10, 21);
  render();
}
if (params.get("clean")) document.querySelectorAll(".panel").forEach((p) => (p.style.display = "none"));
if (params.get("resin")) document.getElementById("paint").click();

renderer.setAnimationLoop(() => {
  if (focus.t < 1) {
    focus.t = Math.min(1, focus.t + 0.015);
    controls.target.lerp(focus.target, 0.12);
    camera.position.lerp(focus.cam, 0.12);
  }
  controls.update();
  renderer.render(scene, camera);
});
window.__ready = true;
