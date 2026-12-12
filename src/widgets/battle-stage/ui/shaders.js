/**
 * 3D 배경의 셰이더(GLSL). 바깥에서 받지 않고 저장소에 두므로 인터넷 없이도 그립니다.
 * Babylon이 WebGL2에서는 자동으로 GLSL ES 3.0으로 바꿔 씁니다.
 */

/** 하늘·땅이 함께 쓰는 값 섞기(해시·값 노이즈) */
// 셰이더 = 그래픽 카드(GPU)에서 도는 작은 프로그램입니다. 정점(vertex) 셰이더는 도형의 꼭짓점이 화면 어디에 놓일지,
// 프래그먼트(fragment) 셰이더는 그 도형의 점 하나하나가 무슨 색일지를 정합니다. 언어는 자바스크립트가 아니라 GLSL입니다.
// 문자열 앞의 `/* glsl */`은 편집기가 GLSL 문법으로 색칠하게 하는 표시일 뿐, 동작에는 영향이 없습니다.
const NOISE = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
`;

export const SKY_VERTEX = /* glsl */ `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

/** 하늘: 위아래 색 번짐, 소용돌이 성운, 위에서 내려오는 빛줄기, 반짝이는 별, 지평선 안개, 연출의 번쩍임 */
export const SKY_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 skyTop;
uniform vec3 skyHorizon;
uniform vec3 fogColor;
uniform vec3 accent;
uniform vec3 flashColor;
uniform float time;
uniform float rays;
uniform float stars;
uniform float swirl;
uniform float flash;
uniform float maxSky;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(skyHorizon, skyTop, smoothstep(0.45, 0.9, h));
  float a = atan(d.z, d.x);
  if (swirl > 0.0) {
    float b = a + time * 0.02 * swirl;
    vec3 q = vec3(cos(b), d.y * 1.5, sin(b)) * 3.0;
    float n = noise(q + time * 0.03) * 0.6 + noise(q * 2.3) * 0.4;
    col += accent * pow(n, 3.0) * 0.14 * swirl;
  }
  if (rays > 0.0) {
    float band = pow(max(0.0, sin(a * 9.0 + time * 0.05) * 0.5 + 0.5), 6.0);
    col += accent * band * smoothstep(0.55, 1.0, h) * 0.12 * rays;
  }
  col = min(col, vec3(maxSky));
  float s = hash(floor(d * 220.0));
  float star = step(1.0 - 0.004 * stars, s) * (0.55 + 0.45 * sin(time * 1.5 + s * 50.0));
  col += vec3(star * 0.28) * smoothstep(0.5, 0.62, h);
  col = mix(col, fogColor, 1.0 - smoothstep(0.5, 0.6, h));
  col += flashColor * flash;
  gl_FragColor = vec4(col, 1.0);
}
`;

export const GROUND_VERTEX = /* glsl */ `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec3 vWorld;
void main() {
  vWorld = (world * vec4(position, 1.0)).xyz;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

/** 땅: 흐르는 안개 무늬를 얹고, 멀수록 안개(지수 제곱)에 묻힙니다. */
export const GROUND_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vWorld;
uniform vec3 groundColor;
uniform vec3 fogColor;
uniform vec3 accent;
uniform vec3 eye;
uniform float fogDensity;
uniform float time;
uniform float flash;
uniform float maxSky;
void main() {
  // 땅 위를 천천히 흐르는 안개 물결
  float mist = 0.5 + 0.5 * sin(vWorld.x * 0.21 + time * 0.12) * sin(vWorld.z * 0.17 - time * 0.08);
  vec3 col = groundColor + accent * mist * mist * 0.04;
  col += accent * flash * 0.5 * exp(-length(vWorld.xz) * 0.15);
  col = min(col, vec3(maxSky));
  float dist = length(vWorld - eye);
  float fog = clamp(exp(-pow(dist * fogDensity, 2.0)), 0.0, 1.0);
  gl_FragColor = vec4(mix(fogColor, col, fog), 1.0);
}
`;

export const BEAM_VERTEX = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

/** 빛줄기: 위로 갈수록 흐려지고 가장자리가 부드러운 기둥. 더하기 섞기로 그립니다. */
export const BEAM_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec3 beamColor;
uniform float intensity;
uniform float time;
void main() {
  float edge = pow(sin(vUv.x * 3.14159265), 2.0);
  float ripple = 0.75 + 0.25 * sin(vUv.y * 24.0 - time * 8.0);
  float fade = smoothstep(1.0, 0.0, vUv.y) * smoothstep(0.0, 0.08, vUv.y);
  gl_FragColor = vec4(beamColor * edge * ripple * fade * intensity, 1.0);
}
`;

/** 피규어 게임의 판(칸·막대): 꼭짓점 자리와, 면이 향한 쪽(법선)을 넘깁니다. */
export const BOARD_VERTEX = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vNormal = mat3(world) * normal;
  vWorld = (world * vec4(position, 1.0)).xyz;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

/**
 * 판의 색. gloss 0: 한 가지 색에 빛을 받는 쪽은 밝게, 등진 쪽은 어둡게만 입힙니다(표시 테두리).
 * gloss 1: 유광 금속. 하늘·바닥 그라데이션이 비친 색에 자기 색을 곱하고, 판 뒤쪽 위 점광원의 하이라이트를 더합니다
 * (칸 모델의 반사 환경·점광원과 같은 자리라 막대와 칸의 광택이 어울림).
 */
export const BOARD_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 color;
uniform float gloss;
uniform vec3 cameraPosition;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec3 n = normalize(vNormal);
  float lit = max(dot(n, normalize(vec3(-0.45, 0.8, -0.4))), 0.0);
  vec3 matte = color * (0.45 + 0.5 * lit + 0.1 * n.y);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 r = reflect(-v, n);
  // 비친 방향이 위로 갈수록 밝은 하늘, 아래로 갈수록 어두운 바닥
  vec3 env = mix(vec3(0.42, 0.4, 0.44), vec3(1.0, 0.97, 0.9), pow(clamp(r.y * 0.5 + 0.5, 0.0, 1.0), 1.5));
  vec3 toLight = normalize(vec3(1.5, 10.0, 8.0) - vWorld);
  float spec = pow(max(dot(r, toLight), 0.0), 48.0);
  // 바탕색을 조금 남겨(color * 0.3) 옆면도 유닛 색으로 알아볼 수 있게 합니다.
  vec3 metal = color * env * 0.95 + vec3(spec * 0.7) + color * 0.3;
  gl_FragColor = vec4(mix(matte, metal, gloss), 1.0);
}
`;
