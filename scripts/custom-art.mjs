// 교체 그림 반영. `art/custom/`에 넣은 그림을 게임 그림으로 바꿉니다(같은 대상의 Commons 그림보다 먼저 씀).
//
//   pnpm art   # pnpm dev·pnpm build가 먼저 불러서, 직접 부르지 않아도 됩니다
//
// - 파일 이름은 대상 키의 ":"를 "-"로 바꾼 것입니다: figure-zeus.png, enemy-hydra.jpg, field-<id>.webp, arm-<id>.png, card-<id>.jpg
// - 옆에 같은 이름의 JSON(figure-zeus.json)을 두면 초점·출처를 적을 수 있습니다(모두 선택):
//   { "focus": "50% 20%", "title": "작품 이름", "artist": "그린 분", "license": "사용 허락", "source": "원본 주소" }
// - 원본이 바뀐 그림만 macOS `sips`·`cwebp`로 다시 줄입니다. 바뀐 게 없으면(CI 등) 아무것도 하지 않아 macOS가 아니어도 됩니다.
// - 결과: public/illust/custom/{l,s}/<파일>.<원본 해시>.webp 와 src/shared/ui/artwork/artworks.custom.json
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const SOURCE_DIR = join(root, "art/custom");
export const OUT = join(root, "public/illust/custom");
export const MANIFEST = join(root, "src/shared/ui/artwork/artworks.custom.json");

// 받는 그림 형식과, 너무 작아 카드에서 흐려 보이는 그림을 막는 긴 변 최소 크기
const IMAGE = /\.(png|jpe?g|webp)$/i;
export const MIN_SIDE = 400;
// 초점을 모를 때 쓰는 기본값(얼굴이 위쪽에 있는 그림이 많음)
const DEFAULT_FOCUS = "50% 30%";
const KINDS = ["figure", "enemy", "field", "arm", "card"];

// 파일 이름 → 대상 키. 첫 "-"만 ":"로 바꿉니다(id 안의 "-"는 그대로: arm-achilles-shield → arm:achilles-shield).
/** @param {string} file */
export const keyOf = (file) => {
  const base = file.replace(IMAGE, "");
  const at = base.indexOf("-");
  return at > 0 ? `${base.slice(0, at)}:${base.slice(at + 1)}` : base;
};

// 원본 내용의 해시 앞 10자. 그림이 바뀌면 파일 이름이 바뀌어 캐시된 옛 그림이 보이지 않습니다.
/** @param {Buffer} buffer */
export const hashOf = (buffer) => createHash("sha256").update(buffer).digest("hex").slice(0, 10);

// 게임에 있는 대상 키 전부. 오타 난 파일 이름을 바로 알리려고 씁니다.
export async function knownKeys() {
  const figures = JSON.parse(readFileSync(join(root, "src/entities/figure/data/figures.json"), "utf8"));
  const { ENEMIES } = await import("../src/entities/enemy/model/enemies.js");
  const { BATTLEFIELDS } = await import("../src/entities/battlefield/model/battlefields.js");
  const { ARMAMENTS, HIDDEN_ARMAMENTS } = await import("../src/entities/armament/model/armaments.js");
  const { BASIC_CARDS } = await import("../src/entities/card/model/build.js");
  const { HIDDEN_CARDS } = await import("../src/entities/card/model/hidden.js");
  return new Set([
    ...figures.map((f) => `figure:${f.slug}`),
    // 히든 카드는 인물 키(figure:ryushin)로 그림을 찾습니다.
    ...HIDDEN_CARDS.filter((c) => c.figureSlug).map((c) => `figure:${c.figureSlug}`),
    ...ENEMIES.map((e) => `enemy:${e.id}`),
    ...BATTLEFIELDS.map((f) => `field:${f.id}`),
    ...[...ARMAMENTS, ...HIDDEN_ARMAMENTS].map((a) => `arm:${a.id}`),
    ...BASIC_CARDS.map((c) => `card:${c.id}`),
  ]);
}

/**
 * 폴더의 교체 그림 목록. 이름이 잘못됐거나 같은 대상이 둘이면 멈춥니다.
 * @param {string} [dir] @param {Set<string> | null} [known] 대상 키 목록(없으면 키 종류만 봄)
 * @returns {{ key: string, file: string, meta: Record<string, string> }[]}
 */
export function scanCustom(dir = SOURCE_DIR, known = null) {
  if (!existsSync(dir)) return [];
  const names = readdirSync(dir).toSorted();
  const errors = [];
  const seen = new Map();
  for (const name of names) {
    if (!IMAGE.test(name)) continue;
    const key = keyOf(name);
    const kind = key.split(":")[0];
    if (!KINDS.includes(kind) || !key.includes(":"))
      errors.push(`${name}: 이름이 <종류>-<id> 모양이 아닙니다(종류: ${KINDS.join(", ")})`);
    else if (known && !known.has(key)) errors.push(`${name}: 게임에 없는 대상 ${key}입니다`);
    else if (seen.has(key)) errors.push(`${name}: ${seen.get(key)}와 같은 대상입니다`);
    seen.set(key, name);
  }
  if (errors.length) throw new Error(`art/custom 확인이 필요합니다\n- ${errors.join("\n- ")}`);
  return [...seen].map(([key, file]) => {
    const side = join(dir, file.replace(IMAGE, ".json"));
    return { key, file, meta: existsSync(side) ? JSON.parse(readFileSync(side, "utf8")) : {} };
  });
}

// 전체 흐름: 목록 → 바뀐 그림만 줄이기 → 초점 → 그림 표 쓰기 → 쓰지 않는 옛 파일 지우기
async function main() {
  // 변환 함수는 실행할 때만 가져옵니다. 맨 위에서 가져오면 illustrations.mjs → credits.mjs → 이 파일 → illustrations.mjs로
  // 순환해, 실행 중인 illustrations.mjs를 서로 기다리다 멈춥니다.
  const { encode, findFocus, SIZES, sizeOf } = await import("./illustrations.mjs");
  const entries = scanCustom(SOURCE_DIR, existsSync(SOURCE_DIR) ? await knownKeys() : null);
  const old = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
  /** @type {Record<string, [number, number, string, string]>} */
  const manifest = {};
  const fresh = [];
  const work = mkdtempSync(join(tmpdir(), "zero-custom-art-"));
  try {
    for (const { key, file } of entries) {
      const source = join(SOURCE_DIR, file);
      const hash = hashOf(readFileSync(source));
      const name = `${key.replace(":", "-")}.${hash}`;
      const done = old[key]?.[3] === hash && SIZES.every(([dir]) => existsSync(join(OUT, dir, `${name}.webp`)));
      if (done) {
        manifest[key] = old[key];
        continue;
      }
      // 줄이기는 macOS 도구가 필요합니다. CI(Linux)에서 여기 오면 변환본을 커밋하지 않은 것입니다.
      if (process.platform !== "darwin")
        throw new Error(`${file}: 변환본이 없습니다. macOS에서 pnpm art를 실행해 커밋하세요`);
      const [w, h] = sizeOf(source);
      if (Math.max(w, h) < MIN_SIDE) throw new Error(`${file}: 긴 변이 ${MIN_SIDE}px보다 작습니다(${w}×${h})`);
      let size = /** @type {number[] | null} */ (null);
      for (const [dir, how, px, quality] of SIZES) {
        mkdirSync(join(OUT, dir), { recursive: true });
        // 작은 그림은 큰 그림보다 넓지 않게 합니다(세로로 긴 그림).
        const wh = encode(source, join(OUT, dir, `${name}.webp`), how, px, quality, work, size?.[0]);
        if (dir === "l") size = wh;
      }
      manifest[key] = [size[0], size[1], DEFAULT_FOCUS, hash];
      fresh.push(key);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }

  // 초점: JSON에 적은 값 > 지난번 값(그림이 그대로일 때) > 새 그림이면 Vision으로 찾은 값 > 기본값
  const fileOfKey = (key) => join(OUT, "l", `${key.replace(":", "-")}.${manifest[key][3]}.webp`);
  const found = findFocus(fresh.map(fileOfKey));
  for (const { key, meta } of entries) {
    manifest[key][2] = meta.focus ?? (fresh.includes(key) ? found.get(fileOfKey(key)) : old[key]?.[2]) ?? DEFAULT_FOCUS;
  }

  // 그림 표에 없는 옛 변환본은 지웁니다(그림을 바꾸거나 뺐을 때).
  const keep = new Set(Object.entries(manifest).map(([key, row]) => `${key.replace(":", "-")}.${row[3]}.webp`));
  for (const [dir] of SIZES) {
    if (!existsSync(join(OUT, dir))) continue;
    for (const name of readdirSync(join(OUT, dir))) if (!keep.has(name)) rmSync(join(OUT, dir, name));
  }

  // 저장소의 Prettier 형식으로 씁니다. 내용이 같으면 쓰지 않아 dev 서버가 다시 읽지 않게 합니다.
  const prettier = await import("prettier");
  const text = await prettier.format(JSON.stringify(manifest), {
    ...(await prettier.resolveConfig(MANIFEST)),
    filepath: MANIFEST,
  });
  if (!existsSync(MANIFEST) || readFileSync(MANIFEST, "utf8") !== text) writeFileSync(MANIFEST, text);
  console.log(`art: 교체 그림 ${entries.length}점(새로 줄임 ${fresh.length}점)`);
}

// 직접 실행했을 때만 돕니다(테스트가 함수만 가져다 쓸 수 있게).
// 잘못 넣은 파일은 긴 오류 위치 대신 고칠 내용만 보여 주고 멈춥니다(dev·build도 멈춤).
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
