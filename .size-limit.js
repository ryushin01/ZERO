// 첫 화면에서 받는 JS·CSS의 크기 예산.
// 화면별 코드 분할 뒤에는 첫 화면이 한 파일이 아니므로, 빌드 매니페스트(dist/.vite/manifest.json)에서
// 진입 묶음과 그것이 정적으로 가져오는 묶음을 모두 모아 합친 크기를 잽니다. (다른 화면은 들어갈 때 받으므로 빼고)
import { existsSync, readFileSync } from "node:fs";

const MANIFEST = "dist/.vite/manifest.json";

/**
 * 문서의 진입 묶음과 그것이 정적으로 가져오는 묶음
 * @param {string} [manifestPath] 빌드 매니페스트 @param {string} [dir] 매니페스트의 파일 경로가 기대는 폴더
 */
function firstScreen(manifestPath = MANIFEST, dir = "dist") {
  if (!existsSync(manifestPath)) throw new Error(`${manifestPath}가 없습니다. 먼저 pnpm build를 실행하세요.`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const entry = Object.keys(manifest).find((key) => manifest[key].isEntry);
  const chunks = new Set();
  const css = new Set();
  const walk = (key) => {
    if (chunks.has(key)) return;
    chunks.add(key);
    for (const file of manifest[key].css ?? []) css.add(`${dir}/${file}`);
    for (const next of manifest[key].imports ?? []) walk(next);
  };
  walk(entry);
  return { js: [...chunks].map((key) => `${dir}/${manifest[key].file}`), css: [...css] };
}

/**
 * 전장 3D 묶음: 전장에 처음 들어갈 때 받는 Babylon.js 장면과 그것이 정적으로 가져오는 묶음.
 * 첫 화면과 판·듀얼 화면이 이미 받은 묶음은 빼고, Babylon 때문에 더 받는 몫만 잽니다.
 */
function battleStage() {
  const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
  const reach = (start) => {
    const seen = new Set();
    const walk = (key) => {
      if (!key || seen.has(key)) return;
      seen.add(key);
      for (const next of manifest[key].imports ?? []) walk(next);
    };
    walk(start);
    return seen;
  };
  const find = (part) => Object.keys(manifest).find((key) => key.endsWith(part));
  const stage = find("widgets/battle-stage/ui/scene.js");
  if (!stage) throw new Error("전장 3D 장면 묶음(widgets/battle-stage/ui/scene.js)을 찾지 못했습니다.");
  const loaded = new Set(
    [
      Object.keys(manifest).find((key) => manifest[key].isEntry),
      find("pages/run/index.js"),
      find("pages/duel/index.js"),
    ]
      .filter(Boolean)
      .flatMap((key) => [...reach(key)]),
  );
  return [...reach(stage)].filter((key) => !loaded.has(key)).map((key) => `dist/${manifest[key].file}`);
}

const { js, css } = firstScreen();
// 운영 백오피스(/backoffice/)는 게임과 따로 빌드합니다(backoffice/vite.config.js). 게임 예산과 따로 잽니다.
const backoffice = firstScreen("dist/backoffice/.vite/manifest.json", "dist/backoffice");

export default [
  { name: "첫 화면 JS (진입 묶음과 함께 받는 묶음)", path: js, gzip: true, limit: "115 kB" },
  { name: "첫 화면 CSS", path: css, gzip: true, limit: "12 kB" },
  { name: "백오피스 JS (게임 데이터 묶음 포함)", path: backoffice.js, gzip: true, limit: "100 kB" },
  { name: "백오피스 CSS", path: backoffice.css, gzip: true, limit: "7 kB" },
  { name: "전장 3D JS (전장에 들어갈 때 받는 Babylon.js)", path: battleStage(), gzip: true, limit: "270 kB" },
];
