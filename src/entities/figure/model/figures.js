// 신·영웅·몬스터와 신화 계열 자료. Ark에서 가져온 JSON과 ZERO가 더한 전설 확장을 한 목록으로 합칩니다.

// `with { type: "json" }`(import 속성): 이 파일이 JSON임을 밝혀 자바스크립트 객체로 가져옵니다.
// 이 세 파일은 첫 화면부터 쓰므로 묶음에 함께 들어갑니다.
import figureData from "../data/figures.json" with { type: "json" };

// 전설 확장 가운데 게임이 쓰는 것만 담은 파일(pnpm legends). 원본은 scripts/legends/legends.json입니다.
import legendData from "../data/legends.json" with { type: "json" };
import pantheonData from "../data/pantheons.json" with { type: "json" };

import { lazyModule } from "#shared/lib/index.js";

/**
 * 이 파일이 다루는 자료의 모양(타입)입니다. 타입스크립트의 type 선언을 JSDoc 주석으로 적은 것입니다.
 * - Continent: 대륙 / Pantheon: 신화 계열(그리스 신화 등) / Figure: 인물 한 명
 * - Source: Ark에서 가져온 기록인지, ZERO가 더한 전설 확장인지
 * - Credit·Art: Ark 소장 자료 그림과 그 출처
 * (`a?: T`의 물음표는 "없을 수도 있는 속성"입니다)
 * @typedef {"asia" | "europe" | "africa" | "americas" | "oceania"} Continent
 * @typedef {{ slug: string, name: string, nameEn: string, region: string, continent: Continent, eraLabel: string, eraYear: number, summary: string }} Pantheon
 * @typedef {"ark" | "zero"} Source Ark에서 가져온 기록인지, ZERO가 더한 전설 확장인지
 * @typedef {{
 *   slug: string, pantheonSlug: string, name: string, nameEn: string, epithet: string, domains: string[], summary?: string, order: number,
 *   source?: Source, rarity?: "common" | "rare" | "legend", description?: string[], wiki?: string,
 *   kind?: "god" | "hero" | "monster" | "other", grade?: "divine" | "spirit" | "common" | null,
 * }} Figure
 * @typedef {{ artist: string | null, license: string, licenseUrl: string | null, sourceUrl: string }} Credit 저작자를 알 수 없으면 artist가 null
 * @typedef {{ src: string, title: string, alt: string, holder: string | null, dateLabel: string | null, credit: Credit }} Art
 */

// Ark에 이미 있는 계열·인물의 slug 모음. Set은 "들어 있는지"를 빠르게 확인하는 자료 구조입니다.
const arkPantheonSlugs = new Set(/** @type {Pantheon[]} */ (pantheonData).map((p) => p.slug));
const arkFigureSlugs = new Set(/** @type {Figure[]} */ (figureData).map((f) => f.slug));

// 전설 확장에서 Ark로 옮겨 간 인물은 희귀도만 전설 확장의 것을 따릅니다.
const legendRarity = /** @type {Record<string, Figure["rarity"]>} */ (legendData.rarity);

/**
 * 신화 계열: Ark에서 가져온 계열(오래된 문헌 순) 뒤에, 아직 Ark에 없는 ZERO 전설 확장의 계열을 붙입니다.
 * 배열 안의 `...`(전개)는 다른 배열의 항목을 이 배열에 펼쳐 넣습니다.
 * @type {(Pantheon & { source?: Source, wiki?: string })[]}
 */
export const PANTHEONS = [
  .../** @type {Pantheon[]} */ (pantheonData).map((p) => ({ ...p, source: /** @type {Source} */ ("ark") })),
  .../** @type {Pantheon[]} */ (legendData.pantheons)
    // Ark에 이미 있는 계열은 빼서 겹치지 않게 합니다.
    .filter((p) => !arkPantheonSlugs.has(p.slug))
    .map((p) => ({ ...p, source: /** @type {Source} */ ("zero") })),
];

/**
 * 신과 영웅: Ark의 기록 뒤에 ZERO 전설 확장(아서왕 전설, 인도 서사시의 영웅 등)을 붙입니다.
 * 전설 확장은 Ark와 같은 모양으로 두어, 나중에 Ark로 그대로 옮길 수 있습니다.
 * @type {Figure[]}
 */
export const FIGURES = [
  .../** @type {Figure[]} */ (figureData).map((f) => ({
    ...f,
    // Object.hasOwn(객체, 열쇠): 그 객체가 직접 가진 열쇠인지 확인합니다(물려받은 것 제외).
    rarity: Object.hasOwn(legendRarity, f.slug) ? legendRarity[f.slug] : undefined,
    source: /** @type {Source} */ ("ark"),
  })),
  .../** @type {Figure[]} */ (legendData.figures)
    .filter((f) => !arkFigureSlugs.has(f.slug))
    .map((f) => ({ ...f, source: /** @type {Source} */ ("zero") })),
];

/** Ark에서 가져온 신과 영웅의 수 */
export const ARK_FIGURE_COUNT = figureData.length;

/**
 * 카드 상세에서만 쓰는 Ark의 긴 기록. 첫 화면 묶음에서 빼고 따로 받습니다(보통 첫 화면 뒤에 미리 받아 둠).
 * - 소장 자료(약 160 KB): 신마다 대표 자료 그림의 설명과 출처
 * - 소개(약 150 KB): 신마다 한두 문장의 소개
 */
const arkArt = lazyModule(() => import("../data/art.json", { with: { type: "json" } }));
const arkSummaries = lazyModule(() => import("../data/summaries.json", { with: { type: "json" } }));

// Ark 소장 자료를 받습니다. 여러 번 불러도 한 번만 받습니다.
/** @returns {Promise<Record<string, Art>>} */
export const loadArkArt = () => /** @type {Promise<Record<string, Art>>} */ (arkArt.load());

/** Ark 소장 자료를 이미 받았는지 */
export const isArkArtLoaded = () => arkArt.get() !== null;

// Ark의 신 소개를 받습니다. 여러 번 불러도 한 번만 받습니다.
/** @returns {Promise<Record<string, string>>} */
export const loadSummaries = () => /** @type {Promise<Record<string, string>>} */ (arkSummaries.load());

// `@type {const}`: 배열을 "이 다섯 글자만 들어 있는 고정 목록"으로 다뤄, 오타를 타입 검사가 잡게 합니다.
export const CONTINENTS = /** @type {const} */ (["asia", "europe", "africa", "americas", "oceania"]);

// 대륙의 한글 이름
/** @type {Record<Continent, string>} */
export const CONTINENT_LABEL = {
  asia: "아시아",
  europe: "유럽",
  africa: "아프리카",
  americas: "아메리카",
  oceania: "오세아니아",
};

// slug로 바로 찾기 위한 표(Map). 배열에서 find로 매번 훑는 것보다 빠릅니다.
const pantheonBySlug = new Map(PANTHEONS.map((p) => [p.slug, p]));
const figureBySlug = new Map(FIGURES.map((f) => [f.slug, f]));

/** @param {string} slug */
export const getPantheon = (slug) => pantheonBySlug.get(slug);
/** @param {string} slug */
export const getFigure = (slug) => figureBySlug.get(slug);
/** @param {string} slug */
// Ark 소장 자료. 자료가 없는 신이거나 아직 받지 않았으면 undefined (loadArkArt)
export const getArt = (slug) => /** @type {Record<string, Art> | null} */ (arkArt.get())?.[slug];
/**
 * 신의 소개. 전설 확장의 인물은 바로, Ark의 인물은 소개를 받은 뒤에 돌려줍니다. 아직 받지 않았으면 undefined (loadSummaries)
 * @param {string} slug
 * @returns {string | undefined}
 */
export const getSummary = (slug) =>
  getFigure(slug)?.summary ?? /** @type {Record<string, string> | null} */ (arkSummaries.get())?.[slug];
// 한 계열의 인물들(Ark가 정한 순서대로). filter가 새 배열을 만들므로 sort가 원본을 바꾸지 않습니다.
/** @param {string} pantheonSlug */
export const figuresOf = (pantheonSlug) =>
  FIGURES.filter((f) => f.pantheonSlug === pantheonSlug).sort((a, b) => a.order - b.order);

// Ark와 같은 분류 이름. 신수·영수는 등급을 함께 적습니다.
// Pick<Figure, "kind" | "grade">: Figure에서 두 속성만 골라 낸 타입(인물 전체를 넘기지 않아도 됨)
/** @param {Pick<Figure, "kind" | "grade">} figure */
export function kindLabel({ kind = "god", grade = null }) {
  // 객체를 만들자마자 [kind]로 값을 하나 꺼내는 짧은 조회표 표현
  const label = { god: "신", hero: "영웅", monster: "몬스터", other: "그 밖의 존재" }[kind];
  if (kind === "monster" && grade && grade !== "common") return `${label} · ${grade === "divine" ? "신수" : "영수"}`;
  return label;
}
