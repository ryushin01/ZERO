/**
 * 속성(元素): 신·영웅·괴물 등 모든 등장 개체가 주 속성을 하나씩 가집니다. 피해를 줄 때 공격하는 쪽과 받는 쪽의 속성으로 배율이 정해집니다.
 * 카드 효과를 정하는 여섯 계열(戰·守·智·生·死·天, entities/card의 aspects.js)과는 다른 체계입니다.
 *
 * - 1티어 무속성: 유신만. 빛·어둠에게 2배, 3티어에게 3배를 줍니다.
 * - 2티어 빛·어둠: 서로에게 1.5배, 3티어에게 1.5배를 줍니다.
 * - 3티어 여덟 속성: 저마다 유리한 상대 둘(1.5배)과 불리한 상대 둘(0.75배)이 있는 순환입니다.
 * - 낮은 티어가 높은 티어를 치면 줄어듭니다: 한 등급 차이 0.75배, 두 등급 차이 0.5배.
 * 속성이 없는 것(사서의 기본 카드, 플레이어 등)과의 싸움은 1배입니다.
 *
 * @typedef {"none" | "light" | "dark" | "fire" | "water" | "wind" | "earth" | "thunder" | "metal" | "wood" | "ice"} Element
 */

/** 속성마다 이름·표시 글자·티어 */
export const ELEMENTS = /** @type {Record<Element, { label: string, mark: string, tier: 1 | 2 | 3 }>} */ ({
  none: { label: "무속성", mark: "無", tier: 1 },
  light: { label: "빛", mark: "光", tier: 2 },
  dark: { label: "어둠", mark: "闇", tier: 2 },
  fire: { label: "불", mark: "火", tier: 3 },
  water: { label: "물", mark: "水", tier: 3 },
  wind: { label: "바람", mark: "風", tier: 3 },
  earth: { label: "대지", mark: "地", tier: 3 },
  thunder: { label: "뇌전", mark: "雷", tier: 3 },
  metal: { label: "금속", mark: "金", tier: 3 },
  wood: { label: "나무", mark: "木", tier: 3 },
  ice: { label: "얼음", mark: "氷", tier: 3 },
});

/** 3티어의 순환: 저마다 유리한 상대 둘. (모두 유리 2·불리 2가 되게 맞춘 표) */
export const BEATS = /** @type {Record<string, Element[]>} */ ({
  water: ["fire", "metal"],
  fire: ["ice", "thunder"],
  wood: ["earth", "water"],
  earth: ["metal", "thunder"],
  metal: ["wood", "ice"],
  thunder: ["wind", "wood"],
  wind: ["earth", "fire"],
  ice: ["wind", "water"],
});

/** 속성으로 쓸 수 있는 값인지(저장된 판 검사 등) @param {unknown} value @returns {value is Element} */
export const isElement = (value) => typeof value === "string" && Object.hasOwn(ELEMENTS, value);

/**
 * 공격하는 쪽이 받는 쪽에게 주는 피해의 배율
 * @param {Element | null | undefined} attacker @param {Element | null | undefined} defender
 * @returns {number}
 */
export function elementRate(attacker, defender) {
  if (!attacker || !defender) return 1;
  const a = ELEMENTS[attacker].tier;
  const d = ELEMENTS[defender].tier;
  // 낮은 티어가 높은 티어를 칠 때: 한 등급 0.75배, 두 등급 0.5배
  if (a > d) return a - d === 1 ? 0.75 : 0.5;
  // 무속성: 같은 무속성 1배, 빛·어둠 2배, 3티어 3배
  if (a === 1) return d === 1 ? 1 : d === 2 ? 2 : 3;
  // 빛·어둠: 3티어에게 1.5배, 서로에게 1.5배, 같은 속성끼리 1배
  if (a === 2) return d === 3 || attacker !== defender ? 1.5 : 1;
  // 3티어끼리: 순환
  if (BEATS[attacker]?.includes(defender)) return 1.5;
  if (BEATS[defender]?.includes(attacker)) return 0.75;
  return 1;
}

/** 배율을 사람이 읽는 말로(1배면 빈 글) @param {number} rate */
export const rateNote = (rate) => (rate > 1 ? `상성 ×${rate}` : rate < 1 ? `역상성 ×${rate}` : "");

// ── 인물의 속성 정하기 ────────────────────────────────────────────────────
// Ark의 관장 영역 낱말로 정합니다. 먼저 자연을 가리키는 낱말(바다·번개 등)을 영역 순서대로 찾고,
// 없으면 성격을 가리키는 낱말(전쟁·지혜 등)로, 그래도 없으면 신화권으로 정합니다.

/** 자연을 가리키는 영역 → 속성 */
const NATURE = /** @type {Record<Element, string[]>} */ ({
  none: [],
  light: ["태양", "해", "빛", "금성", "별", "해와 달", "낙원"],
  dark: [
    ...["저승", "죽음", "밤", "어둠", "지하 세계", "저승 안내", "저승길", "장례", "미라", "죽은 이"],
    ...[
      "죽음과 영생",
      "삶과 죽음",
      "역병",
      "악",
      "마귀",
      "공포",
      "독",
      "재앙",
      "파멸",
      "혼돈",
      "밤하늘",
      "죽음과 시험",
    ],
  ],
  fire: ["불", "화산", "화덕", "제사의 불", "대장장이"],
  water: [
    ...["물", "바다", "비", "강", "호수", "민물", "바닷물", "홍수", "물고기", "풍어", "항해와 고기잡이"],
    ...["나일강", "나일강의 범람", "치수", "물 다스리기", "해협", "소용돌이", "강과 호수", "늪", "물싸움", "섬"],
  ],
  wind: ["바람", "대기", "공기", "비행", "하늘을 나는 힘", "새", "비바람", "속도"],
  earth: [
    ...["대지", "산", "땅", "돌", "지진", "땅의 창조", "국토", "사막", "땅속의 부", "거대함", "거인"],
    ...["하늘과 땅", "농사", "곡식", "수확", "대지의 풍요", "목축", "풍요", "농경"],
  ],
  thunder: ["번개", "천둥", "하늘", "폭풍"],
  metal: [
    ...["쇠", "청동", "황금", "무기", "금세공", "대장장이 기술", "장인", "공예", "기술", "부", "재물"],
    ...["보물", "장사", "상업", "시장", "마법 반지", "장사의 번성", "기술과 재주"],
  ],
  wood: [
    ...["숲", "나무", "새싹", "씨앗", "봄", "약초", "포도", "포도주", "벼", "벼농사", "옥수수", "카사바"],
    ...["곡식의 싹", "삼나무 숲", "숲과 들판", "들판과 숲", "야생", "동물", "짐승", "사냥", "생명", "출산"],
    ...["재생", "탄생", "젊음", "불로의 사과", "뱀"],
  ],
  ice: ["겨울", "서리 거인", "북쪽", "북쪽 땅", "얼음", "눈", "달"],
});

/** 성격을 가리키는 영역 → 속성 */
const TEMPER = /** @type {Record<Element, string[]>} */ ({
  none: [],
  light: [
    ...["정의", "선", "질서", "신들의 질서", "법", "법과 질서", "심판", "희망", "평화", "태평", "상서", "신앙"],
    ...["덕", "어짊", "청렴", "순결", "창조", "인류 창조", "사람의 창조", "신들의 왕", "태초", "불멸", "영생"],
    ...[
      "치유",
      "의술",
      "의약",
      "약",
      "병 막이",
      "액막이",
      "악귀 퇴치",
      "악을 물리침",
      "귀신 쫓기",
      "요괴 퇴치",
      "오니 퇴치",
    ],
  ],
  dark: ["복수", "배신", "증오", "파괴", "저주", "탐욕", "욕심", "유혹", "폭정", "도둑", "약탈", "오만", "교만"],
  fire: ["전쟁", "용기", "힘", "용맹", "분노", "정복", "싸움", "무예", "영웅", "모험", "전쟁의 전략", "무모함"],
  water: [
    ...["사랑", "아름다움", "혼인", "결혼", "어머니", "모성", "여성", "가정", "슬픔", "애도", "꿈", "기억"],
    ...["변신", "욕망", "정절", "궁정의 사랑", "보살핌", "임신", "아기", "자손", "직조", "베 짜기"],
  ],
  wind: [
    ...["음악", "시", "노래", "춤", "예술", "웅변", "말재주", "궁술", "활", "활쏘기", "자유", "영감", "여행"],
    ...["전령", "소식", "전언", "길", "심부름", "웃음", "즐거움", "축제", "연극", "속임수", "꾀", "장난"],
  ],
  earth: [
    ...["수호", "보호", "인내", "가정의 수호", "마을 수호", "마을의 수호", "건국", "문명", "시조", "조상"],
    ...["건축", "집", "나라 지키기", "나라 만들기", "인간의 수호", "소녀의 수호", "경계", "파수", "문지기", "문"],
  ],
  thunder: [],
  metal: ["왕권", "권력", "통치", "다스림", "주재", "맹세", "계약", "충성", "충절", "무적", "기사도", "명예", "정치"],
  wood: ["행운", "복"],
  ice: [
    ...["지혜", "학문", "가르침", "기록", "문자", "예언", "예지", "예지몽", "점술", "신탁", "점", "생각"],
    ...["시간", "운명", "마법", "세이드 마법", "주술", "고행", "시험", "달력", "선견지명"],
  ],
});

/** 낱말 → 속성 찾기표 @param {Record<Element, string[]>} table */
const lookup = (table) =>
  new Map(
    /** @type {[string, Element][]} */ (
      Object.entries(table).flatMap(([element, words]) => words.map((w) => [w, element]))
    ),
  );
const NATURE_OF = lookup(NATURE);
const TEMPER_OF = lookup(TEMPER);

/** 아는 낱말이 없을 때 신화권으로 정하는 속성(추운 땅의 신화는 얼음) */
const BY_PANTHEON = /** @type {Record<string, Element>} */ ({
  norse: "ice",
  finnish: "ice",
  slavic: "ice",
  inuit: "ice",
});

/**
 * 영역 낱말만으로는 신화 속 모습과 어긋나는 인물을 손으로 정한 표.
 * (예: 아폴론은 영역에 태양이 없지만 빛의 신 포이보스로 알려져 있음)
 */
const OVERRIDES = /** @type {Record<string, Element>} */ ({
  apollo: "light",
  shiva: "fire",
  odin: "ice",
  isis: "water",
  loki: "fire",
  xiwangmu: "wood",
  medusa: "earth",
  euryale: "earth",
  minotaur: "earth",
});

/**
 * 인물의 속성
 * @param {string} slug @param {string[]} domains 영역(앞에 적힌 것이 그 인물을 더 잘 나타냄) @param {string | null} pantheonSlug
 * @returns {Element}
 */
export function elementOf(slug, domains, pantheonSlug) {
  if (OVERRIDES[slug]) return OVERRIDES[slug];
  for (const table of [NATURE_OF, TEMPER_OF]) {
    const hit = domains.find((domain) => table.has(domain));
    if (hit) return /** @type {Element} */ (table.get(hit));
  }
  return BY_PANTHEON[pantheonSlug ?? ""] ?? "earth";
}

/**
 * 속성 한 줄 설명: 표시 글자·이름과 무엇에 강하고 약한지(카드 상세·도감·피규어 게임이 씀)
 * @param {Element} element
 */
export function elementText(element) {
  const info = ELEMENTS[element];
  const name = (/** @type {Element} */ e) => ELEMENTS[e].label;
  if (info.tier === 1) return `${info.mark} ${info.label} — 빛·어둠에게 2배, 그 밖의 속성에게 3배`;
  if (info.tier === 2)
    return `${info.mark} ${info.label} — ${element === "light" ? "어둠" : "빛"}과 여덟 속성에게 1.5배, 무속성에게는 0.75배`;
  const weakTo = /** @type {Element[]} */ (Object.keys(BEATS)).filter((other) => BEATS[other].includes(element));
  return `${info.mark} ${info.label} — 강함: ${BEATS[element].map(name).join("·")} · 약함: ${weakTo.map(name).join("·")}`;
}
