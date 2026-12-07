// figure(신·영웅·몬스터) 엔티티의 공개 API. 다른 층은 이 파일에서만 가져옵니다.
// 엔티티 = 게임이 다루는 "명사" 하나(인물, 카드, 무구…)의 자료와 그것을 읽는 함수 묶음입니다.
export {
  CONTINENT_LABEL,
  CONTINENTS,
  ARK_FIGURE_COUNT,
  FIGURES,
  figuresOf,
  getArt,
  getFigure,
  getPantheon,
  getSummary,
  isArkArtLoaded,
  kindLabel,
  loadArkArt,
  loadSummaries,
  PANTHEONS,
} from "./model/figures.js";
export { genealogies, isKinLoaded, kinOf, loadKin, WORK_MEDIUM_LABEL, worksOf } from "./model/kin.js";
