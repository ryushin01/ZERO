// 괴물 자료와 장마다 나오는 적 무리. 대부분이 자료 표이고, 맨 아래에 찾기·천적 판정 함수가 있습니다.
import { BALANCE } from "#shared/lib/balance/index.js";

/**
 * Ark의 기록을 지워 세계를 태초의 공허로 되돌리려는 괴물들.
 * 괴물은 Ark에 없는 존재로만 골라, Ark의 신과 영웅은 모두 플레이어의 카드로 남깁니다.
 *
 * 천적(nemesis): 신화 속에서 그 괴물과 맞섰던 신·영웅, 계열, 영역의 카드는 피해가 50% 늘어납니다.
 *
 * @typedef {"attack" | "block" | "strength" | "weak" | "vulnerable" | "erosion" | "eclipse" | "heal" | "erase" | "grow"} ActionOp
 * @typedef {{ op: ActionOp, value: number, times?: number | "heads" }} Action
 * @typedef {{ name: string, actions: Action[] }} Intent
 * @typedef {{ figures?: string[], pantheons?: string[], domains?: string[], note: string }} Nemesis
 * @typedef {{
 *   id: string, name: string, nameEn: string, origin: string, lore: string,
 *   tier: "normal" | "elite" | "boss", act: 1 | 2 | 3, hp: [number, number], element: import("#shared/lib/rules/element.js").Element,
 *   intents: Intent[], order: "cycle" | "random", heads?: number, nemesis: Nemesis | null,
 * }} EnemyDef
 */

/** 밸런스 패치 전의 괴물 전체. 백오피스가 원래 값과 비교할 때 씁니다. @type {EnemyDef[]} */
// 괴물 한 마리의 칸: tier 등급(일반·정예·보스), element 속성(상성), act 나오는 장, hp [최소, 최대] 체력,
// intents 행동 목록(order가 cycle이면 차례대로, random이면 무작위), heads 머리 수, nemesis 천적
export const BASE_ENEMIES = [
  // 1장 · 지상의 경계
  {
    id: "harpy",
    name: "하르피이아",
    nameEn: "Harpy",
    origin: "그리스 신화",
    lore: "사람의 얼굴에 새의 몸을 한 돌풍의 정령. 식탁의 음식을 낚아채 가듯 기록을 채 갑니다.",
    tier: "normal",
    element: "wind",
    act: 1,
    hp: [21, 26],
    order: "cycle",
    intents: [
      { name: "할퀴기", actions: [{ op: "attack", value: 3, times: 2 }] },
      {
        name: "낚아채기",
        actions: [
          { op: "attack", value: 5 },
          { op: "weak", value: 1 },
        ],
      },
      { name: "급강하", actions: [{ op: "attack", value: 7 }] },
    ],
    nemesis: { domains: ["바람"], note: "바람의 신 앞에서는 날개를 펴지 못합니다." },
  },
  {
    id: "kappa",
    name: "갓파",
    nameEn: "Kappa",
    origin: "일본 민담",
    lore: "머리 접시에 물을 담은 물가의 요괴. 물에 젖은 책장은 다시 읽을 수 없습니다.",
    tier: "normal",
    element: "water",
    act: 1,
    hp: [41, 45],
    order: "cycle",
    intents: [
      {
        name: "물보라",
        actions: [
          { op: "block", value: 6 },
          { op: "attack", value: 6 },
        ],
      },
      { name: "끌어들이기", actions: [{ op: "attack", value: 10 }] },
      {
        name: "씨름",
        actions: [
          { op: "vulnerable", value: 1 },
          { op: "attack", value: 4 },
        ],
      },
    ],
    nemesis: null,
  },
  {
    id: "draugr",
    name: "드라우그",
    nameEn: "Draugr",
    origin: "북유럽 사가",
    lore: "무덤에서 일어난 망자. 이름이 잊힌 무덤일수록 더 무거워집니다.",
    tier: "normal",
    element: "dark",
    act: 1,
    hp: [47, 51],
    order: "cycle",
    intents: [
      { name: "내려치기", actions: [{ op: "attack", value: 9 }] },
      {
        name: "무덤의 무게",
        actions: [
          { op: "strength", value: 2 },
          { op: "block", value: 5 },
        ],
      },
      { name: "움켜쥐기", actions: [{ op: "attack", value: 7 }] },
    ],
    nemesis: { domains: ["영웅"], note: "사가의 영웅들은 망자를 다시 무덤에 눕혔습니다." },
  },
  {
    id: "dokkaebi",
    name: "도깨비",
    nameEn: "Dokkaebi",
    origin: "한국 민담",
    lore: "방망이를 든 장난꾸러기. 밤새 씨름을 걸고, 날이 밝으면 빗자루로 돌아갑니다.",
    tier: "normal",
    element: "fire",
    act: 1,
    hp: [43, 47],
    order: "random",
    intents: [
      { name: "방망이", actions: [{ op: "attack", value: 11 }] },
      { name: "씨름 한판", actions: [{ op: "attack", value: 4, times: 2 }] },
      {
        name: "도깨비불",
        actions: [
          { op: "block", value: 8 },
          { op: "strength", value: 1 },
        ],
      },
    ],
    nemesis: { pantheons: ["korean"], note: "한국 신화의 신들은 도깨비를 다스릴 줄 압니다." },
  },
  {
    id: "grendel",
    name: "그렌델",
    nameEn: "Grendel",
    origin: "고대 영어 서사시",
    lore: "밤마다 헤오로트 궁전의 잔치 소리에 성나 전사들을 끌고 간 늪지의 괴물.",
    tier: "normal",
    element: "water",
    act: 1,
    hp: [49, 54],
    order: "cycle",
    intents: [
      { name: "움켜쥐기", actions: [{ op: "attack", value: 10 }] },
      {
        name: "늪의 어둠",
        actions: [
          { op: "block", value: 8 },
          { op: "weak", value: 1 },
        ],
      },
      { name: "끌고 가기", actions: [{ op: "attack", value: 5, times: 2 }] },
    ],
    nemesis: { figures: ["beowulf"], note: "베오울프는 맨손으로 그렌델의 팔을 뜯어냈습니다." },
  },
  {
    id: "cyclops",
    name: "폴리페모스",
    nameEn: "Cyclops",
    origin: "그리스 신화",
    lore: "외눈박이 거인 키클롭스. 동굴에 들어온 오디세우스 일행을 가두었습니다.",
    tier: "normal",
    element: "earth",
    act: 1,
    hp: [56, 60],
    order: "cycle",
    intents: [
      { name: "바위 던지기", actions: [{ op: "attack", value: 13 }] },
      { name: "동굴 막기", actions: [{ op: "block", value: 12 }] },
      {
        name: "짓밟기",
        actions: [
          { op: "attack", value: 7 },
          { op: "vulnerable", value: 1 },
        ],
      },
    ],
    nemesis: { figures: ["odysseus"], note: "오디세우스는 '아무도 아니다'라고 이름을 속이고 거인의 눈을 찔렀습니다." },
  },
  {
    id: "minotaur",
    name: "미노타우로스",
    nameEn: "Minotaur",
    origin: "그리스 신화",
    lore: "크레타 미궁의 소머리 괴물. 길을 잃게 하는 것이 그의 무기입니다.",
    tier: "elite",
    element: "earth",
    act: 1,
    hp: [81, 87],
    order: "cycle",
    intents: [
      { name: "돌진", actions: [{ op: "attack", value: 12 }] },
      {
        name: "뿔 치기",
        actions: [
          { op: "attack", value: 6, times: 2 },
          { op: "vulnerable", value: 1 },
        ],
      },
      {
        name: "미궁의 포효",
        actions: [
          { op: "strength", value: 2 },
          { op: "block", value: 8 },
        ],
      },
    ],
    nemesis: {
      figures: ["theseus", "ariadne"],
      pantheons: ["minoan"],
      note: "테세우스는 아리아드네가 건넨 실을 따라 미궁에 들어가 미노타우로스를 쓰러뜨렸습니다.",
    },
  },
  {
    id: "basilisk",
    name: "바실리스크",
    nameEn: "Basilisk",
    origin: "유럽 전설",
    lore: "수탉의 알에서 깨어났다는 뱀들의 작은 왕. 눈길만으로 생명을 앗고, 지나간 자리는 풀이 시든다고 했습니다.",
    tier: "elite",
    element: "earth",
    act: 1,
    hp: [75, 80],
    order: "cycle",
    intents: [
      {
        name: "죽음의 눈길",
        actions: [
          { op: "vulnerable", value: 2 },
          { op: "weak", value: 1 },
        ],
      },
      {
        name: "독 숨결",
        actions: [
          { op: "erosion", value: 4 },
          { op: "attack", value: 5 },
        ],
      },
      { name: "물기", actions: [{ op: "attack", value: 13 }] },
    ],
    nemesis: {
      domains: ["태양"],
      note: "제 눈길을 되비추는 햇빛과 거울 앞에서는 바실리스크도 쓰러진다고 전합니다.",
    },
  },
  {
    id: "hydra",
    name: "히드라",
    nameEn: "Hydra",
    origin: "그리스 신화",
    lore: "레르나 늪의 머리 여럿 달린 물뱀. 머리 하나를 자르면 둘이 자랍니다.",
    tier: "boss",
    element: "water",
    act: 1,
    hp: [134, 134],
    heads: 2,
    order: "cycle",
    intents: [
      { name: "머리마다 물기", actions: [{ op: "attack", value: 4, times: "heads" }] },
      {
        name: "머리 돋기",
        actions: [
          { op: "grow", value: 1 },
          { op: "block", value: 12 },
        ],
      },
      {
        name: "독 숨결",
        actions: [
          { op: "erosion", value: 3 },
          { op: "attack", value: 5 },
        ],
      },
    ],
    nemesis: { figures: ["heracles"], note: "헤라클레스의 열두 과업 가운데 두 번째가 히드라 퇴치였습니다." },
  },

  {
    id: "humbaba",
    name: "훔바바",
    nameEn: "Humbaba",
    origin: "메소포타미아 신화",
    lore: "「길가메시 서사시」에서 신들의 삼나무 숲을 지키던 괴물. 포효는 홍수요, 입은 불이요, 숨결은 죽음이라 했습니다.",
    tier: "boss",
    element: "wood",
    act: 1,
    hp: [139, 139],
    order: "cycle",
    intents: [
      {
        name: "홍수 같은 포효",
        actions: [
          { op: "weak", value: 2 },
          { op: "attack", value: 6 },
        ],
      },
      { name: "불의 입", actions: [{ op: "attack", value: 8, times: 2 }] },
      {
        name: "일곱 겹 광휘",
        actions: [
          { op: "block", value: 16 },
          { op: "strength", value: 2 },
        ],
      },
      {
        name: "죽음의 숨결",
        actions: [
          { op: "erosion", value: 4 },
          { op: "attack", value: 6 },
        ],
      },
    ],
    nemesis: {
      figures: ["gilgamesh", "enkidu", "shamash"],
      note: "길가메시와 엔키두는 태양신 샤마시가 보낸 바람의 도움을 받아 삼나무 숲의 훔바바를 쓰러뜨렸습니다.",
    },
  },

  // 2장 · 모래와 강
  {
    id: "oni",
    name: "오니",
    nameEn: "Oni",
    origin: "일본 민담",
    lore: "쇠몽둥이를 든 뿔 달린 귀신. 저승의 문지기라고도 합니다.",
    tier: "normal",
    element: "metal",
    act: 2,
    hp: [72, 77],
    order: "cycle",
    intents: [
      { name: "쇠몽둥이", actions: [{ op: "attack", value: 14 }] },
      {
        name: "분노",
        actions: [
          { op: "block", value: 10 },
          { op: "strength", value: 2 },
        ],
      },
      { name: "연타", actions: [{ op: "attack", value: 6, times: 2 }] },
    ],
    nemesis: {
      figures: ["susanoo", "minamoto-no-raiko", "sakata-kintoki", "watanabe-no-tsuna", "momotaro"],
      domains: ["악귀 퇴치"],
      note: "미나모토노 라이코와 사천왕은 오에산의 오니 슈텐도지를 쓰러뜨렸고, 모모타로는 개·원숭이·꿩과 함께 오니섬을 쳤습니다.",
    },
  },
  {
    id: "rakshasa",
    name: "락샤사",
    nameEn: "Rakshasa",
    origin: "인도 신화",
    lore: "모습을 바꾸는 밤의 귀신. 「라마야나」에서 라마와 하누만에 맞섰습니다.",
    tier: "normal",
    element: "fire",
    act: 2,
    hp: [46, 50],
    order: "cycle",
    intents: [
      {
        name: "홀리는 손톱",
        actions: [
          { op: "attack", value: 8 },
          { op: "weak", value: 1 },
        ],
      },
      { name: "난도질", actions: [{ op: "attack", value: 5, times: 2 }] },
      { name: "밤의 저주", actions: [{ op: "erosion", value: 4 }] },
    ],
    nemesis: {
      figures: ["rama", "hanuman", "durga", "vishnu"],
      note: "라마와 하누만은 랑카에 건너가 락샤사의 왕 라바나를 쓰러뜨렸습니다.",
    },
  },
  {
    id: "gumiho",
    name: "구미호",
    nameEn: "Gumiho",
    origin: "동아시아 민담",
    lore: "천 년을 산 아홉 꼬리 여우. 사람의 기억을 먹고 사람이 되려 합니다.",
    tier: "normal",
    element: "fire",
    act: 2,
    hp: [62, 67],
    order: "cycle",
    intents: [
      {
        name: "홀림",
        actions: [
          { op: "vulnerable", value: 2 },
          { op: "weak", value: 1 },
        ],
      },
      { name: "여우 구슬", actions: [{ op: "attack", value: 13 }] },
      {
        name: "기억 먹기",
        actions: [
          { op: "heal", value: 10 },
          { op: "block", value: 6 },
        ],
      },
    ],
    nemesis: null,
  },
  {
    id: "girtablullu",
    name: "기르타블룰루",
    nameEn: "Girtablullu",
    origin: "메소포타미아 신화",
    lore: "해가 뜨고 지는 마슈산의 문을 지키는 전갈 인간.",
    tier: "normal",
    element: "earth",
    act: 2,
    hp: [70, 74],
    order: "cycle",
    intents: [
      {
        name: "독침",
        actions: [
          { op: "attack", value: 9 },
          { op: "erosion", value: 3 },
        ],
      },
      { name: "산문 지키기", actions: [{ op: "block", value: 12 }] },
      { name: "집게", actions: [{ op: "attack", value: 15 }] },
    ],
    nemesis: { figures: ["gilgamesh"], note: "길가메시는 전갈 인간을 설득해 마슈산의 문을 지났습니다." },
  },
  {
    id: "ammit",
    name: "아미트",
    nameEn: "Ammit",
    origin: "이집트 신화",
    lore: "악어 머리, 사자 몸, 하마 다리의 '죽은 이를 먹는 자'. 깃털보다 무거운 심장을 삼킵니다.",
    tier: "elite",
    element: "dark",
    act: 2,
    hp: [134, 139],
    order: "cycle",
    intents: [
      { name: "심장 삼키기", actions: [{ op: "attack", value: 16 }] },
      {
        name: "포식",
        actions: [
          { op: "attack", value: 10 },
          { op: "heal", value: 8 },
        ],
      },
      {
        name: "저울질",
        actions: [
          { op: "weak", value: 2 },
          { op: "vulnerable", value: 2 },
        ],
      },
    ],
    nemesis: {
      figures: ["anubis", "thoth", "osiris"],
      note: "심장의 무게를 다는 자리에는 아누비스와 토트, 오시리스가 있었습니다.",
    },
  },
  {
    id: "fafnir",
    name: "파프니르",
    nameEn: "Fafnir",
    origin: "북유럽 신화",
    lore: "보물을 탐내다 용이 된 드베르그. 독을 내뿜으며 그니타헤이드의 황금을 지킵니다.",
    tier: "elite",
    element: "metal",
    act: 2,
    hp: [128, 133],
    order: "cycle",
    intents: [
      {
        name: "독 숨결",
        actions: [
          { op: "erosion", value: 5 },
          { op: "attack", value: 8 },
        ],
      },
      {
        name: "공포의 투구",
        actions: [
          { op: "weak", value: 2 },
          { op: "block", value: 14 },
        ],
      },
      { name: "꼬리 휘두르기", actions: [{ op: "attack", value: 9, times: 2 }] },
      { name: "황금 위의 똬리", actions: [{ op: "strength", value: 3 }] },
    ],
    nemesis: {
      figures: ["sigurd", "siegfried"],
      note: "시구르드는 구덩이에 숨어 있다가 그람으로 파프니르의 배를 찔렀습니다.",
    },
  },
  {
    id: "apep",
    name: "아포피스",
    nameEn: "Apep",
    origin: "이집트 신화",
    lore: "밤마다 태양의 배를 삼키려 드는 혼돈의 큰 뱀.",
    tier: "boss",
    element: "dark",
    act: 2,
    hp: [211, 211],
    order: "cycle",
    intents: [
      { name: "똬리", actions: [{ op: "attack", value: 9, times: 2 }] },
      {
        name: "일식",
        actions: [
          { op: "eclipse", value: 1 },
          { op: "block", value: 15 },
        ],
      },
      { name: "태양 삼키기", actions: [{ op: "attack", value: 18 }] },
      {
        name: "허물 벗기",
        actions: [
          { op: "strength", value: 1 },
          { op: "erosion", value: 4 },
        ],
      },
    ],
    nemesis: { figures: ["ra", "set"], note: "세트는 라의 태양 배 앞머리에서 아포피스를 찔렀습니다." },
  },

  {
    id: "orochi",
    name: "야마타노오로치",
    nameEn: "Yamata no Orochi",
    origin: "일본 신화",
    lore: "이즈모 히이강의 머리 여덟, 꼬리 여덟 달린 큰 뱀. 몸이 여덟 골짜기와 여덟 봉우리에 걸칠 만큼 컸다고 합니다.",
    tier: "boss",
    element: "water",
    act: 2,
    hp: [214, 214],
    heads: 8,
    order: "cycle",
    intents: [
      { name: "여덟 머리 물기", actions: [{ op: "attack", value: 2, times: "heads" }] },
      {
        name: "여덟 골짜기 휘감기",
        actions: [
          { op: "block", value: 18 },
          { op: "weak", value: 2 },
        ],
      },
      { name: "독 비늘", actions: [{ op: "erosion", value: 4 }] },
      { name: "꼬리 속의 검", actions: [{ op: "attack", value: 18 }] },
    ],
    nemesis: {
      figures: ["susanoo"],
      note: "스사노오는 술에 취한 여덟 머리를 베고, 꼬리에서 쿠사나기 검을 얻었습니다.",
    },
  },

  // 3장 · 세계의 끝
  {
    id: "jotunn",
    name: "서리 거인",
    nameEn: "Jötunn",
    origin: "북유럽 신화",
    lore: "세계가 생기기 전 얼음에서 태어난 거인의 후예.",
    tier: "normal",
    element: "ice",
    act: 3,
    hp: [87, 91],
    order: "cycle",
    intents: [
      { name: "얼음 망치", actions: [{ op: "attack", value: 18 }] },
      {
        name: "빙벽",
        actions: [
          { op: "block", value: 16 },
          { op: "strength", value: 2 },
        ],
      },
      {
        name: "눈보라",
        actions: [
          { op: "attack", value: 9 },
          { op: "weak", value: 2 },
        ],
      },
    ],
    nemesis: { figures: ["thor"], note: "토르는 묠니르로 수많은 거인을 쓰러뜨렸습니다." },
  },
  {
    id: "tzitzimitl",
    name: "치치미틀",
    nameEn: "Tzitzimitl",
    origin: "아즈텍 신화",
    lore: "일식 때 내려와 세상을 삼킨다는 별의 악령.",
    tier: "normal",
    element: "dark",
    act: 3,
    hp: [52, 58],
    order: "cycle",
    intents: [
      { name: "별똥 세례", actions: [{ op: "attack", value: 5, times: 3 }] },
      { name: "어둠 뿌리기", actions: [{ op: "erosion", value: 5 }] },
      { name: "내려앉기", actions: [{ op: "attack", value: 12 }] },
    ],
    nemesis: {
      figures: ["huitzilopochtli"],
      domains: ["태양"],
      note: "태양신 우이칠로포치틀리는 날마다 별의 무리를 몰아냅니다.",
    },
  },
  {
    id: "rahu",
    name: "라후",
    nameEn: "Rahu",
    origin: "인도 신화",
    lore: "불사의 감로를 훔쳐 마시다 머리만 남은 아수라. 해와 달을 삼켜 일식을 일으킵니다.",
    tier: "normal",
    element: "dark",
    act: 3,
    hp: [83, 89],
    order: "cycle",
    intents: [
      {
        name: "해 삼키기",
        actions: [
          { op: "eclipse", value: 1 },
          { op: "attack", value: 10 },
        ],
      },
      { name: "머리 박치기", actions: [{ op: "attack", value: 18 }] },
      {
        name: "감로의 힘",
        actions: [
          { op: "block", value: 14 },
          { op: "strength", value: 1 },
        ],
      },
    ],
    nemesis: {
      figures: ["vishnu", "surya"],
      note: "수리야와 달이 몰래 감로를 마신 라후를 알렸고, 비슈누가 원반으로 그 목을 베었습니다.",
    },
  },
  {
    id: "imugi",
    name: "이무기",
    nameEn: "Imugi",
    origin: "한국 민담",
    lore: "천 년을 기다렸으나 용이 되지 못한 큰 뱀. 그 원한이 물길을 막습니다.",
    tier: "normal",
    element: "water",
    act: 3,
    hp: [91, 96],
    order: "cycle",
    intents: [
      {
        name: "승천 준비",
        actions: [
          { op: "block", value: 14 },
          { op: "strength", value: 3 },
        ],
      },
      { name: "꼬리 치기", actions: [{ op: "attack", value: 13 }] },
      { name: "휘감기", actions: [{ op: "attack", value: 6, times: 3 }] },
    ],
    nemesis: null,
  },
  {
    id: "fenrir",
    name: "펜리르",
    nameEn: "Fenrir",
    origin: "북유럽 신화",
    lore: "라그나로크에 사슬을 끊고 오딘을 삼킨다는 거대한 늑대.",
    tier: "elite",
    element: "ice",
    act: 3,
    hp: [178, 182],
    order: "cycle",
    intents: [
      { name: "물어뜯기", actions: [{ op: "attack", value: 10, times: 2 }] },
      {
        name: "울부짖음",
        actions: [
          { op: "strength", value: 3 },
          { op: "block", value: 10 },
        ],
      },
      { name: "삼키기", actions: [{ op: "attack", value: 24 }] },
    ],
    nemesis: { figures: ["tyr", "odin"], note: "티르는 펜리르를 묶으려고 오른손을 내주었습니다." },
  },
  {
    id: "zahhak",
    name: "자하크",
    nameEn: "Zahhak",
    origin: "페르시아 서사시 「샤나메」",
    lore: "악마의 입맞춤으로 양어깨에 뱀이 돋은 폭군. 뱀에게 날마다 사람의 뇌를 먹이며 천 년을 다스렸다고 합니다.",
    tier: "elite",
    element: "dark",
    act: 3,
    hp: [171, 177],
    order: "cycle",
    intents: [
      { name: "어깨의 두 뱀", actions: [{ op: "attack", value: 9, times: 2 }] },
      {
        name: "뇌를 먹는 뱀",
        actions: [
          { op: "erosion", value: 5 },
          { op: "heal", value: 10 },
        ],
      },
      {
        name: "천 년의 폭정",
        actions: [
          { op: "strength", value: 2 },
          { op: "block", value: 14 },
        ],
      },
      {
        name: "공포의 통치",
        actions: [
          { op: "weak", value: 2 },
          { op: "attack", value: 12 },
        ],
      },
    ],
    nemesis: {
      figures: ["fereydun", "kaveh"],
      note: "대장장이 카베가 일으킨 반란 끝에 페레이둔이 소머리 철퇴로 자하크를 쓰러뜨려 다마반드산에 묶었습니다.",
    },
  },
  {
    id: "zero",
    name: "영(零)",
    nameEn: "Zero",
    origin: "모든 신화의 처음",
    lore: "세계가 생기기 전의 공허. 그리스의 카오스, 북유럽의 긴눙가가프, 이집트의 눈이 가리키는 그것. 모든 기록을 처음으로 되돌리려 합니다.",
    tier: "boss",
    element: "dark",
    act: 3,
    hp: [360, 360],
    order: "cycle",
    intents: [
      {
        name: "망각",
        actions: [
          { op: "erase", value: 2 },
          { op: "attack", value: 12 },
        ],
      },
      { name: "무(無)의 비", actions: [{ op: "attack", value: 7, times: 3 }] },
      {
        name: "공허",
        actions: [
          { op: "block", value: 30 },
          { op: "strength", value: 3 },
        ],
      },
      { name: "되돌림", actions: [{ op: "attack", value: 30 }] },
    ],
    nemesis: {
      domains: ["창조", "인류 창조", "하늘과 땅"],
      note: "공허에서 세상을 처음 지은 창조의 신들은 공허를 다시 밀어낼 수 있습니다.",
    },
  },
];

/** 괴물 전체: 밸런스 패치의 체력을 덮은 것 @type {EnemyDef[]} */
export const ENEMIES = BASE_ENEMIES.map((enemy) => {
  // 패치에 체력이 있으면 그 값으로 바꾼 복사본을, 없으면 원래 것을 씁니다.
  const hp = BALANCE.enemies[enemy.id]?.hp;
  return hp ? { ...enemy, hp: /** @type {[number, number]} */ ([...hp]) } : enemy;
});

// id로 바로 찾는 표
const BY_ID = new Map(ENEMIES.map((e) => [e.id, e]));

/** 지금 있는 적인지. 저장된 판이 가리키는 적을 확인할 때 씁니다. @param {string} id */
export const hasEnemy = (id) => BY_ID.has(id);

/** @param {string} id */
export function getEnemy(id) {
  const enemy = BY_ID.get(id);
  if (!enemy) throw new Error(`알 수 없는 적: ${id}`);
  return enemy;
}

/**
 * 장마다 나오는 적 무리(밸런스 패치 전). 보스는 후보 가운데 하나를 판의 시드로 고릅니다(같은 오늘의 신화는 같은 보스).
 * @type {Record<1 | 2 | 3, { easy: string[][], normal: string[][], elite: string[][], boss: string[][] }>}
 */
export const BASE_ENCOUNTERS = {
  1: {
    easy: [["kappa"], ["draugr"], ["harpy"]],
    normal: [
      ["harpy", "harpy"],
      ["dokkaebi"],
      ["kappa", "harpy"],
      ["draugr"],
      ["dokkaebi", "harpy"],
      ["grendel"],
      ["cyclops"],
    ],
    elite: [["minotaur"], ["basilisk"]],
    boss: [["hydra"], ["humbaba"]],
  },
  2: {
    easy: [["rakshasa"], ["gumiho"]],
    normal: [["oni"], ["rakshasa", "rakshasa"], ["gumiho"], ["girtablullu"], ["rakshasa", "gumiho"]],
    elite: [["ammit"], ["fafnir"]],
    boss: [["apep"], ["orochi"]],
  },
  3: {
    easy: [["tzitzimitl"], ["rahu"]],
    normal: [["jotunn"], ["tzitzimitl", "tzitzimitl"], ["rahu"], ["imugi"], ["jotunn", "tzitzimitl"]],
    elite: [["fenrir"], ["zahhak"]],
    boss: [["zero"]],
  },
};

/**
 * 그 장의 보스로 쓸 수 있는 괴물인지: 같은 장의 보스 등급만 후보가 됩니다.
 * @param {string} id @param {1 | 2 | 3} act
 */
export const isBossOf = (id, act) => BY_ID.get(id)?.tier === "boss" && BY_ID.get(id)?.act === act;

/**
 * 장마다 나오는 적 무리. 밸런스 패치가 보스 후보를 정했으면 그 후보를 씁니다(맞지 않는 아이디는 버림).
 * @type {typeof BASE_ENCOUNTERS}
 */
export const ENCOUNTERS = /** @type {typeof BASE_ENCOUNTERS} */ (
  // 장(1·2·3)마다 [장, 적 무리] 쌍을 만들고, Object.fromEntries로 다시 객체로 묶습니다.
  Object.fromEntries(
    /** @type {(1 | 2 | 3)[]} */ ([1, 2, 3]).map((act) => {
      // 패치가 고른 보스 가운데 그 장의 보스로 쓸 수 있는 것만 남깁니다.
      const picked = (BALANCE.bosses[/** @type {"1" | "2" | "3"} */ (String(act))] ?? []).filter((id) =>
        isBossOf(id, act),
      );
      return [
        act,
        { ...BASE_ENCOUNTERS[act], boss: picked.length ? picked.map((id) => [id]) : BASE_ENCOUNTERS[act].boss },
      ];
    }),
  )
);

/**
 * 카드가 이 적의 천적인지 봅니다.
 * @param {EnemyDef} enemy
 * @param {{ figureSlug: string | null, pantheonSlug: string | null, domains: string[] }} card
 */
export function isNemesis(enemy, card) {
  // 천적 조건: 인물이 맞거나, 계열이 맞거나, 관장 영역이 하나라도 맞으면 천적입니다. 기본 카드(인물 없음)는 해당 없음
  const n = enemy.nemesis;
  if (!n || !card.figureSlug) return false;
  return Boolean(
    n.figures?.includes(card.figureSlug) ||
    (card.pantheonSlug && n.pantheons?.includes(card.pantheonSlug)) ||
    n.domains?.some((d) => card.domains.includes(d)),
  );
}
