/**
 * 피규어 게임의 3D 모델 목록. 인물 slug → `public/models/` 안의 파일 이름(glTF 바이너리 `.glb`).
 * 모델을 받으면 파일을 `public/models/`에 두고 여기에 한 줄을 더합니다. 목록에 없는 인물은 색 막대로 그립니다.
 *
 * 모델은 받침 위에 서도록 발이 원점(0, 0, 0)에 오고 위쪽이 +Y이면 됩니다. 크기는 그릴 때 인물의 키(종류)에 맞춰 줄이거나 늘립니다.
 */
export const FIGURE_MODELS = /** @type {Record<string, string>} */ ({});

/**
 * 그 인물의 모델 주소(없으면 null)
 * @param {string | undefined} ref 인물 slug
 * @param {Record<string, string>} [models] 바꿔 넣을 목록(테스트용)
 */
export const modelUrl = (ref, models = FIGURE_MODELS) => (ref && models[ref] ? `/models/${models[ref]}` : null);
