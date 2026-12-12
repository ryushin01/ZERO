import { armamentEditorPage, armamentsPage } from "#bo/pages/armaments/index.js";
import { assetsPage } from "#bo/pages/assets/index.js";
import { cardEditorPage, cardsPage } from "#bo/pages/cards/index.js";
import { dailyPage } from "#bo/pages/daily/index.js";
import { dashboardPage } from "#bo/pages/dashboard/index.js";
import { dataPage } from "#bo/pages/data/index.js";
import { duelsPage } from "#bo/pages/duels/index.js";
import { entryPage } from "#bo/pages/entry/index.js";
import { metricsPage } from "#bo/pages/metrics/index.js";
import { notFoundPage } from "#bo/pages/not-found/index.js";
import { skirmishPage } from "#bo/pages/skirmish/index.js";
import { worldPage } from "#bo/pages/world/index.js";

/**
 * 화면 목록. 백오피스 묶음은 게임과 따로라 화면을 나누어 받지 않고 한 번에 받습니다(오프라인에서도 모두 뜸).
 * @type {Record<string, import("#bo/shared/lib/page.js").Page>}
 */
// 화면 이름 → 화면 객체. 백오피스는 화면 수가 적어 코드 분할 없이 모두 한 묶음에 넣습니다.
export const PAGES = {
  entry: entryPage,
  dashboard: dashboardPage,
  cards: cardsPage,
  card: cardEditorPage,
  armaments: armamentsPage,
  armament: armamentEditorPage,
  metrics: metricsPage,
  daily: dailyPage,
  world: worldPage,
  duels: duelsPage,
  skirmish: skirmishPage,
  assets: assetsPage,
  data: dataPage,
  "not-found": notFoundPage,
};
