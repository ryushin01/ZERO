// 서비스 워커(dist/sw.js)를 만드는 스크립트. `pnpm build`가 게임과 백오피스를 빌드한 뒤에 부릅니다.
//
// 왜 빌드 뒤에 만드나: 서비스 워커는 "미리 받아 둘 파일 목록"을 알아야 하는데,
// 묶음 파일 이름에는 빌드할 때 정해지는 해시가 붙습니다(예: codex-BhDrWQnD.js).
// 그래서 빌드가 끝난 dist 폴더를 읽어 목록을 만들고, scripts/sw/worker.js 맨 위에 붙여 내보냅니다.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** 빌드 결과물 폴더. 테스트에서는 다른 폴더를 넘겨 씁니다. */
const DIST = fileURLToPath(new URL("../../dist/", import.meta.url));

/**
 * 첫 화면에 쓰는 글꼴만 미리 받습니다: 한글 화면 글자 파일(…-ui-…)과 영문 제목 글꼴의 라틴 400·700·800.
 * 나머지 글꼴 조각(수백 개)은 화면에서 쓸 때 서비스 워커가 넣어 둡니다.
 */
const FIRST_FONT = /-ui-[\w-]+\.woff2$|alegreya-sc-latin-(400|700|800)-normal-[\w-]+\.woff2$/;

/**
 * 폴더에서 미리 받을 파일의 주소 목록을 만듭니다. 폴더가 없으면 빈 목록입니다(백오피스를 빌드하지 않았을 때).
 * @param {string} dist 빌드 결과물 폴더(끝에 `/`)
 * @param {string} base 그 폴더의 주소(`/assets/`, `/backoffice/assets/`)
 * @returns {string[]}
 */
function assetUrls(dist, base) {
  const dir = `${dist}${base.slice(1)}`;
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => /\.(js|css)$/.test(file) || FIRST_FONT.test(file))
    .toSorted()
    .map((file) => `${base}${file}`);
}

/**
 * 미리 받을 주소 목록: 게임 문서와 모든 화면의 코드·CSS·첫 화면 글꼴, 백오피스 문서와 코드·CSS.
 * 그림(`/illust`, `/art`)은 넣지 않습니다. 천 장이 넘어 처음 방문이 무거워지므로 본 그림만 쌓입니다.
 * @param {string} [dist]
 * @returns {string[]}
 */
export function precacheList(dist = DIST) {
  const game = assetUrls(dist, "/assets/");
  const backoffice = assetUrls(dist, "/backoffice/assets/");
  return ["/", ...game, ...(backoffice.length ? ["/backoffice/", ...backoffice] : [])];
}

/**
 * 서비스 워커 파일 내용을 만듭니다. VERSION은 목록의 해시라, 배포 내용이 바뀌면 sw.js도 바뀌어
 * 브라우저가 새 워커를 설치합니다(브라우저는 sw.js가 한 바이트라도 다르면 새 워커로 봄).
 * @param {string[]} precache
 * @returns {string}
 */
export function workerSource(precache) {
  const version = createHash("sha256").update(precache.join("\n")).digest("hex").slice(0, 12);
  const worker = readFileSync(new URL("./worker.js", import.meta.url), "utf8");
  return `const VERSION = ${JSON.stringify(version)};\nconst PRECACHE = ${JSON.stringify(precache)};\n${worker}`;
}

// 이 파일을 직접 실행했을 때만 dist/sw.js를 씁니다(테스트에서 가져올 때는 쓰지 않음).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const precache = precacheList();
  writeFileSync(`${DIST}sw.js`, workerSource(precache));
  console.log(`sw.js: 미리 받을 파일 ${precache.length}개`);
}
