// 한글 웹 폰트 만들기: `pnpm fonts` (확인만: `pnpm fonts --check`)
//
// scripts/fonts/config.json에 적은 원본 글꼴에서 굵기마다 두 가지를 만듭니다.
//
// 1. 화면 글자 파일 `<slug>/<slug>-<굵기>-ui.woff2`
//    소스의 문자열·JSX 글자에 쓰인 한글·기호만 담습니다. `<slug>.css`에 들어가 첫 화면 CSS와 함께 받습니다.
// 2. 조각 파일 `<slug>/<slug>-<굵기>-<번호>.woff2`
//    Google Fonts 한국어 글꼴과 같은 글자 묶음(최대 124조각)으로 나눈 파일입니다. `<slug>-rest.css`에 들어가
//    첫 화면 뒤에 붙고, 1에 없는 글자(사용자가 입력한 글자 등)를 쓸 때 그 글자가 든 조각만 받습니다.
//
// 왜 이렇게 하나: 한글 글꼴은 글자가 1만 자가 넘어 통째로는 수 MB입니다. 화면에 실제로 쓰는 글자만 담으면
// 수십 KB로 줄고, 나머지는 unicode-range(이 파일에 어떤 글자가 들었는지 알려 주는 CSS)로 필요할 때만 받습니다.
//
// 화면 글자가 바뀌면 다시 실행합니다. `--check`는 1에 빠진 글자가 있으면 실패합니다(단위 테스트에서 씀).
// 조각 파일은 글자가 바뀌어도 그대로라 없는 것만 만듭니다. 원본 글꼴을 바꿨으면 `--all`로 모두 다시 만듭니다.
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fontverter from "fontverter";
import { Blob, Face } from "harfbuzzjs";
import subsetFont from "subset-font";

// 주석은 화면에 나오지 않으므로 세지 않습니다. 코드를 구문 분석해 문자열·템플릿 글자만 모읍니다.
// 1순위: TypeScript 파서(6 이하에만 있음, TS·JSX도 읽음)
// 2순위: Vite에 든 파서(순수 자바스크립트만 읽음. TypeScript 7에는 파서 API가 없어 이쪽을 씀)
// 둘 다 못 읽는 파일만 원문 전체를 셉니다(빠지는 글자가 없게).
// .catch(() => null): 그 패키지가 없어도 멈추지 않고 null로 둡니다.
const ts = await import("typescript").then((m) => m.default ?? m).catch(() => null);
const AST = typeof ts?.createSourceFile === "function";
const parseJs = await import("vite").then((m) => m.parseAstAsync).catch(() => null);

/**
 * @param {string} text 소스 원문
 * @returns {Promise<string[] | null>} 읽지 못하면 null
 */
// ESTree(자바스크립트 표준 구문 트리)에서 문자열과 템플릿 글자만 모읍니다.
// - text: 소스 원문 / 돌려주는 값: 글자 목록. 읽지 못하면 null
async function jsStrings(text) {
  if (!parseJs) return null;
  let program;
  try {
    program = await parseJs(text);
  } catch {
    return null;
  }
  const out = [];
  // 트리의 모든 마디를 돌아봅니다(재귀). 배열이면 항목마다, 객체면 속성마다 들어갑니다.
  const visit = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    // "문자열" 마디
    if (node.type === "Literal" && typeof node.value === "string") out.push(node.value);

    // `템플릿` 글자는 이스케이프를 푼 값(cooked)을 쓰고, 풀 수 없는 것(태그드 템플릿)은 원문(raw)을 씁니다.
    else if (node.type === "TemplateElement") out.push(node.value.cooked ?? node.value.raw);
    for (const value of Object.values(node)) if (value && typeof value === "object") visit(value);
  };
  visit(program);
  return out;
}

// 저장소 맨 위 폴더와, 그 기준 경로의 파일을 읽는 도우미
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFile(path.join(ROOT, file), "utf8");
// 설정(원본 글꼴·굵기·훑을 폴더)과 Google Fonts 한국어 글꼴의 글자 묶음표(조각마다의 unicode-range)
const config = JSON.parse(await read("scripts/fonts/config.json"));
const SLICES = JSON.parse(await read("scripts/fonts/ko-slices.json"));
// 실행 옵션: --check(확인만), --all(조각까지 모두 다시)
const CHECK = process.argv.includes("--check");
const ALL = process.argv.includes("--all");
// 화면 글자 파일과 CSS를 두는 폴더
const OUT = path.join(ROOT, config.outDir);

// 나머지 조각은 따로 둘 수 있음(Next.js처럼 public에 두고 주소로 붙일 때)
const REST = path.join(ROOT, config.restDir ?? config.outDir);
// 만든 CSS 맨 위에 붙이는 안내
const HEADER = "/* pnpm fonts로 만든 파일입니다. 직접 고치지 마세요. */\n";

// 'U+ac00-ac0f, U+ac11' 같은 unicode-range를 코드 포인트(글자 번호) 집합으로 바꿉니다.
function parseRange(text) {
  const set = new Set();
  for (const part of text.split(",")) {
    const [a, b] = part.trim().replace(/^U\+/i, "").split("-");
    if (!a) continue;
    // 16진수로 읽습니다. U+4?? 같은 물음표 표기는 낮은 쪽은 0, 높은 쪽은 f로 채워 범위로 봅니다.
    const lo = parseInt(a.replaceAll("?", "0"), 16);
    const hi = parseInt((b ?? a).replaceAll("?", "f"), 16);
    for (let c = lo; c <= hi; c++) set.add(c);
  }
  return set;
}

// 코드 포인트 집합을 이어진 구간으로 묶은 unicode-range로 바꿉니다(예: ac00, ac01, ac02 → U+ac00-ac02).
function toRange(set) {
  const cps = [...set].sort((x, y) => x - y);
  const out = [];
  for (let i = 0; i < cps.length; i++) {
    let j = i;
    // 번호가 1씩 이어지는 동안 구간을 늘립니다.
    while (j + 1 < cps.length && cps[j + 1] === cps[j] + 1) j++;
    const hex = (c) => c.toString(16);
    out.push(i === j ? `U+${hex(cps[i])}` : `U+${hex(cps[i])}-${hex(cps[j])}`);
    i = j;
  }
  return out.join(", ");
}

// 원문에 적힌 이스케이프(JS의 \uAC00·\u{1F370}, HTML의 &#xAC00;·&#44032;)를 글자로 풉니다.
function unescapeAll(text) {
  // 글자 범위(0x10ffff)를 벗어난 값은 이스케이프가 아닌 것으로 보고 그대로 둡니다.
  const from = (code, raw) => (code <= 0x10ffff ? String.fromCodePoint(code) : raw);
  return text
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (raw, hex) => from(parseInt(hex, 16), raw))
    .replace(/\\u([0-9a-fA-F]{4})/g, (raw, hex) => from(parseInt(hex, 16), raw))
    .replace(/&#x([0-9a-fA-F]+);/g, (raw, hex) => from(parseInt(hex, 16), raw))
    .replace(/&#(\d+);/g, (raw, dec) => from(Number(dec), raw));
}

// 폴더 안의 모든 파일을 차례로 내어 줍니다. async function*: 하나씩 내어 주는(yield) 비동기 제너레이터라
// 호출하는 쪽이 for await … of로 한 파일씩 받습니다. 파일을 넘기면 그 파일 하나만 냅니다.
async function* walk(dir) {
  if (!(await stat(dir)).isDirectory()) {
    yield dir;
    return;
  }
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // 만든 글꼴 폴더와 node_modules는 훑지 않습니다. yield*: 하위 폴더의 결과를 그대로 이어 냅니다.
      if (file !== OUT && file !== REST && entry.name !== "node_modules") yield* walk(file);
    } else yield file;
  }
}

// 화면에 나올 수 있는 글자: 코드의 문자열·템플릿·JSX 글자와 JSON 등 자료 파일의 글자(주석은 뺌)
async function screenText() {
  // 설정에 따로 적어 둔 글자(extra)부터 넣고 시작합니다.
  const parts = [config.extra ?? ""];
  for (const dir of config.scan) {
    for await (const file of walk(path.join(ROOT, dir))) {
      // 테스트·스토리 파일의 글자는 화면에 나오지 않으므로 세지 않습니다.
      if (/\.(test|spec|stories)\.[jt]sx?$/.test(file)) continue;
      // 코드 파일(.js .mjs .cjs .ts .tsx …)
      if (/\.[cm]?[jt]sx?$/.test(file)) {
        const text = await readFile(file, "utf8");
        // TypeScript 파서가 없으면 Vite 파서로 문자열만 모으고, 그것도 못 읽으면 원문 전체를 셉니다.
        if (!AST) {
          parts.push(...((await jsStrings(text)) ?? [text]));
          continue;
        }
        // TypeScript 파서로 읽어 문자열·템플릿 조각·JSX 글자 마디의 글자를 모읍니다.
        const kind = /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
        const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, kind);
        const visit = (node) => {
          if (
            ts.isStringLiteralLike(node) ||
            ts.isTemplateHead(node) ||
            ts.isTemplateMiddle(node) ||
            ts.isTemplateTail(node) ||
            ts.isJsxText(node)
          )
            parts.push(node.text);
          ts.forEachChild(node, visit);
        };
        visit(source);
        // JSON: 이스케이프된 글자(\ud7a3 등)도 풀어서 세도록, 읽어서 문자열 값만 모읍니다. 깨진 JSON은 원문 전체를 셉니다.
      } else if (file.endsWith(".json")) {
        const text = await readFile(file, "utf8");
        const collect = (value) => {
          if (typeof value === "string") parts.push(value);
          else if (value && typeof value === "object") for (const item of Object.values(value)) collect(item);
        };
        try {
          collect(JSON.parse(text));
        } catch {
          parts.push(text);
        }
        // 그 밖의 자료 파일(설정의 dataExtensions: md, html 등)은 원문 전체를 셉니다.
      } else if (new RegExp(`\\.(${config.dataExtensions.join("|")})$`).test(file)) {
        parts.push(await readFile(file, "utf8"));
      }
    }
  }
  // 모은 글을 글자 하나씩 돌며 코드 포인트를 모읍니다. for … of 는 이모지 같은 긴 글자도 한 글자로 돕니다.
  const set = new Set();
  for (const ch of unescapeAll(parts.join(""))) {
    const cp = ch.codePointAt(0);

    // 영문·숫자(ASCII, 0x7e 이하)는 영문 글꼴이 맡으므로 뺍니다.
    if (cp > 0x7e) set.add(cp);
  }
  return set;
}

// 글꼴 파일에 든 글자의 코드 포인트 집합(cmap: 글자 번호 → 글자 모양 표). harfbuzz로 읽습니다.
function cmapOf(sfnt) {
  const face = new Face(new Blob(sfnt), 0);
  const set = new Set(face.collectUnicodes());
  return set;
}

// @font-face 규칙 한 줄을 만듭니다. font-display:swap — 글꼴을 받는 동안 기본 글꼴로 먼저 보여 줍니다.
const fontFace = (family, weight, url, range) =>
  `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;` +
  `src:url('${url}') format('woff2');unicode-range:${range}}`;

// 화면 글자, 확인 모드에서 빠진 글자 목록, 확인한 글자 수
const screen = await screenText();
const missing = [];
let checked = 0;

// 설정의 글꼴마다
for (const font of config.fonts) {
  const { family, slug } = font;
  const dir = path.join(OUT, slug);
  const restDir = path.join(REST, slug);
  await mkdir(dir, { recursive: true });
  await mkdir(restDir, { recursive: true });
  // 화면 글자 파일의 CSS 규칙, 이번에 쓴 파일 목록, 조각 파일의 CSS 규칙
  const uiRules = [];
  const written = [];
  const restRules = [];
  // 확인 모드: 지금 있는 CSS를 읽어 둡니다(선언된 unicode-range와 견주려고).
  const existingUi =
    CHECK && existsSync(path.join(OUT, `${slug}.css`)) ? await readFile(path.join(OUT, `${slug}.css`), "utf8") : "";

  // 굵기마다(400, 700 등)
  for (const [weight, src] of Object.entries(font.weights)) {
    const original = await readFile(path.join(ROOT, src));
    // 원본 글꼴에 있는 글자만 담을 수 있으므로, 화면 글자 가운데 원본에 있는 것만 고릅니다.
    const cmap = cmapOf(await fontverter.convert(original, "sfnt"));
    const ui = new Set([...screen].filter((cp) => cmap.has(cp)));

    // 확인 모드: CSS의 unicode-range와 실제 화면 글자 파일의 글자 목록을 모두 확인합니다.
    if (CHECK) {
      const rule = existingUi.split("\n").find((line) => line.includes(`font-weight:${weight};`));
      const declared = rule ? parseRange(rule.match(/unicode-range:([^}]+)/)[1]) : new Set();
      const uiPath = path.join(dir, `${slug}-${weight}-ui.woff2`);
      if (!existsSync(uiPath)) {
        missing.push(`${family} ${weight}: ${path.relative(ROOT, uiPath)} 파일이 없습니다`);
        continue;
      }
      const inFile = cmapOf(await fontverter.convert(await readFile(uiPath), "sfnt"));
      // CSS에 선언되지 않았거나 파일에 없는 글자 = 빠진 글자
      const lack = [...ui].filter((cp) => !declared.has(cp) || !inFile.has(cp));
      if (lack.length) missing.push(`${family} ${weight}: ${String.fromCodePoint(...lack)}`);
      checked = Math.max(checked, ui.size);
      continue;
    }

    // ① 화면 글자 파일: 원본에서 화면 글자만 남겨(subset) woff2로 씁니다.
    const uiName = `${slug}-${weight}-ui.woff2`;
    const uiFont = await subsetFont(original, String.fromCodePoint(...ui), {
      targetFormat: "woff2",
    });
    await writeFile(path.join(dir, uiName), uiFont);
    written.push(path.join(dir, uiName));
    uiRules.push(fontFace(family, weight, `./${slug}/${uiName}`, toRange(ui)));

    // ② 조각 파일: 묶음표의 조각마다, 원본에 있는 글자만 담아 씁니다.
    for (const [index, range] of SLICES.entries()) {
      const inFont = [...parseRange(range)].filter((cp) => cmap.has(cp));
      if (!inFont.length) continue;
      // 조각 번호는 세 자리로 맞춥니다(007). 파일이 이름순으로 놓이게.
      const name = `${slug}-${weight}-${String(index).padStart(3, "0")}.woff2`;

      // 이미 있는 조각은 건너뜁니다. 이름을 바꾸는 글꼴은 이전 실행에서 이름 바꾸기가 실패했을 수 있어 늘 다시 만듭니다.
      if (ALL || font.rename || !existsSync(path.join(restDir, name))) {
        const piece = await subsetFont(original, String.fromCodePoint(...inFont), { targetFormat: "woff2" });
        await writeFile(path.join(restDir, name), piece);
        written.push(path.join(restDir, name));
      }

      // 화면 글자 파일에 있는 글자는 빼서, 같은 글자를 두 파일에서 받지 않게 합니다.
      const rest = new Set(inFont.filter((cp) => !ui.has(cp)));
      if (rest.size)
        restRules.push({
          index,
          weight,
          rule: fontFace(family, weight, `./${slug}/${name}`, toRange(rest)),
        });
    }
    console.log(`${family} ${weight}: 화면 글자 ${ui.size}자 (${(uiFont.length / 1024).toFixed(1)}KB)`);
  }

  // 확인 모드는 파일을 쓰지 않습니다.
  if (CHECK) continue;
  await writeFile(path.join(OUT, `${slug}.css`), `${HEADER}${uiRules.join("\n")}\n`);

  // 같은 조각 번호의 굵기들을 이웃하게 두어 gzip이 반복되는 unicode-range를 줄이게 합니다.
  restRules.sort((a, b) => a.index - b.index || Number(a.weight) - Number(b.weight));
  await writeFile(path.join(REST, `${slug}-rest.css`), `${HEADER}${restRules.map((r) => r.rule).join("\n")}\n`);

  // OFL 예약 이름이 있는 글꼴은 줄인 파일의 이름표도 바꿉니다(fontTools 필요: pip install fonttools brotli).
  // 마루 부리는 "이름을 바꾸지 않고는 고친 파일을 배포할 수 없다"는 조건이 있어 ZeroSerif로 바꿉니다.
  if (font.rename && written.length)
    execFileSync("python3", [path.join(ROOT, "scripts/fonts/rename-font.py"), family, ...written], {
      stdio: "inherit",
    });
}

if (CHECK) {
  // 확인 모드의 결과: 빠진 글자가 있으면 무엇이 빠졌는지 알려 주고 실패(종료 코드 1)
  if (missing.length) {
    console.error(`화면 글자 파일에 없는 글자가 있습니다. pnpm fonts로 다시 만드세요.\n${missing.join("\n")}`);
    process.exit(1);
  }
  console.log(`OK: 화면 글자 ${checked}자가 모두 화면 글자 파일에 있습니다.`);
}
