/**
 * 신의 관장 영역(Ark의 domains)을 여섯 속성으로 묶습니다.
 * 카드 효과는 이 속성으로 정해지므로, 같은 신이라면 Ark에서 읽은 성격이 카드에도 그대로 드러납니다.
 * 예: 아레스의 영역 "전쟁" → war(전투) 속성 → 피해를 주는 카드
 *
 * @typedef {"war" | "guard" | "wisdom" | "life" | "doom" | "sky"} Aspect
 */

// 속성마다의 표시 글자(한자), 한글·영문 이름, 한 줄 설명
/** @type {Record<Aspect, { mark: string, label: string, en: string, summary: string }>} */
export const ASPECTS = {
  war: { mark: "戰", label: "전투", en: "WAR", summary: "적에게 피해를 줍니다." },
  guard: { mark: "守", label: "수호", en: "WARD", summary: "방어를 쌓아 피해를 막습니다." },
  wisdom: { mark: "智", label: "지혜", en: "LORE", summary: "카드를 더 뽑습니다." },
  life: { mark: "生", label: "생명", en: "LIFE", summary: "체력을 되찾습니다." },
  doom: { mark: "死", label: "죽음", en: "DOOM", summary: "침식과 취약으로 적을 무너뜨립니다." },
  sky: { mark: "天", label: "하늘", en: "SKY", summary: "힘을 키우거나 빛으로 모두를 칩니다." },
};

// 속성마다 그 속성에 드는 영역 낱말. Ark에 새 낱말이 생기면 여기에 더해 속성을 정해 줍니다.
/** @type {Record<Aspect, string[]>} */
export const ASPECT_DOMAINS = {
  war: [
    "전쟁",
    "전쟁의 전략",
    "번개",
    "천둥",
    "힘",
    "폭풍",
    "바람",
    "사냥",
    "궁술",
    "용기",
    "영웅",
    "분노",
    "복수",
    "정복",
    "파괴",
    "불",
    "쇠",
    "대장장이",
    "대장장이 기술",
    "짐승",
    "야생",
    "괴물",
    "모험",
    "악귀 퇴치",
    "악을 물리침",
    "마귀",
    "지진",
    "말",

    // Ark 1.1~1.2에서 새로 들어온 인물의 영역 (기존 카드의 수치를 바꾸는 낱말은 넣지 않음. 아래 속성들도 같음)
    "용맹",
    "무예",
    "싸움",
    "약탈",
    "무모함",
    "무적",
    "속도",
    "요괴 퇴치",
    "오니 퇴치",
    "귀신 쫓기",
    "액막이",
    "거대함",
    "서리 거인",
    "명마",
    "탈것",
  ],
  guard: [
    "수호",
    "보호",
    "보호의 상징",
    "산",
    "대지",
    "가정",
    "가정의 수호",
    "파수",
    "경계",
    "나라 지키기",
    "마을의 수호",
    "인간의 수호",
    "소녀의 수호",
    "집",
    "바다",
    "바닷물",
    "민물",
    "맹세",
    "계약",
    "법",
    "법과 질서",
    "질서",
    "국토",
    "하늘을 기움",

    // Ark 1.1~1.2에서 새로 들어온 영역
    "충성",
    "충절",
    "명예",
    "정절",
    "순결",
    "화덕",
    "치수",
    "건축",
    "기사도",
    "브리튼",
    "재판",
    "평화",
    "태평",
    "강과 호수",
    "호수",
    "돌",
  ],
  wisdom: [
    "지혜",
    "예언",
    "문자",
    "기록",
    "가르침",
    "마법",
    "세이드 마법",
    "주술",
    "점술",
    "예지",
    "예지몽",
    "시",
    "음악",
    "노래",
    "예술",
    "공예",
    "문명",
    "베다",
    "전령",
    "전언",
    "여행",
    "길",
    "상업",
    "무속",
    "꾀",
    "속임수",
    "장난",
    "변신",
    "도둑",
    "운명",
    "운명의 갈림길",
    "시작",
    "장애 제거",
    "불교",
    "정치",
    "연극",
    "춤",

    // Ark 1.1~1.2에서 새로 들어온 영역
    "신탁",
    "꿈",
    "학문",
    "웅변",
    "팔괘",
    "기술과 재주",
    "장인",
    "금세공",
    "베 짜기",
    "직조",
    "탐색",
    "갈대 피리",
    "나무껍질 천",
    "제사",
    "정령",
    "다른 세상",
    "공놀이",
  ],
  life: [
    "치유",
    "풍요",
    "농사",
    "농경",
    "벼",
    "벼농사",
    "옥수수",
    "포도",
    "포도주",
    "출산",
    "사랑",
    "아름다움",
    "욕망",
    "결혼",
    "혼인",
    "모성",
    "어머니",
    "여성",
    "자손",
    "부활",
    "재생",
    "생명",
    "비",
    "물",
    "장수",
    "수명",
    "불사",
    "불멸",
    "신선",
    "즐거움",
    "축제",
    "행운",
    "부",
    "선물",
    "장사의 번성",
    "숲",
    "동물",
    "물고기",
    "새",
    "헌신",
    "선",

    // Ark 1.1~1.2에서 새로 들어온 영역
    "봄",
    "젊음",
    "탄생",
    "곡식",
    "곡식의 싹",
    "수확",
    "카사바",
    "풍어",
    "임신",
    "웃음",
    "보살핌",
    "희망",
    "인연",
    "상서",
    "어짊",
    "덕",
    "낙원",
    "나일강",
    "나일강의 범람",
    "의술",
    "의약",
    "황금",
    "기쁨과 슬픔",
    "신앙",
  ],
  doom: [
    "저승",
    "저승 안내",
    "죽음",
    "죽은 이",
    "죽음과 영생",
    "죽음과 시험",
    "삶과 죽음",
    "장례",
    "미라",
    "지하 세계",
    "혼돈",
    "혼란",
    "역병",
    "밤",
    "악",
    "뱀",
    "사막",
    "땅속의 부",
    "조상",
    "달",

    // Ark 1.1~1.2에서 새로 들어온 영역
    "재앙",
    "홍수",
    "교만",
    "오만",
    "증오",
    "어둠",
    "공포",
    "애도",
    "슬픔",
    "배신",
    "희생",
    "희생 제의",
    "식탐",
    "탐욕",
    "폭정",
    "라그나로크",
    "겨울",
  ],
  sky: [
    "하늘",
    "하늘과 땅",
    "왕권",
    "신들의 왕",
    "권력",
    "다카마가하라 통치",
    "정의",
    "고행",
    "북쪽 땅",
    "태양",
    "해",
    "빛",
    "금성",
    "창조",
    "인류 창조",
    "유지",
    "화신(아바타라)",
    "시조",
    "건국",
    "왕가의 시작",

    // Ark 1.1~1.2에서 새로 들어온 영역
    "우주",
    "별",
    "대기",
    "공기",
    "태초",
    "신들의 회의",
    "티탄족",
    "자유",
    "나라 만들기",
  ],
};

/** 하늘 속성 안에서도 결이 다른 영역: 해와 빛의 신은 모두를 치고, 창조의 신은 매 턴 방어를 쌓습니다. */
export const SKY_SUN = ["태양", "해", "빛", "금성"];
export const SKY_CREATION = ["창조", "인류 창조", "유지", "화신(아바타라)", "시조", "건국", "왕가의 시작"];

/** 효과 모양을 바꾸는 영역 */
export const TRAITS = {
  // 모든 적을 칩니다
  thunder: ["번개", "천둥"],

  // 두 번 나눠 칩니다
  storm: ["폭풍", "바람"],

  // 비용 0의 가벼운 수
  trick: ["속임수", "장난", "꾀", "도둑", "변신"],

  // 턴이 끝나도 손에 남습니다(보존)
  rebirth: ["부활", "재생", "불사", "불멸", "죽음과 영생"],
};

// 영역 낱말 → 속성을 바로 찾는 표.
// flatMap은 "map으로 바꾼 뒤 한 겹 펴기"입니다: 속성마다의 [낱말, 속성] 쌍 목록을 한 줄로 이어 Map에 넣습니다.
const LOOKUP = new Map(
  /** @type {[string, Aspect][]} */ (
    Object.entries(ASPECT_DOMAINS).flatMap(([aspect, list]) => list.map((domain) => [domain, aspect]))
  ),
);

/**
 * 영역 하나의 속성. 표에 없으면 가장 가까운 낱말로 찾고, 그래도 없으면 null.
 * @param {string} domain
 * @returns {Aspect | null}
 */
export function aspectOf(domain) {
  const exact = LOOKUP.get(domain);
  if (exact) return exact;
  // 꼭 같은 낱말이 없으면 서로 포함하는 낱말을 찾습니다("전쟁의 신" ⊃ "전쟁").
  for (const [known, aspect] of LOOKUP) {
    if (domain.includes(known) || known.includes(domain)) return aspect;
  }
  return null;
}

/**
 * 영역 목록에서 주 속성과 보조 속성을 고릅니다. 앞에 적힌 영역일수록 그 신을 더 잘 나타냅니다.
 * @param {string[]} domains
 * @returns {{ primary: Aspect, secondary: Aspect | null, primaryDomain: string }}
 */
export function pickAspects(domains) {
  // 영역마다 속성을 찾고, 찾지 못한 것(null)은 뺍니다.
  const found = domains
    .map((domain) => ({ domain, aspect: aspectOf(domain) }))
    .filter((entry) => entry.aspect !== null);
  // 아는 영역이 하나도 없으면 전투 속성으로 둡니다.
  if (found.length === 0) return { primary: "war", secondary: null, primaryDomain: domains[0] ?? "" };
  // 첫 번째가 주 속성, 주 속성과 "다른" 속성 가운데 첫 번째가 보조 속성입니다.
  const [first] = found;
  const second = found.find((entry) => entry.aspect !== first.aspect);
  return {
    primary: /** @type {Aspect} */ (first.aspect),
    secondary: second ? /** @type {Aspect} */ (second.aspect) : null,
    primaryDomain: first.domain,
  };
}

// 영역 가운데 하나라도 목록에 들어 있는지
/** @param {string[]} domains @param {string[]} list */
export const hasAny = (domains, list) => domains.some((d) => list.includes(d));
