// 3D 모델 목록 만들기. public/models/<인물 slug>/, public/tiles/<지형>/, public/enemies/<괴물 id>/, public/arms/<무구 id>/ 폴더 안의 glTF 파일(.glb 또는 .gltf)을 찾아
// src/widgets/battle-stage/model/models.generated.js에 씁니다. 폴더를 넣으면 목록에 자동으로 들어갑니다.
// 사용: pnpm models (pnpm dev·pnpm build가 먼저 불러서, 직접 부르지 않아도 됩니다)
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// 모델 폴더와 결과 파일 위치(저장소 기준)
const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const MODELS_DIR = join(ROOT, "public/models");
export const TILES_DIR = join(ROOT, "public/tiles");
export const ENEMIES_DIR = join(ROOT, "public/enemies");
export const ARMS_DIR = join(ROOT, "public/arms");
export const OUTPUT = join(ROOT, "src/widgets/battle-stage/model/models.generated.js");

// 파일 이름 고르기: .glb(파일 하나로 끝)를 먼저, 없으면 .gltf(옆의 .bin·그림 파일과 함께 받음). 정렬해 늘 같은 결과가 나오게 합니다.
export function pickModel(files) {
  const sorted = files.toSorted();
  return sorted.find((file) => /\.glb$/i.test(file)) ?? sorted.find((file) => /\.gltf$/i.test(file)) ?? null;
}

// 폴더 이름(slug) → "폴더/파일" 목록. glTF가 없는 폴더는 뺍니다.
export function scanModels(dir = MODELS_DIR) {
  if (!existsSync(dir)) return {};
  const found = {};
  for (const entry of readdirSync(dir, { withFileTypes: true }).toSorted((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const file = pickModel(readdirSync(join(dir, entry.name)));
    if (file) found[entry.name] = `${entry.name}/${file}`;
  }
  return found;
}

// 결과 파일의 내용. tiles는 육각 칸 모델(지형 → 경로), enemies는 괴물 모델(괴물 id → 경로), arms는 무구 모델(무구 id → 경로)입니다.
export function render(models, tiles = {}, enemies = {}, arms = {}) {
  return `// 자동 생성 파일입니다. 직접 고치지 않고 public/models/<인물 slug>/, public/tiles/<지형>/, public/enemies/<괴물 id>/, public/arms/<무구 id>/ 에 glTF를 넣은 뒤 pnpm models를 실행합니다.
// 인물 slug → public/models/ 안의 파일 경로
export const GENERATED_MODELS = ${JSON.stringify(models, null, 2)};
// 지형 → public/tiles/ 안의 파일 경로
export const GENERATED_TILES = ${JSON.stringify(tiles, null, 2)};
// 괴물 id → public/enemies/ 안의 파일 경로
export const GENERATED_ENEMIES = ${JSON.stringify(enemies, null, 2)};
// 무구 id → public/arms/ 안의 파일 경로
export const GENERATED_ARMS = ${JSON.stringify(arms, null, 2)};
`;
}

// 직접 실행했을 때만 파일을 씁니다(테스트가 가져올 때는 쓰지 않음).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const models = scanModels();
  const tiles = scanModels(TILES_DIR);
  const enemies = scanModels(ENEMIES_DIR);
  const arms = scanModels(ARMS_DIR);
  writeFileSync(OUTPUT, render(models, tiles, enemies, arms));
  console.log(
    `models: 3D 모델 ${Object.keys(models).length}개, 육각 칸 ${Object.keys(tiles).length}종, 괴물 ${Object.keys(enemies).length}종, 무구 ${Object.keys(arms).length}점`,
  );
}
