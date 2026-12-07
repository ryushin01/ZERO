import { createRng } from "#shared/lib/index.js";

/**
 * 장마다 갈림길 지도를 만듭니다.
 * 층(row)마다 칸(lane) 세 개가 있고, 각 칸은 다음 층의 같은 칸과 이웃 칸으로 이어집니다.
 * 마지막 층 다음에는 보스 하나가 있습니다.
 *
 * @typedef {"battle" | "elite" | "event" | "rest" | "shrine" | "rift" | "boss"} NodeType
 * @typedef {{ id: string, row: number, lane: number, type: NodeType, next: number[] }} MapNode
 * @typedef {{ act: number, rows: MapNode[][] }} ActMap
 */

// 한 층의 칸 수
export const LANES = 3;

/** 보스 앞까지의 층 수 */
export const FLOORS = 7;

// 칸 종류마다의 이름과 설명(지도 화면이 읽음)
/** @type {Record<NodeType, { label: string, en: string, hint: string }>} */
export const NODE_INFO = {
  battle: { label: "전투", en: "BATTLE", hint: "괴물과 싸우고 카드를 얻습니다." },
  elite: { label: "정예", en: "ELITE", hint: "강한 괴물입니다. 이기면 유물을 얻습니다." },
  event: { label: "사건", en: "EVENT", hint: "신화 속 장소에서 선택을 합니다." },
  rest: { label: "쉼터", en: "REST", hint: "체력을 회복하거나 카드를 강화합니다." },
  shrine: { label: "성소", en: "SHRINE", hint: "카드를 덜어 내거나 강화합니다." },
  rift: {
    label: "균열",
    en: "RIFT",
    hint: "이차원의 균열. 다른 영역의 전장이 겹친 곳에서 정예와 싸우고 큰 보상을 얻습니다.",
  },
  boss: { label: "보스", en: "BOSS", hint: "장의 끝을 지키는 괴물입니다." },
};

// 층 번호에 따라 칸의 종류를 정합니다. 첫 층은 늘 전투, 보스 앞 층은 늘 쉼터입니다.
/** @param {number} row @param {ReturnType<typeof createRng>} rng @returns {NodeType} */
function typeFor(row, rng) {
  if (row === 0) return "battle";
  if (row === FLOORS - 1) return "rest";
  if (row === 1) return rng.weighted({ battle: 3, event: 2 });

  // 보스 바로 앞 층은 늘 쉼터이므로, 그 앞 층에는 쉼터를 두지 않습니다.
  if (row === FLOORS - 2) return rng.weighted({ battle: 45, event: 20, elite: 20, shrine: 15 });

  // 이차원의 균열은 가운데 층에 드물게 열립니다. (숫자는 나올 비중)
  return rng.weighted({ battle: 44, event: 19, elite: 13, rest: 9, shrine: 11, rift: 4 });
}

/**
 * 한 장의 지도를 만듭니다. 같은 장·같은 시드면 언제나 같은 지도가 나옵니다.
 * @param {number} act
 * @param {number} seed
 * @returns {ActMap}
 */
export function generateMap(act, seed) {
  // 장마다 다른 지도가 나오게 시드에 장 번호를 섞습니다(^는 비트 XOR, 0x9e3779b1은 값을 고르게 흩는 데 흔히 쓰는 수).
  const rng = createRng(seed ^ (act * 0x9e3779b1));
  /** @type {MapNode[][]} */
  const rows = [];
  // 1) 층마다 칸 세 개를 만듭니다.
  for (let row = 0; row < FLOORS; row += 1) {
    const nodes = [];
    for (let lane = 0; lane < LANES; lane += 1) {
      nodes.push({ id: `${act}-${row}-${lane}`, row, lane, type: typeFor(row, rng), next: [] });
    }

    // 한 층이 모두 정예가 되지 않게 합니다.
    if (nodes.every((n) => n.type === "elite")) nodes[1].type = "battle";
    rows.push(nodes);
  }
  // 2) 칸마다 다음 층의 어느 칸으로 갈 수 있는지 잇습니다.
  for (let row = 0; row < FLOORS - 1; row += 1) {
    for (const node of rows[row]) {
      // 같은 칸으로는 언제나 갈 수 있고,
      const next = new Set([node.lane]);
      // 왼쪽이나 오른쪽 이웃 칸으로는 60% 확률로 길이 납니다(지도 밖이면 안 남).
      const side = node.lane + (rng.float() < 0.5 ? -1 : 1);
      if (side >= 0 && side < LANES && rng.float() < 0.6) next.add(side);
      node.next = [...next].sort();
    }
  }
  // 3) 마지막 층의 모든 칸은 가운데(1번 칸)에 있는 보스로 이어집니다.
  const bossRow = FLOORS;
  for (const node of rows[FLOORS - 1]) node.next = [1];
  rows.push([{ id: `${act}-${bossRow}-1`, row: bossRow, lane: 1, type: "boss", next: [] }]);
  return { act, rows };
}

/**
 * 지금 고를 수 있는 칸. 아직 이 장에서 아무 곳도 가지 않았다면 첫 층 전체입니다.
 * @param {ActMap} map
 * @param {{ row: number, lane: number } | null} position
 * @returns {MapNode[]}
 */
export function reachableNodes(map, position) {
  if (!position) return map.rows[0];
  const current = map.rows[position.row]?.find((n) => n.lane === position.lane);
  if (!current) return [];
  const nextRow = map.rows[position.row + 1] ?? [];
  return nextRow.filter((n) => current.next.includes(n.lane));
}

// id로 칸 찾기. flat()으로 층의 배열들을 한 줄로 편 뒤 찾습니다.
/** @param {ActMap} map @param {string} id */
export const findNode = (map, id) => map.rows.flat().find((n) => n.id === id);

// 장의 이름
export const ACT_INFO = {
  1: { title: "성역", en: "SANCTUARY" },
  2: { title: "신역", en: "DIVINE REALM" },
  3: { title: "아우터 유니버스", en: "OUTER UNIVERSE" },
};
