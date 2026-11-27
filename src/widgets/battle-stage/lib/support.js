/**
 * 3D 배경을 켜도 되는지 정합니다. 켜지 못하면 기존 2D 화면 그대로 플레이합니다.
 * - 움직임을 껐거나(설정) 운영체제의 동작 줄이기가 켜져 있으면 쓰지 않습니다.
 * - WebGL을 만들 수 없으면 쓰지 않습니다. (Babylon 묶음을 받기 전에 먼저 확인해, 쓰지 못하는 기기는 받지 않습니다)
 */

/** @type {boolean | null} */
let webglCache = null;

/** 이 브라우저에서 WebGL 맥락을 만들 수 있는지. 확인한 맥락은 바로 돌려줍니다. */
export function hasWebGL() {
  if (webglCache !== null) return webglCache;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    webglCache = Boolean(gl);
    if (gl && "getExtension" in gl) gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglCache = false;
  }
  return webglCache;
}

/** 시험에서 다시 확인하게 합니다. */
export const resetWebGLCache = () => {
  webglCache = null;
};

/**
 * @param {{ motion: string, reduced: boolean, webgl: () => boolean }} env
 * @returns {boolean}
 */
export const canUseStage = ({ motion, reduced, webgl }) => motion !== "off" && !reduced && webgl();
