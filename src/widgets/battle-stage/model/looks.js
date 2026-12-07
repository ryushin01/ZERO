/**
 * 전장 영역마다 3D 배경의 분위기(하늘·안개·빛·입자)를 정합니다. 색은 0~1의 [빨강, 초록, 파랑]입니다.
 *
 * - 배경 위에 글자가 올라가므로 하늘과 안개는 아주 어둡게 둡니다. (흐린 글자 #9a988f가 4.5:1 이상을 지키도록
 *   배경 밝기를 `MAX_SKY` 아래로 묶습니다)
 * - 빛줄기(rays)는 하늘 위쪽에서 내려오는 줄무늬의 세기, 소용돌이(swirl)는 성운이 도는 세기입니다.
 *
 * @typedef {[number, number, number]} Rgb
 * @typedef {{
 *   label: string,
 *   skyTop: Rgb, skyHorizon: Rgb, fog: Rgb, fogDensity: number,
 *   ground: Rgb, accent: Rgb, rays: number, stars: number, swirl: number,
 *   motes: { color: Rgb, colorAlt: Rgb, count: number, rise: number, size: [number, number] },
 * }} StageLook
 * @typedef {"sanctuary" | "divine" | "outer" | "rift"} StageRealm
 */

/** 배경(하늘·안개·땅) 한 채널의 최대 밝기 */
export const MAX_SKY = 0.14;

/** @type {Record<StageRealm, StageLook>} */
// 영역마다의 분위기 표. motes는 떠다니는 입자(색 두 가지, 개수, 떠오르는 빠르기, 크기 범위)입니다.
export const LOOKS = {
  // 성역: 해 질 녘 안개 낀 사람의 땅. 따뜻한 지평선과 떠오르는 꽃가루
  sanctuary: {
    label: "성역",
    skyTop: [0.02, 0.03, 0.06],
    skyHorizon: [0.13, 0.08, 0.05],
    fog: [0.1, 0.07, 0.05],
    fogDensity: 0.045,
    ground: [0.04, 0.05, 0.03],
    accent: [1, 0.74, 0.36],
    rays: 0.35,
    stars: 0.15,
    swirl: 0,
    motes: { color: [1, 0.78, 0.4], colorAlt: [0.7, 0.9, 0.5], count: 260, rise: 0.35, size: [0.04, 0.12] },
  },
  // 신역: 신들의 거처. 위에서 쏟아지는 흰 금빛과 맑은 안개
  divine: {
    label: "신역",
    skyTop: [0.04, 0.035, 0.07],
    skyHorizon: [0.12, 0.11, 0.1],
    fog: [0.09, 0.09, 0.1],
    fogDensity: 0.03,
    ground: [0.06, 0.055, 0.05],
    accent: [1, 0.92, 0.7],
    rays: 1,
    stars: 0.3,
    swirl: 0,
    motes: { color: [1, 0.95, 0.8], colorAlt: [0.85, 0.8, 1], count: 220, rise: -0.25, size: [0.03, 0.1] },
  },
  // 아우터 유니버스: 세계가 생기기 전의 공간. 도는 성운과 별먼지, 땅 대신 짙은 어둠
  outer: {
    label: "아우터 유니버스",
    skyTop: [0.01, 0.0, 0.03],
    skyHorizon: [0.06, 0.02, 0.1],
    fog: [0.03, 0.01, 0.06],
    fogDensity: 0.06,
    ground: [0.01, 0.0, 0.02],
    accent: [0.6, 0.45, 1],
    rays: 0,
    stars: 1,
    swirl: 1,
    motes: { color: [0.55, 0.6, 1], colorAlt: [0.9, 0.5, 1], count: 320, rise: 0.08, size: [0.03, 0.09] },
  },
  // 이차원: 다른 세계가 겹치는 균열. 붉은 자주 안개와 흩날리는 조각
  rift: {
    label: "이차원",
    skyTop: [0.03, 0.0, 0.03],
    skyHorizon: [0.12, 0.02, 0.07],
    fog: [0.08, 0.01, 0.05],
    fogDensity: 0.055,
    ground: [0.03, 0.0, 0.02],
    accent: [1, 0.35, 0.6],
    rays: 0.15,
    stars: 0.5,
    swirl: 0.5,
    motes: { color: [1, 0.35, 0.55], colorAlt: [0.5, 0.8, 1], count: 280, rise: 0.15, size: [0.03, 0.11] },
  },
};

/** @param {unknown} realm @returns {realm is StageRealm} */
// 아는 영역 이름인지(저장된 값이나 바깥에서 온 글자를 그대로 믿지 않으려고)
export const isStageRealm = (realm) => typeof realm === "string" && Object.hasOwn(LOOKS, realm);
