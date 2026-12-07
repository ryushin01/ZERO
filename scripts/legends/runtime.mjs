// 전설 확장 원본(scripts/legends/legends.json)에서 게임이 실행 중에 쓰는 것만 골라
// src/entities/figure/data/legends.json 에 씁니다.
//
//   pnpm legends
//
// - Ark에 아직 없는 계열과 인물: 모든 필드(소개 문단·위키 주소 포함)
// - Ark로 옮겨 간 인물: 희귀도만 (Ark의 순서로 정하면 아킬레우스 같은 영웅이 일반 카드가 되기 때문입니다)
//
// 원본 전체(149명의 소개 문단 등, 약 70 KB)를 첫 화면 묶음에 싣지 않으려는 것입니다.
// `pnpm sync:ark`도 끝에서 이 파일을 다시 만듭니다. 원본이나 Ark 데이터와 어긋나면 runtime.test.js가 실패합니다.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// 저장소 맨 위 폴더(이 파일은 scripts/legends/ 안이라 두 단계 위)
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

// 전설 확장 원본
export const SOURCE_FILE = join(root, "scripts/legends/legends.json");

// 게임이 읽는 파일
export const RUNTIME_FILE = join(root, "src/entities/figure/data/legends.json");

/** @param {string} path */
// JSON 파일을 읽어 값으로 바꿉니다.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/** @returns {string} */
// 게임이 읽는 파일의 내용을 글(JSON)로 만듭니다. 쓰기와 나누어 둔 것은 테스트가 "지금 파일과 같은지" 견주기 위해서입니다.
export function renderLegendRuntime() {
  const source = readJson(SOURCE_FILE);
  // Ark에 이미 있는 인물·계열의 slug(주소에 쓰는 영문 이름). Set이라 has()로 빠르게 확인합니다.
  const arkFigures = new Set(readJson(join(root, "src/entities/figure/data/figures.json")).map((f) => f.slug));
  const arkPantheons = new Set(readJson(join(root, "src/entities/figure/data/pantheons.json")).map((p) => p.slug));
  /** @type {Record<string, string>} */
  // Ark로 옮겨 간 인물은 희귀도만 남깁니다.
  const rarity = {};
  for (const figure of source.figures) if (arkFigures.has(figure.slug)) rarity[figure.slug] = figure.rarity;
  // Ark에 없는 계열·인물은 통째로 남깁니다.
  const runtime = {
    pantheons: source.pantheons.filter((p) => !arkPantheons.has(p.slug)),
    figures: source.figures.filter((f) => !arkFigures.has(f.slug)),
    rarity,
  };
  // 들여쓰기 2칸으로 보기 좋게 쓰고, 파일 끝에 줄바꿈을 둡니다(Prettier와 같은 모양).
  return `${JSON.stringify(runtime, null, 2)}\n`;
}

// 파일을 쓰고, 쓴 내용을 값으로 돌려줍니다.
export function writeLegendRuntime() {
  const text = renderLegendRuntime();
  writeFileSync(RUNTIME_FILE, text);
  return JSON.parse(text);
}

// 이 파일을 직접 실행했을 때만 파일을 씁니다.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { pantheons, figures, rarity } = writeLegendRuntime();
  console.log(
    `Ark에 없는 계열 ${pantheons.length}, 인물 ${figures.length}, Ark로 옮겨 간 인물의 희귀도 ${Object.keys(rarity).length}개를 썼습니다.`,
  );
}
