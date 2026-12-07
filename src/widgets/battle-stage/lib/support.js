/**
 * 3D 배경을 켜도 되는지 정합니다. 켜지 못하면 기존 2D 화면 그대로 플레이합니다.
 * - 움직임을 껐거나(설정) 운영체제의 동작 줄이기가 켜져 있으면 쓰지 않습니다.
 * - WebGL을 만들 수 없으면 쓰지 않습니다. (Babylon 묶음을 받기 전에 먼저 확인해, 쓰지 못하는 기기는 받지 않습니다)
 */

// 확인 결과를 기억해 둡니다(null은 아직 확인하지 않음). 확인할 때마다 canvas를 만들지 않으려는 것입니다.
/** @type {boolean | null} */
let webglCache = null;

/** 이 브라우저에서 WebGL 맥락을 만들 수 있는지. */
export function hasWebGL() {
  if (webglCache !== null) return webglCache;
  try {
    const canvas = document.createElement("canvas");
    // WebGL2를 먼저, 안 되면 WebGL1을 시도합니다.
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    webglCache = Boolean(gl);
    // 확인만 하려고 만든 맥락은 바로 돌려줍니다(브라우저가 동시에 열 수 있는 WebGL 맥락 수에 한도가 있음).
    if (gl && "getExtension" in gl) gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    // 맥락을 만들다 오류가 나는 환경도 "쓸 수 없음"으로 봅니다.
    webglCache = false;
  }
  return webglCache;
}

/** 테스트에서 다시 확인하게 합니다. */
export const resetWebGLCache = () => {
  webglCache = null;
};

/**
 * 켤 수 있는지. 조건을 인수로 받아(직접 읽지 않고) 테스트에서 값을 바꿔 넣을 수 있게 했습니다.
 * webgl을 함수로 받는 까닭: 앞 조건에서 이미 안 되면 WebGL 확인(비싼 일)을 아예 하지 않으려는 것입니다.
 * @param {{ motion: string, reduced: boolean, webgl: () => boolean }} env
 * @returns {boolean}
 */
export const canUseStage = ({ motion, reduced, webgl }) => motion !== "off" && !reduced && webgl();
