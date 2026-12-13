/**
 * 피규어 게임의 3D 모델 목록. 인물 slug → `public/models/` 안의 파일 경로(glTF: `.glb` 또는 `.gltf`).
 * 목록은 `public/models/<인물 slug>/` 폴더에서 자동으로 만들어집니다(`pnpm models`, dev·build가 먼저 실행).
 * 폴더를 넣으면 그 인물이 모델로 바뀌고, 폴더가 없는 인물은 색 막대로 그립니다.
 *
 * 모델은 받침 위에 서도록 발이 원점(0, 0, 0)에 오고 위쪽이 +Y이면 됩니다. 크기는 그릴 때 인물의 키(종류)에 맞춰 줄이거나 늘립니다.
 */
import { GENERATED_ARMS, GENERATED_ENEMIES, GENERATED_MODELS, GENERATED_TILES } from "./models.generated.js";

export const FIGURE_MODELS = /** @type {Record<string, string>} */ (GENERATED_MODELS);

/**
 * 그 인물의 모델 주소(없으면 null)
 * @param {string | undefined} ref 인물 slug
 * @param {Record<string, string>} [models] 바꿔 넣을 목록(테스트용)
 */
export const modelUrl = (ref, models = FIGURE_MODELS) => (ref && models[ref] ? `/models/${models[ref]}` : null);

/**
 * 육각 칸 모델 목록. 지형 이름 → `public/tiles/` 안의 파일 경로. `public/tiles/<지형>/`에 glTF를 넣으면 그 지형의 칸이
 * 육각기둥 대신 모델로 바뀝니다(지형: plain, forest, water, high, wall, shrine, rift, lava, swamp, void, snare, spring).
 *
 * 모델은 바닥이 y = 0, 칸의 가운데가 원점이면 됩니다. 마주 보는 평평한 변 사이를 칸 간격에 맞추고, 꼭짓점 방향은 그릴 때 맞춥니다(`docs/assets.md`).
 */
export const TILE_MODELS = /** @type {Record<string, string>} */ (GENERATED_TILES);

/**
 * 그 지형의 칸 모델 주소(없으면 null)
 * @param {string} terrain 지형 이름 @param {Record<string, string>} [tiles] 바꿔 넣을 목록(테스트용)
 */
export const tileUrl = (terrain, tiles = TILE_MODELS) => (tiles[terrain] ? `/tiles/${tiles[terrain]}` : null);

/**
 * 괴물 모델 목록. 괴물 id → `public/enemies/` 안의 파일 경로.
 * `public/enemies/<괴물 id>/`에 glTF를 넣으면 카드 전투에서는 먼 쪽 줄에, 피규어 게임의 원정에서는 그 괴물 유닛 자리에 섭니다.
 * 모델은 발이 원점, 위쪽이 +Y, 앞쪽이 glTF 기본 방향(+Z)이면 카메라를 봅니다. 키는 그릴 때 맞춥니다.
 */
export const ENEMY_MODELS = /** @type {Record<string, string>} */ (GENERATED_ENEMIES);

/**
 * 그 괴물의 모델 주소(없으면 null)
 * @param {string} id 괴물 id @param {Record<string, string>} [enemies] 바꿔 넣을 목록(테스트용)
 */
export const enemyUrl = (id, enemies = ENEMY_MODELS) => (enemies[id] ? `/enemies/${enemies[id]}` : null);

/**
 * 무구 모델 목록. 무구 id → `public/arms/` 안의 파일 경로.
 * `public/arms/<무구 id>/`에 glTF를 넣으면 피규어 게임에서는 그 무구를 든 유닛이 손에 들고(손 뼈대가 없으면 받침 옆에 세움),
 * 카드 전투에서는 무구를 휘두를 때 빛줄기 속에 그 무구가 떠오릅니다. 앞쪽 끝(칼끝·창끝)이 +Y이면 됩니다.
 */
export const ARM_MODELS = /** @type {Record<string, string>} */ (GENERATED_ARMS);

/**
 * 그 무구의 모델 주소(없으면 null)
 * @param {string | null | undefined} id 무구 id @param {Record<string, string>} [arms] 바꿔 넣을 목록(테스트용)
 */
export const armUrl = (id, arms = ARM_MODELS) => (id && arms[id] ? `/arms/${arms[id]}` : null);
