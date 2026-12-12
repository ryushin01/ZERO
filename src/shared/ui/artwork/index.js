import artworks from "./artworks.json" with { type: "json" };
import customArtworks from "./artworks.custom.json" with { type: "json" };

/**
 * 카드·괴물·전장·무구 그림. Wikimedia Commons의 퍼블릭 도메인·CC 그림을 `pnpm illustrations`로 받아
 * `public/illust/`에 WebP로 둡니다. 큰 그림(긴 변 800px)과 작은 그림(너비 480px) 두 벌이 있어,
 * 브라우저가 보여 줄 크기에 맞는 쪽을 고릅니다. 원본보다 크게 늘리지는 않습니다.
 *
 * 대상 키: `figure:<slug>`, `enemy:<id>`, `field:<id>`, `arm:<id>`, `card:<id>`
 * 그림마다 [너비, 높이, 초점, 출처 표시?]를 적어 둡니다. 초점은 카드처럼 잘라 보여 줄 때의 object-position이고,
 * 네 번째 값 "ark"는 Ark 소장 그림과 같은 파일이라는 뜻입니다.
 * (JSON의 배열은 "길이가 정해진 튜플"로 추론되지 않아, unknown을 거쳐 원하는 타입으로 알려 줍니다)
 */
const DATA = /** @type {Record<string, [number, number, string, "ark"?]>} */ (/** @type {unknown} */ (artworks));

/**
 * 교체 그림 표. `art/custom/<대상 키>.<png|jpg|webp>`에 넣은 그림을 `pnpm art`(dev·build가 먼저 실행)가 줄여
 * `public/illust/custom/`에 두고 [너비, 높이, 초점, 원본 해시]를 적습니다. 같은 대상이면 Commons 그림보다 먼저 씁니다.
 */
const CUSTOM = /** @type {Record<string, [number, number, string, string]>} */ (
  /** @type {unknown} */ (customArtworks)
);

/** 작은 그림의 너비 */
export const SMALL_WIDTH = 480;

/**
 * <img>에 그대로 펼쳐 넣을 속성 묶음.
 * width·height를 적어 두면 그림을 받기 전에도 자리를 잡아 화면이 밀리지 않습니다(CLS 방지).
 * @typedef {{
 *   src: string, srcset?: string, sizes?: string, width: number, height: number,
 *   style: Record<string, string>, loading: "lazy" | "eager", decoding: "async",
 * }} ArtworkAttrs
 */

// 그림이 있는 대상인지
/** @param {string} key */
export const hasArtwork = (key) => Object.hasOwn(CUSTOM, key) || Object.hasOwn(DATA, key);

/**
 * 그 대상의 그림이 어디서 왔는지: 교체 그림(art/custom), Commons 그림, 없음(null). 백오피스 「교체 현황」이 씁니다.
 * @param {string} key @returns {"custom" | "commons" | null}
 */
export const artworkSource = (key) =>
  Object.hasOwn(CUSTOM, key) ? "custom" : Object.hasOwn(DATA, key) ? "commons" : null;

/** @param {string} key */
// 이 그림이 Ark 소장 그림과 같은 파일인지 (카드 상세에서 같은 그림을 두 번 보이지 않으려고)
// 교체 그림은 Ark 그림과 다른 파일이므로 늘 false입니다.
export const isArkArtwork = (key) => !Object.hasOwn(CUSTOM, key) && DATA[key]?.[3] === "ark";

/**
 * 그림 한 점의 img 속성. 그림이 없는 대상이면 null입니다.
 * @param {string} key 대상 키
 * @param {{ sizes?: string, eager?: boolean }} [options] sizes: 보여 줄 크기, eager: 첫 화면처럼 바로 받을 그림
 * @returns {ArtworkAttrs | null}
 */
export function artworkAttrs(key, { sizes = "240px", eager = false } = {}) {
  if (!hasArtwork(key)) return null;
  // 교체 그림이 있으면 그것을, 없으면 Commons 그림을 씁니다.
  const custom = CUSTOM[key];
  const [width, height, position] = custom ?? DATA[key];
  // 파일 이름은 키의 ":"를 "-"로 바꾼 것입니다(figure:zeus → figure-zeus.webp).
  // 교체 그림은 원본 해시를 이름에 붙여, 그림을 다시 바꿔도 캐시된 옛 그림이 보이지 않게 합니다.
  const dir = custom ? "/illust/custom" : "/illust";
  const file = custom ? `${key.replace(":", "-")}.${custom[3]}` : key.replace(":", "-");
  const large = `${dir}/l/${file}.webp`;

  // 원본이 좁아 큰 그림이 작은 그림 너비 이하이면 두 벌이 같으므로 srcset을 쓰지 않습니다.
  const pair = width > SMALL_WIDTH;
  return {
    src: large,
    // srcset: "작은 그림 480w, 큰 그림 800w"처럼 후보를 알려 주면 브라우저가 sizes(보여 줄 너비)에 맞는 쪽만 받습니다.
    srcset: pair ? `${dir}/s/${file}.webp ${SMALL_WIDTH}w, ${large} ${width}w` : undefined,
    sizes: pair ? sizes : undefined,
    width,
    height,
    style: { "object-position": position },
    // lazy: 화면 가까이 올 때 받습니다. 첫 화면에 바로 보이는 그림만 eager로 둡니다. decoding async는 그림 풀기가 화면을 막지 않게 합니다.
    loading: eager ? "eager" : "lazy",
    decoding: "async",
  };
}

/**
 * 받아 둔 그림 파일 하나(히든 카드처럼 Commons가 아닌 그림)의 img 속성
 * @param {{ src: string, width: number, height: number, position?: string }} file
 * @param {{ eager?: boolean }} [options]
 * @returns {ArtworkAttrs}
 */
export const fileAttrs = ({ src, width, height, position = "50% 25%" }, { eager = false } = {}) => ({
  src,
  width,
  height,
  style: { "object-position": position },
  loading: eager ? "eager" : "lazy",
  decoding: "async",
});
