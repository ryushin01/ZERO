// 피규어 게임 지형의 이름표. 게임(boards.js)과 백오피스 「교체 현황」이 함께 읽습니다.

/**
 * @typedef {import("./boards.js").Terrain} Terrain
 * @typedef {import("./boards.js").TerrainInfo} TerrainInfo
 */

/** 지형의 이름·칸에 적는 한 글자·규칙 설명. 색만으로 구분하지 않도록 글자 표시(mark)를 함께 둡니다. */
export const TERRAINS = /** @type {Record<Terrain, TerrainInfo>} */ ({
  plain: { label: "평지", mark: "", note: "특별한 규칙 없음" },
  forest: { label: "숲", mark: "林", note: "원거리 공격을 받을 때 방어 주사위 +1" },
  water: { label: "물", mark: "水", note: "들어가는 데 이동 2(비행은 1)" },
  high: { label: "높은 곳", mark: "高", note: "여기서 쏘면 사거리 +1" },
  wall: { label: "벽", mark: "壁", note: "지날 수 없고 시야를 막음" },
  shrine: { label: "신전", mark: "殿", note: "차례를 끝낼 때 서 있으면 차지함" },
  rift: { label: "공허의 균열", mark: "零", note: "괴물이 나오는 칸" },
  lava: { label: "용암", mark: "炎", note: "여기서 차례를 끝내면 체력 2 잃음" },
  swamp: { label: "늪", mark: "沼", note: "들어가는 데 이동 2, 여기서 차례를 끝내면 침식 1" },
  void: { label: "빈 공간", mark: "空", note: "날 수 있어야 지남(시야는 막지 않음)" },
  snare: { label: "얽힘", mark: "縛", note: "얼음·유사·덩굴. 들어가면 그 차례 이동이 끝남" },
  spring: { label: "샘", mark: "泉", note: "여기서 차례를 끝내면 체력 1 회복" },
});
