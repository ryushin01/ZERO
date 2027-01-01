// 앱 전체가 함께 쓰는 고정 값(주소, 규칙 숫자, 저장소 열쇠 이름).
// 같은 문자열을 여러 파일에 흩어 적으면 하나만 고쳤을 때 어긋나므로 한곳에 둡니다.

/** 카드가 이어지는 세계 신화 도서관 Ark */
export const ARK_URL = "https://ark-ryushin01.ryushin01.workers.dev";

// Ark의 인물 소개 주소. slug는 주소에 쓰는 영문 이름("zeus")입니다.
/** @param {string} slug */
export const arkFigureUrl = (slug) => `${ARK_URL}/figures/${slug}`;
// Ark의 신화 계열 소개 주소
/** @param {string} slug */
export const arkPantheonUrl = (slug) => `${ARK_URL}/pantheons/${slug}`;

/** 그림·글꼴·참고 자료의 출처. 화면에는 출처를 적지 않고 README의 출처 표로 잇습니다. */
export const CREDITS_URL = "https://github.com/ryushin01/ZERO#출처";

/** 손에 들 수 있는 카드 수. 한 판의 전투와 2인 듀얼이 같은 규칙을 씁니다. */
export const MAX_HAND = 10;

// localStorage 열쇠 이름. 다른 사이트 기능과 겹치지 않게 "zero:"를 앞에 붙입니다.
export const STORAGE_KEYS = {
  // 진행 중인 판
  run: "zero:run",
  // 진행 중인 2인 듀얼
  duel: "zero:duel",
  // 진행 중인 피규어 게임(스커미시)
  skirmish: "zero:skirmish",
  // 피규어 게임의 가림막을 연 표시(맞힌 비밀번호의 해시)
  skirmishPass: "zero:skirmish-pass",
  // 피규어 게임의 판 결과 집계(백오피스 지표가 읽음)
  skirmishStats: "zero:skirmish-stats",
  // 피규어 게임의 블랙홀 인트로: "skip"이면 다음부터 인트로 없이 들어갑니다.
  skirmishIntro: "zero:skirmish-intro",
  // 그 인트로의 동굴 벽에 남긴 내 손자국(자리·기울기·크기)
  skirmishHands: "zero:skirmish-hands",
  // 설정(움직임 켜기·끄기)
  settings: "zero:settings",
  // 여러 판에 걸친 기록(만난 신, 판 수, 승리 수)
  records: "zero:records",

  // 운영 백오피스(/backoffice)가 고친 게임 수치. 같은 출처라 게임이 시작할 때 읽어 저장소 파일 위에 덮습니다.
  balance: "zero:balance",

  // 입장 인트로: "skip"이면 다음 방문부터 인트로 없이 처음 화면으로 들어갑니다.
  intro: "zero:intro",
};

/**
 * 피규어 게임의 기본 수치. 게임(pages/skirmish)과 백오피스가 함께 읽고, 백오피스의 밸런스 패치(skirmish 묶음)가 위에 덮습니다.
 * - kinds: 종류마다 체력·공격 주사위·방어 주사위·이동(ryushin은 혼자 싸우는 히든 인물, phoenix는 그의 전용 소환수) / faith: 독려·권능에 드는 신앙 / army: 군단의 신위 한도
 */
export const SKIRMISH_DEFAULTS = {
  kinds: {
    god: { hp: 10, atk: 3, def: 2, move: 3 },
    hero: { hp: 7, atk: 3, def: 2, move: 3 },
    monster: { hp: 9, atk: 4, def: 1, move: 2 },
    other: { hp: 6, atk: 2, def: 2, move: 3 },
    ryushin: { hp: 24, atk: 4, def: 3, move: 4 },
    phoenix: { hp: 12, atk: 4, def: 1, move: 4 },
  },
  faith: { rally: 2, power: 3 },
  army: { points: 24 },
};
