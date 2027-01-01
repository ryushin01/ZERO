// 인트로의 글. 세계의 이름·신화권·한 줄은 판(boards.js)에서 읽고, 나머지 안내만 여기 둡니다.

import { getBoard } from "./boards.js";

/** 세계 번호 → 피규어 게임의 판. 풍경이 닮은 판을 골랐습니다(4번은 블랙홀이자 끝의 원). */
export const WORLD_BOARDS = {
  4: "threshold", // 블랙홀 · 끝의 원
  5: "chaos", // 첫 빛
  7: "bifrost", // 빛의 원반
  16: "yggdrasil", // 고리로 이어진 사슬
  8: "crystal", // 둘로 나뉘는 방울
  9: "deep", // 해파리의 바다
  20: "lava", // 불타는 충돌
  11: "plains", // 걷는 사람들
  21: "desert", // 재 위의 발자국
  12: "labyrinth", // 동굴 벽의 손
  0: "moon", // 지금의 얼굴
  13: "cosmos", // 밖에서 본 밤의 지구
  3: "outer", // 마지막 별
  // 원본이 쉬게 둔 세계(화면에 나오지 않음)
  2: "cosmos",
  6: "cosmos",
  17: "outer",
  14: "swamp",
  15: "labyrinth",
  18: "jungle",
  10: "jungle",
  19: "sea",
  1: "cloud",
};

/** 큰 수를 한국어 단위로(138억, 680만) @param {number} n */
function count(n) {
  for (const [unit, name] of /** @type {[number, string][]} */ ([
    [1e12, "조"],
    [1e8, "억"],
    [1e4, "만"],
  ])) {
    if (n < unit) continue;
    const v = n / unit;
    return `${v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("ko-KR")}${name}`;
  }
  return Math.round(n >= 100 ? Math.round(n / 10) * 10 : n).toLocaleString("ko-KR");
}
/** 세계 사이를 지날 때 흐르는 때(음수면 앞날) @param {number} y */
const years = (y) => (Math.abs(y) < 1.5 ? "지금" : `${count(Math.abs(y))} 년 ${y < 0 ? "뒤" : "전"}`);

/** 왼쪽 세 점(움직임·빛·모양)의 이름 */
const controls = {
  Spin: "회전",
  Blueshift: "푸른 빛",
  "Lost light": "새는 빛",
  "Sound waves": "울림",
  Cooling: "식음",
  Photons: "빛알",
  "Dark energy": "밀어냄",
  "X-rays": "투시",
  Gas: "기체",
  Starburst: "별 폭발",
  "Halo stars": "둘레 별",
  "Shock wave": "충격",
  "Oxygen glow": "푸른 불",
  "Iron dust": "쇳가루",
  Turbulence: "소용돌이",
  Infrared: "열빛",
  "Solar wind": "별바람",
  Boil: "끓음",
  Lightning: "번개",
  Ash: "재",
  Heat: "열",
  Ultraviolet: "보랏빛",
  Salt: "소금",
  Tide: "밀물",
  Sunlight: "햇빛",
  Minerals: "광물",
  Current: "물살",
  Fluorescence: "형광",
  Nutrients: "알갱이",
  Waves: "물결",
  Oxygen: "숨방울",
  Moonlight: "달빛",
  Plankton: "반딧물",
  Wind: "바람",
  Spores: "홀씨",
  Surf: "파도",
  Dusk: "노을",
  Rain: "비",
  Aftershock: "여진",
  Firestorm: "불바람",
  Embers: "불티",
  Ashfall: "재비",
  Fireflies: "반딧불",
  Draught: "외풍",
  Daylight: "낮빛",
  Sparks: "불꽃",
  "Solar storm": "태양풍",
  Aurora: "오로라",
  Satellites: "위성",
  Breath: "숨",
  Neon: "네온",
  Static: "잔떨림",
  Slingshot: "휘돌기",
  "Nebula light": "성운 빛",
  Probes: "탐사선",
  "Last flare": "마지막 불꽃",
  "Twist space": "비틀기",
  Expansion: "넓히기",
  Microwaves: "옅은 빛",
  Stretch: "늘이기",
  "Dark matter": "어둠",
  "All at once": "한꺼번에",
  Blast: "폭발",
  "X-ray": "투시",
  Collapse: "무너짐",
  Magnetism: "자기",
  "Split apart": "가르기",
  Spectrum: "무지개",
  Layers: "겹",
  Unwind: "풀기",
  Divide: "나누기",
  Prism: "프리즘",
  Shoal: "떼",
  Sonar: "소리 지도",
  "Open out": "펼치기",
  Undertow: "역류",
  Shatter: "부수기",
  Echoes: "메아리",
  Contours: "등고선",
  Generations: "겹친 걸음",
  Crumble: "부스러짐",
  Unfold: "펴기",
  "Many lives": "겹친 얼굴",
  Warp: "휘기",
  Radio: "전파",
};

/** 조작 안내. T가 붙은 것은 휴대폰용입니다. */
const hint = {
  piece: "조각을 잡아 보세요",
  hold3: "세계를 누르고 있으면 안으로 들어갑니다",
  throw: "세계를 집어 던져 보세요",
  top: "아래로 끌면 위에서 내려다봅니다",
  deepT: "두 손가락으로 벌리면 다가갑니다",
  deep: "굴리면 더 다가갑니다",
  eyeT: "더 벌리면 블랙홀 안으로 들어갑니다",
  eye: "더 굴리면 블랙홀 안으로 들어갑니다",
  float: "무게가 없는 곳입니다. 끌어서 돌아보세요",
  pluck3: "시간의 끈을 튕겨 보세요",
  letgo: "세계를 잡았다가 놓아 보세요",
  outT: "두 손가락을 모으면 나갑니다",
  out: "반대로 굴리면 나갑니다",
  fallF: "누른 채 손가락 하나를 더하세요",
  beginT: "위로 밀어 시작",
  begin: "굴려서 시작",
  finger: "손가락 하나를 더하세요",
  spinT: "옆으로 밀면 세계가 돕니다",
  spin: "끌면 세계가 돕니다",
  againT: "원을 누르면 피규어 게임으로 들어갑니다",
  again: "원을 누르거나 더 굴리면 피규어 게임으로 들어갑니다",
  fallT: "위로 밀면 영(零) 속으로 떨어집니다",
  fall: "굴리면 영(零) 속으로 떨어집니다",
  hand: "누르고 있으면 손자국이 남습니다",
  hold: "누르고 있으면 안으로 들어갑니다",
  visitT: "작은 세계를 누르면 건너갑니다",
  visit: "작은 세계를 누르면 건너갑니다",
  drag3: "고리를 끌면 입체로 봅니다",
  pluck: "시간을 튕겨 보세요",
  sound: "소리",
  soundTap: "누르면 소리가 납니다",
  soundOff: "소리 꺼짐",
  soundGate: "들어가면 소리가 납니다",
  /** @param {number} v */
  soundLabel: (v) => `소리 켜짐, ${v}퍼센트. 화살표 글쇠로 크기를 바꿉니다.`,
  to2d: "입체로 보는 중. 평면으로 바꾸기",
  to3d: "평면으로 보는 중. 입체로 바꾸기",
};

/** 아래 글쇠 안내의 설명 */
const keys = {
  "go back": "되돌아가기",
  "let go to reverse": "놓으면 거꾸로",
  adjust: "맞추기",
  "on or off": "켜고 끄기",
  drift: "떠가기",
  faster: "빠르게",
  leave: "나가기",
  turn: "돌리기",
  begin: "시작",
  collapse: "무너뜨리기",
  nearer: "다가가기",
  "go in": "들어가기",
  "let go to return": "놓으면 돌아옴",
  "light speed": "빛의 속도",
  "begin again": "게임 시작",
  travel: "다음 세계",
  "hold to go in": "누르고 들어가기",
};

export function createTexts() {
  const worlds = Object.fromEntries(
    Object.entries(WORLD_BOARDS).map(([id, boardId]) => {
      const board = getBoard(boardId);
      // k 이름 · w 신화권 · sp 난이도 · l 한 줄 설명(l1·l2는 블랙홀로 되돌아왔을 때)
      const line = board.summary.split(". ")[0].replace(/\.$/, "") + ".";
      return [id, { k: board.name, w: board.realm, sp: `난이도 ${board.difficulty}`, l: line, l1: line, l2: line }];
    }),
  );
  return {
    worlds,
    controls,
    hint,
    keys,
    years,
    zero: "영(零)",
    end: "모든 것이 영에서 나와 영으로 돌아갑니다. 이제 판을 펼칠 차례입니다.",
    still: "시간이 멎습니다",
    light: "빛의 속도",
    faster: "빠르게",
    time: "시간",
    space: "공간",
    hand: "내 손자국",
    walls: [7.3e4, 6.78e4, 5.12e4, 1.73e4, 6e3].map((y) => [years(y), "벽에 남은 손"]),
    walkers: [8e6, 7e6, 4.4e6, 3.2e6, 2.3e6, 1.9e6].map((y) => [years(y), "걸어온 이들"]),
    sea: [
      ["첫 사냥꾼", "심해를 도는 것"],
      ["다섯 눈", "팔 하나가 긴 것"],
      ["가시등", "가시로 걷는 것"],
      ["돌팔", "서서 손을 뻗는 것"],
    ],
    /** 세계 안으로 들어갔을 때의 한 줄 */
    insides: Object.fromEntries(Object.keys(WORLD_BOARDS).map((id) => [id, `${worlds[id].k} 안`])),
  };
}
