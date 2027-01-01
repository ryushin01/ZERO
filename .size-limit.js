// 크기 예산(pnpm size). 빌드 결과물이 정한 크기를 넘으면 실패해, 모르는 사이에 무거워지는 것을 막습니다.
// 화면별 코드 분할 뒤에는 첫 화면이 한 파일이 아니므로, 빌드 매니페스트(dist/.vite/manifest.json)에서
// 진입 묶음과 그것이 정적으로 가져오는 묶음을 모두 모아 합친 크기를 잽니다. (다른 화면은 들어갈 때 받으므로 뺌)
import { existsSync, readdirSync, readFileSync } from "node:fs";

// 게임 빌드의 매니페스트 위치
const MANIFEST = "dist/.vite/manifest.json";

/**
 * @param {string} [manifestPath] 빌드 매니페스트 @param {string} [dir] 매니페스트의 파일 경로가 기대는 폴더
 */
// 문서의 진입 묶음과 그것이 정적으로 가져오는 묶음을 모읍니다.
// - manifestPath: 빌드 매니페스트 / dir: 매니페스트의 파일 경로가 기대는 폴더
// 매니페스트의 모양: { "원본 경로": { file: "결과 파일", isEntry?: true, imports?: ["원본 경로"], css?: ["CSS 파일"] } }
function firstScreen(manifestPath = MANIFEST, dir = "dist") {
  // 빌드를 하지 않았으면 무엇을 해야 하는지 알려 주고 멈춥니다.
  if (!existsSync(manifestPath)) throw new Error(`${manifestPath}가 없습니다. 먼저 pnpm build를 실행하세요.`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  // 진입 묶음: index.html이 직접 불러오는 파일(isEntry)
  const entry = Object.keys(manifest).find((key) => manifest[key].isEntry);
  // Set: 같은 값이 한 번만 들어가는 묶음. 같은 묶음을 두 번 세지 않으려고 씁니다.
  const chunks = new Set();
  const css = new Set();
  // 진입 묶음에서 시작해 정적 import(imports)를 따라가며 모읍니다. 자기 자신을 다시 부르는 재귀 함수입니다.
  // 동적 import(dynamicImports: 화면에 들어갈 때 받는 것)는 따라가지 않습니다.
  const walk = (key) => {
    // 이미 본 묶음이면 멈춥니다(서로 가져오는 묶음에서 끝없이 돌지 않게).
    if (chunks.has(key)) return;
    chunks.add(key);
    for (const file of manifest[key].css ?? []) css.add(`${dir}/${file}`);
    for (const next of manifest[key].imports ?? []) walk(next);
  };
  walk(entry);
  // 매니페스트의 열쇠(원본 경로)를 실제 결과 파일 경로로 바꿔 돌려줍니다.
  return { js: [...chunks].map((key) => `${dir}/${manifest[key].file}`), css: [...css] };
}

// 전장 3D 묶음: 전장에 처음 들어갈 때 받는 Babylon.js 장면과 그것이 정적으로 가져오는 묶음.
// 첫 화면과 판·듀얼 화면이 이미 받은 묶음은 빼고, Babylon 때문에 더 받는 몫만 잽니다.
function battleStage(scene = "widgets/battle-stage/ui/scene.js") {
  const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
  // start에서 정적 import를 따라 닿는 모든 묶음
  const reach = (start) => {
    const seen = new Set();
    const walk = (key) => {
      if (!key || seen.has(key)) return;
      seen.add(key);
      for (const next of manifest[key].imports ?? []) walk(next);
    };
    walk(start);
    return seen;
  };
  // 원본 경로가 part로 끝나는 묶음의 열쇠
  const find = (part) => Object.keys(manifest).find((key) => key.endsWith(part));
  const stage = find(scene);
  if (!stage) throw new Error(`3D 장면 묶음(${scene})을 찾지 못했습니다.`);
  // 전장에 들어가기 전에 이미 받은 묶음: 첫 화면, 판 화면, 듀얼 화면이 닿는 것 모두
  // filter(Boolean): 찾지 못한 것(undefined)을 뺌 / flatMap: 묶음마다의 목록을 한 목록으로 폄
  const loaded = new Set(
    [
      Object.keys(manifest).find((key) => manifest[key].isEntry),
      find("pages/run/index.js"),
      find("pages/duel/index.js"),
      find("pages/skirmish/index.js"),
    ]
      .filter(Boolean)
      .flatMap((key) => [...reach(key)]),
  );
  // 전장 장면이 닿는 묶음 가운데 아직 받지 않은 것만
  return [...reach(stage)].filter((key) => !loaded.has(key)).map((key) => `dist/${manifest[key].file}`);
}

// 육각 칸 모델(public/tiles/<지형>/*.glb): 3D 판에 들어갈 때 받는 파일 전부. 칸 모델이 없으면 빈 목록입니다.
const tiles = existsSync("dist/tiles")
  ? readdirSync("dist/tiles", { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(glb|gltf|bin|png|jpe?g|webp)$/i.test(file))
      .map((file) => `dist/tiles/${file}`)
  : [];

// 구조 분해: 돌려받은 객체에서 js와 css를 꺼냅니다.
const { js, css } = firstScreen();

// 운영 백오피스(/backoffice/)는 게임과 따로 빌드합니다(backoffice/vite.config.js). 게임 예산과 따로 잽니다.
const backoffice = firstScreen("dist/backoffice/.vite/manifest.json", "dist/backoffice");

// 3D 예산(전장 310·피규어 275 kB): glTF 로더를 더한 뒤 로더와 장면이 함께 쓰는 Babylon 모듈이 한 공유 묶음으로 합쳐져 각각 약 5~12 kB 늘었고,
// Babylon 9.39에서 다시 약 11 kB 늘어 2026-12-13에 올렸습니다(다음 3D 기능을 넣을 여유 약 20 kB 포함, 유신 결정).
// 쓰는 쪽별로 묶음을 나누는 설정(rolldown codeSplitting 그룹)은 시험해 보니 오히려 커져 쓰지 않습니다.
// (로더 자체는 모델이 있는 인물을 그릴 때만 받음. 묶음을 다시 나누려면 vite.config.js의 manualChunks가 필요해 보류)
// 예산 목록. gzip: 서버가 압축해 보낸 크기로 잽니다(실제로 내려받는 크기). limit을 넘으면 실패합니다.
export default [
  { name: "첫 화면 JS (진입 묶음과 함께 받는 묶음)", path: js, gzip: true, limit: "115 kB" },
  { name: "첫 화면 CSS", path: css, gzip: true, limit: "12 kB" },
  { name: "백오피스 JS (게임 데이터 묶음 포함)", path: backoffice.js, gzip: true, limit: "115 kB" },
  { name: "백오피스 CSS", path: backoffice.css, gzip: true, limit: "8 kB" },
  { name: "전장 3D JS (전장에 들어갈 때 받는 Babylon.js)", path: battleStage(), gzip: true, limit: "310 kB" },
  // 피규어 게임의 3D 판(육각 칸과 색 막대). 전장 배경과 Babylon 묶음을 함께 쓰지만, 따로 들어오면 이만큼 받습니다.
  {
    name: "피규어 게임 3D JS (판에 들어갈 때 받는 Babylon.js)",
    path: battleStage("widgets/battle-stage/ui/board-scene.js"),
    gzip: true,
    limit: "275 kB",
  },
  // 피규어 게임의 블랙홀 인트로: 인트로를 볼 때만 받는 장면 코드(입자를 만드는 일꾼은 따로).
  {
    name: "피규어 게임 인트로 JS (인트로를 볼 때 받음)",
    path: battleStage("pages/skirmish/lib/blackhole/scene.js"),
    gzip: true,
    limit: "145 kB",
  },
  // 서버가 glb를 압축해 보내지 않을 수 있으므로 압축하지 않은 파일 크기로 잽니다.
  ...(tiles.length
    ? [
        {
          name: "피규어 게임 육각 칸 모델 (판에 들어갈 때 받음)",
          path: tiles,
          gzip: false,
          brotli: false,
          limit: "1.5 MB",
        },
      ]
    : []),
];
