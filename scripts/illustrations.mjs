// 카드·괴물·전장·무구 그림을 Wikimedia Commons에서 받아 WebP로 줄입니다.
//
//   pnpm illustrations          # 없는 그림만 받습니다
//   pnpm illustrations --force  # 모두 다시 받습니다
//   pnpm illustrations --only "figure:odin$"  # 그 대상만 다시 받습니다
//
// - 고른 그림은 `scripts/illustrations/picks.json`에 적습니다. (대상 키 → Commons 파일 이름, 초점)
//   대상 키는 `figure:<slug>`, `enemy:<id>`, `field:<id>`, `arm:<id>`, `card:<id>`입니다.
// - 그림은 모두 퍼블릭 도메인이나 CC 라이선스 자료이고, 저작자·사용 허락·원본은
//   `scripts/illustrations/credits.json`에 모아 출처 목록(docs/credits.md)을 만듭니다.
// - 큰 그림(긴 변 800px)은 카드 상세와 사건 화면에, 작은 그림(너비 480px)은 카드와 목록에 씁니다.
// - 초점(`pos`)은 그림에서 얼굴이나 눈길이 모이는 곳으로, 카드처럼 잘라 보여 줄 때 object-position이 됩니다.
//   초점이 없는 그림(Ark 동기화로 새로 고른 그림 등)은 macOS에서 Vision으로 찾아 picks.json에 적습니다(focus.swift).
//   macOS가 아니면 기본 초점(50% 30%)을 씁니다.
// - macOS의 `sips`(형식 변환·줄이기)와 `cwebp`(brew install webp)가 필요합니다.
//
// 이 스크립트는 개발할 때만 돕니다. 받은 그림을 커밋하므로 게임은 실행 중에 Commons를 부르지 않습니다(오프라인 유지).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// 저장소 맨 위 폴더와, 읽고 쓰는 파일들:
// PICKS(고른 그림) → CREDITS(출처 원본)·MANIFEST(게임이 읽는 그림 표: 크기·초점)·OUT(그림 파일 폴더)
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PICKS = join(root, "scripts/illustrations/picks.json");
const CREDITS = join(root, "scripts/illustrations/credits.json");
const MANIFEST = join(root, "src/shared/ui/artwork/artworks.json");
const OUT = join(root, "public/illust");

// 만들 크기 두 가지. 칸의 뜻: [폴더, sips로 줄이는 방식, 크기, WebP 품질]
// -Z 800: 긴 변을 800px로 / --resampleWidth 480: 너비를 480px로
export const SIZES = /** @type {const} */ ([
  ["l", "-Z", 800, 70],
  ["s", "--resampleWidth", 480, 64],
]);
// Commons API는 누가 부르는지 밝힌 User-Agent를 요구합니다(개인 정보 없이 프로젝트 이름과 저장소만 적음).
const UA = "ZERO-illustrations/1.0 (https://github.com/ryushin01/ZERO)";
// 실행 옵션 --force
const force = process.argv.includes("--force");

// `--only <정규식>`: 그 대상만 다시 받습니다. (예: --only "figure:(odin|thor)$")
// indexOf로 --only의 자리를 찾고, 그다음 인수를 정규식으로 씁니다.
const onlyAt = process.argv.indexOf("--only");
const only = onlyAt > 0 ? new RegExp(process.argv[onlyAt + 1]) : null;

// 투명한 그림(선화 PNG 등)은 카드의 먹색 바탕에서 보이지 않으므로 종이색으로 채웁니다.
const PAPER = "0xf4efe0";

/** @param {string} key */
// 대상 키를 파일 이름으로("figure:odin" → "figure-odin"). 파일 이름에 :를 쓸 수 없는 운영체제가 있습니다.
export const fileOf = (key) => key.replace(":", "-");

// ms밀리초 뒤에 끝나는 약속. await sleep(300)처럼 써서 잠깐 쉽니다(서버에 요청을 몰아 보내지 않으려고).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param {string} url @param {"json" | "buffer"} as */
// 주소에서 JSON이나 파일 내용을 받습니다. 실패하면 조금씩 더 오래 쉬며 6번까지 다시 시도합니다.
async function get(url, as) {
  for (let i = 0; i < 6; i++) {
    try {
      // AbortSignal.timeout(60000): 60초 안에 답이 없으면 요청을 끊습니다(끝없이 기다리지 않게).
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000) });
      if (res.ok) return as === "json" ? await res.json() : Buffer.from(await res.arrayBuffer());
    } catch {
      // 잠시 뒤 다시 시도합니다(네트워크 오류·시간 초과).
    }
    // 3초, 6초, 9초… 로 점점 길게 쉽니다.
    await sleep(3000 * (i + 1));
  }
  throw new Error(`받지 못했습니다: ${url}`);
}

/** @param {string | undefined} v */
// HTML 조각을 글로: 태그를 지우고, &amp; 같은 표기를 글자로 바꾸고, 띄어쓰기를 한 칸으로 줄입니다.
const text = (v) =>
  String(v ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** @param {string} v */
// 같은 말이 두 번 붙은 저작자 이름("Unknown author Unknown author")을 하나로 줄입니다.
// 낱말 단위로 절반이 같은지 보고, 아니면 글자 단위로 절반이 같은지 봅니다.
const once = (v) => {
  const words = v.split(" ");
  const half = words.length / 2;
  const a = words.slice(0, half).join(" ");
  if (words.length % 2 === 0 && a === words.slice(half).join(" ")) return a;
  const glued = v.length / 2;
  return v.length % 2 === 0 && v.slice(0, glued) === v.slice(glued) ? v.slice(0, glued) : v;
};

/** @param {string} v */
// 날짜 칸에 붙어 오는 위키데이터 표기("date QS:P,+1700-…")를 지웁니다.
const dateText = (v) =>
  v
    .replace(/\s*date QS:.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * @param {string} v
 */
// 작품 이름 칸을 다듬습니다. 위키데이터 표기(`label QS:Len,"…"`, `title QS:P1476,…`)가 있으면 영어 이름을 쓰고,
// 없으면 표기와 앞에 붙은 언어 이름("Swedish: ")을 뗍니다.
function titleText(v) {
  const english = v.match(/label QS:Len,"([^"]+)"/)?.[1] ?? v.match(/title QS:P1476,en:"([^"]+)"/)?.[1];
  if (english) return english.trim();
  return v
    .replace(/\s*(title|label) QS:.*$/i, "")
    .replace(/^[A-Z][a-z]+( [a-z]+)?: /, "")
    .trim();
}

/** @param {string[]} files */
// Commons에서 그림 정보를 받습니다(작은 그림 주소, 설명 페이지, 작품 이름, 저작자, 날짜, 사용 허락).
async function describe(files) {
  /** @type {Record<string, any>} */
  const info = {};
  // API가 한 번에 50개까지 받으므로 50개씩 나눠 묻습니다.
  for (let i = 0; i < files.length; i += 50) {
    const part = files.slice(i, i + 50).map((f) => `File:${f}`);
    // 주소 뒤에 붙일 질의. URLSearchParams가 한글·기호를 주소에 쓸 수 있는 모양으로 바꿔 줍니다.
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      redirects: "1",
      titles: part.join("|"),
      prop: "imageinfo",
      iiprop: "url|size|extmetadata",
      iiurlwidth: "960",
      iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|DateTimeOriginal|ObjectName",
    });
    const j = await get(`https://commons.wikimedia.org/w/api.php?${params}`, "json");
    // Commons가 파일 이름을 고쳐 준 것(normalized: 밑줄·대소문자, redirects: 옮겨진 파일)의 "원래 → 바뀐" 표
    const alias = Object.fromEntries(
      [...(j.query?.normalized ?? []), ...(j.query?.redirects ?? [])].map((x) => [x.from, x.to]),
    );
    for (const title of part) {
      let to = title;
      // 여러 번 옮겨졌을 수 있으므로 끝까지 따라갑니다.
      while (alias[to]) to = alias[to];
      const ii = j.query.pages.find((p) => p.title === to)?.imageinfo?.[0];
      if (!ii) throw new Error(`Commons에 없는 파일입니다: ${title}`);
      const m = ii.extmetadata ?? {};
      // "File:" 다섯 글자를 떼어 파일 이름을 열쇠로 씁니다. 빈 값은 null로 둡니다(|| null).
      info[title.slice(5)] = {
        thumb: ii.thumburl ?? ii.url,
        page: ii.descriptionurl,
        title: titleText(text(m.ObjectName?.value)) || to.slice(5).replace(/\.[a-z]+$/i, ""),
        artist: once(text(m.Artist?.value)).slice(0, 120) || null,
        date: dateText(text(m.DateTimeOriginal?.value)).slice(0, 40) || null,
        license: text(m.LicenseShortName?.value),
        licenseUrl: text(m.LicenseUrl?.value) || null,
      };
    }
  }
  return info;
}

/** @param {string} file */
// 그림의 [너비, 높이]. sips -g 로 물어 나온 글에서 숫자를 꺼냅니다.
export function sizeOf(file) {
  const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", file]).toString();
  return [Number(out.match(/pixelWidth: (\d+)/)[1]), Number(out.match(/pixelHeight: (\d+)/)[1])];
}

// sips로 PNG로 바꾸며 줄이고, cwebp로 WebP를 만듭니다. 결과의 [너비, 높이]를 돌려줍니다.
// sips는 작은 그림을 키우기도 하므로, 원본보다 크게 만들지 않도록 크기를 원본에 맞춰 줄입니다.
// cap: 작은 그림이 큰 그림보다 넓어지지 않게 하는 상한
export function encode(source, target, how, size, quality, work, cap = Infinity) {
  const png = join(work, "resized.png");
  const [w, h] = sizeOf(source);
  const limit = how === "-Z" ? Math.min(size, Math.max(w, h)) : Math.min(size, w, cap);
  execFileSync("sips", ["-s", "format", "png", how, String(limit), source, "--out", png], { stdio: "ignore" });
  // cwebp 옵션: -m 6(가장 꼼꼼히 압축), -q 품질, -blend_alpha·-noalpha(투명한 곳을 종이색으로 채우고 투명 정보는 버림)
  execFileSync("cwebp", [
    "-quiet",
    "-mt",
    "-m",
    "6",
    "-q",
    String(quality),
    "-blend_alpha",
    PAPER,
    "-noalpha",
    png,
    "-o",
    target,
  ]);
  return sizeOf(target);
}

/**
 * @param {string[]} files
 * @returns {Map<string, string>} 파일 → "x% y%"
 */
// 그림의 초점을 macOS Vision(얼굴·눈길 찾기)으로 찾습니다. macOS가 아니거나 swift가 없으면 빈 Map입니다.
// 돌려주는 값: 파일 경로 → "x% y%"
export function findFocus(files) {
  // focus.swift는 "파일<탭>초점"을 한 줄씩 찍습니다. 그것을 [파일, 초점] 쌍으로 나눠 Map에 담습니다.
  if (process.platform !== "darwin" || files.length === 0) return new Map();
  try {
    const out = execFileSync("swift", [join(root, "scripts/illustrations/focus.swift"), ...files], {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
    return new Map(
      out
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => /** @type {[string, string]} */ (line.split("\t"))),
    );
  } catch {
    console.warn("Vision으로 초점을 찾지 못해 기본 초점을 씁니다.");
    return new Map();
  }
}

// 전체 흐름: 정보 받기 → 없는 그림 받아 줄이기 → 초점 찾기 → 그림 표·출처·문서 수량 쓰기
async function main() {
  const picks = JSON.parse(readFileSync(PICKS, "utf8"));

  // 카드 그림이 Ark 소장 그림과 같은 파일이면 카드 상세에서 Ark 자료를 또 보여 주지 않도록 표시합니다.
  const ark = JSON.parse(readFileSync(join(root, "src/entities/figure/data/art.json"), "utf8"));
  const arkFile = (slug) => {
    const url = ark[slug]?.credit?.sourceUrl;
    return url ? decodeURIComponent(url.split("/wiki/File:")[1] ?? "").replace(/_/g, " ") : null;
  };
  // 지난번 그림 표(이미 받은 그림의 크기를 다시 재지 않으려고)
  const old = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
  // 고른 파일 이름을 겹치지 않게 모아(Set) 한꺼번에 정보를 받습니다.
  const info = await describe([...new Set(Object.values(picks).map((p) => p.file))]);
  for (const [dir] of SIZES) mkdirSync(join(OUT, dir), { recursive: true });
  // 받은 원본과 중간 파일을 둘 임시 폴더. finally에서 꼭 지웁니다(중간에 실패해도).
  const work = mkdtempSync(join(tmpdir(), "zero-illust-"));
  /** @type {Record<string, (number | string)[]>} */
  const manifest = {};
  /** @type {Record<string, any>} */
  const credits = {};
  let fetched = 0;
  try {
    for (const [key, pick] of Object.entries(picks)) {
      const meta = info[pick.file];
      const name = fileOf(key);
      // 두 크기의 파일이 모두 있으면 받은 것으로 봅니다.
      const done = SIZES.every(([dir]) => existsSync(join(OUT, dir, `${name}.webp`)));
      let size = old[key] ? [old[key][0], old[key][1]] : null;
      // 다시 받는 경우: --force, 파일이 없음, 크기를 모름, --only에 맞음
      if (force || !done || !size || only?.test(key)) {
        const raw = join(work, "source");
        writeFileSync(raw, await get(meta.thumb, "buffer"));
        for (const [dir, how, px, quality] of SIZES) {
          // 작은 그림은 큰 그림보다 넓지 않게 합니다. (세로로 긴 그림)
          const wh = encode(raw, join(OUT, dir, `${name}.webp`), how, px, quality, work, size?.[0]);
          if (dir === "l") size = wh;
        }
        fetched++;
        // 다음 그림을 받기 전에 잠깐 쉽니다.
        await sleep(300);
      }
      // Ark 소장 그림과 같은 파일인지(밑줄과 띄어쓰기 차이는 같은 것으로 봄)
      const same = key.startsWith("figure:") && arkFile(key.slice(7)) === pick.file.replace(/_/g, " ");
      // 그림 표의 한 줄: [너비, 높이, 초점] 또는 Ark와 같은 그림이면 끝에 "ark"
      manifest[key] = same
        ? [size[0], size[1], pick.pos ?? "50% 30%", "ark"]
        : [size[0], size[1], pick.pos ?? "50% 30%"];
      // 출처 원본에는 작은 그림 주소(thumb)를 빼고 적습니다(undefined 칸은 JSON에 쓰이지 않음).
      credits[key] = { file: pick.file, ...meta, thumb: undefined };
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }

  // 초점이 없는 그림은 Vision으로 찾아 picks.json에도 적어 둡니다. (다음부터는 다시 찾지 않음)
  const unfocused = Object.keys(picks).filter((key) => !picks[key].pos);
  const focus = findFocus(unfocused.map((key) => join(OUT, "l", `${fileOf(key)}.webp`)));
  let focused = 0;
  for (const key of unfocused) {
    const pos = focus.get(join(OUT, "l", `${fileOf(key)}.webp`));
    if (!pos) continue;
    picks[key].pos = pos;
    manifest[key][2] = pos;
    focused++;
  }
  if (focused) writeFileSync(PICKS, `${JSON.stringify(picks, null, 2)}\n`);
  mkdirSync(dirname(MANIFEST), { recursive: true });

  // 저장소의 Prettier 형식(대상마다 한 줄)으로 씁니다. 자동 동기화가 만든 파일도 형식 검사를 통과하게 합니다.
  const prettier = await import("prettier");
  const format = { ...(await prettier.resolveConfig(MANIFEST)), filepath: MANIFEST };
  writeFileSync(MANIFEST, await prettier.format(JSON.stringify(manifest), format));
  writeFileSync(CREDITS, `${JSON.stringify(credits, null, 2)}\n`);
  // 출처 목록(docs/credits.md)을 다시 만듭니다.
  const { writeCredits } = await import("./credits.mjs");
  await writeCredits();

  // 그림 수가 바뀌었을 수 있으므로 README와 문서 속 수량도 다시 씁니다.
  const { writeDocCounts } = await import("./doc-counts.mjs");
  await writeDocCounts();
  console.log(
    `그림 ${Object.keys(picks).length}점 가운데 ${fetched}점을 새로 받고, ${focused}점의 초점을 찾고, 출처 목록을 다시 만들었습니다.`,
  );
}

// 이 파일을 직접 실행했을 때만 돕니다(테스트가 fileOf만 가져다 쓸 수 있게).
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
