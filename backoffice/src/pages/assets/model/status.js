/**
 * 「교체 현황」 화면의 집계. 지금 배포본이 쓰는 그림·모델을 대상마다 모읍니다(읽기 전용, 바꾸는 기능 없음).
 * 그림은 `art/custom/`의 교체 그림(`pnpm art`), 모델은 `public/models`·`public/tiles`·`public/enemies`(`pnpm models`)가 만든 목록을 읽습니다.
 *
 * @typedef {"figure" | "enemy" | "field" | "arm" | "card"} ArtKind
 * @typedef {{ key: string, kind: ArtKind, name: string, source: "custom" | "default" | null }} ArtRow
 *   source: custom 교체 그림 / default 기본 그림(Commons, 히든 카드는 허락받은 파일) / null 그림 없음
 * @typedef {{ kind: ArtKind, label: string, total: number, custom: number, fallback: number, missing: number }} ArtSummary
 */
import { ARMAMENTS, HIDDEN_ARMAMENTS } from "#entities/armament/index.js";
import { BATTLEFIELDS } from "#entities/battlefield/index.js";
import { BASIC_CARDS, HIDDEN_ART, HIDDEN_CARDS } from "#entities/card/index.js";
import { ENEMIES } from "#entities/enemy/index.js";
import { FIGURES } from "#entities/figure/index.js";
import { TERRAINS } from "#pages/skirmish/model/terrains.js";
import { artworkAttrs, artworkSource, fileAttrs } from "#shared/ui/artwork/index.js";
import { ARM_MODELS, ENEMY_MODELS, FIGURE_MODELS, TILE_MODELS } from "#widgets/battle-stage/model/models.js";

/** 종류의 한글 이름(표의 순서대로) */
export const ART_KINDS = /** @type {const} */ ([
  ["figure", "신·영웅·몬스터 카드"],
  ["enemy", "괴물"],
  ["field", "전장"],
  ["arm", "무구"],
  ["card", "사서의 기본 카드"],
]);

/** 히든 카드의 인물 slug → 따로 둔 그림이 있는지(교체 그림이 없으면 이 파일을 씀) */
const HIDDEN_SLUGS = new Set(HIDDEN_CARDS.filter((c) => c.figureSlug && HIDDEN_ART[c.id]).map((c) => c.figureSlug));

/**
 * 그림 대상 전부: `scripts/custom-art.mjs`의 knownKeys와 같은 목록(art/custom에 넣을 수 있는 이름).
 * @returns {ArtRow[]}
 */
export function artRows() {
  /** @type {[ArtKind, string, string][]} */
  const targets = [
    ...FIGURES.map((f) => /** @type {[ArtKind, string, string]} */ (["figure", f.slug, f.name])),
    ...HIDDEN_CARDS.filter((c) => c.figureSlug).map(
      (c) => /** @type {[ArtKind, string, string]} */ (["figure", /** @type {string} */ (c.figureSlug), c.name]),
    ),
    ...ENEMIES.map((e) => /** @type {[ArtKind, string, string]} */ (["enemy", e.id, e.name])),
    ...BATTLEFIELDS.map((f) => /** @type {[ArtKind, string, string]} */ (["field", f.id, f.name])),
    ...[...ARMAMENTS, ...HIDDEN_ARMAMENTS].map((a) => /** @type {[ArtKind, string, string]} */ (["arm", a.id, a.name])),
    ...BASIC_CARDS.map((c) => /** @type {[ArtKind, string, string]} */ (["card", c.id, c.name])),
  ];
  return targets.map(([kind, id, name]) => {
    const key = `${kind}:${id}`;
    const found = artworkSource(key);
    // 히든 카드는 Commons 그림 대신 허락받은 파일이 기본 그림입니다.
    const source =
      found === "custom" ? "custom" : found || (kind === "figure" && HIDDEN_SLUGS.has(id)) ? "default" : null;
    return { key, kind, name, source };
  });
}

/** 히든 카드의 인물 slug → 따로 둔 그림 파일 */
const HIDDEN_FILES = new Map(
  HIDDEN_CARDS.filter((c) => c.figureSlug && HIDDEN_ART[c.id]).map((c) => [c.figureSlug, HIDDEN_ART[c.id]]),
);

/**
 * 대상의 지금 그림을 작게 보일 img 속성(그림이 없으면 null). 교체 그림 > Commons 그림 > 히든 카드의 그림 파일 순입니다.
 * @param {ArtRow} row @returns {import("#shared/ui/artwork/index.js").ArtworkAttrs | null}
 */
export function thumbOf(row) {
  const attrs = artworkAttrs(row.key, { sizes: "48px" });
  if (attrs) return attrs;
  const hidden = row.kind === "figure" ? HIDDEN_FILES.get(row.key.slice("figure:".length)) : undefined;
  return hidden ? fileAttrs(hidden) : null;
}

/**
 * 종류마다 대상 수·교체 그림·기본 그림·그림 없음
 * @param {ArtRow[]} rows @returns {ArtSummary[]}
 */
export const artSummary = (rows) =>
  ART_KINDS.map(([kind, label]) => {
    const mine = rows.filter((row) => row.kind === kind);
    return {
      kind,
      label,
      total: mine.length,
      custom: mine.filter((row) => row.source === "custom").length,
      fallback: mine.filter((row) => row.source === "default").length,
      missing: mine.filter((row) => row.source === null).length,
    };
  });

/**
 * 3D 모델 현황: 육각 칸은 지형 12종마다(모델이 없으면 null = 육각기둥), 인물·괴물은 모델이 있는 것만.
 * @param {{ figures?: Record<string, string>, tiles?: Record<string, string>, enemies?: Record<string, string>, arms?: Record<string, string> }} [lists] 바꿔 넣을 목록(테스트용)
 */
export function modelStatus({
  figures = FIGURE_MODELS,
  tiles = TILE_MODELS,
  enemies = ENEMY_MODELS,
  arms = ARM_MODELS,
} = {}) {
  /** @type {Map<string, string>} */
  const figureName = new Map(FIGURES.map((f) => [f.slug, f.name]));
  for (const card of HIDDEN_CARDS) if (card.figureSlug) figureName.set(card.figureSlug, card.name);
  const enemyName = new Map(ENEMIES.map((e) => [e.id, e.name]));
  const allArms = [...ARMAMENTS, ...HIDDEN_ARMAMENTS];
  const armName = new Map(allArms.map((a) => [a.id, a.name]));
  return {
    tiles: Object.entries(TERRAINS).map(([terrain, info]) => ({
      terrain,
      label: info.label,
      file: tiles[terrain] ?? null,
    })),
    figures: Object.entries(figures).map(([slug, file]) => ({ id: slug, name: figureName.get(slug) ?? slug, file })),
    figureTotal: FIGURES.length,
    enemies: Object.entries(enemies).map(([id, file]) => ({ id, name: enemyName.get(id) ?? id, file })),
    enemyTotal: ENEMIES.length,
    arms: Object.entries(arms).map(([id, file]) => ({ id, name: armName.get(id) ?? id, file })),
    armTotal: allArms.length,
  };
}
