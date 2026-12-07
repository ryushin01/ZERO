// 앱의 뼈대. 주소와 상태를 보고 "지금 어떤 화면을 그릴지" 정해 그리고, 화면의 클릭·입력·키보드를 받아
// 그 화면의 처리 함수로 보냅니다. 리액트로 치면 라우터 + 루트 컴포넌트 + 이벤트 시스템을 합친 자리입니다.
import { afterLoadIdle, announce, h, morphChildren, prefersReducedMotion } from "#shared/lib/index.js";
import { closeDialogs, focusHeading } from "#shared/ui/index.js";
import { siteHeader } from "#widgets/site-header/index.js";

// 처음 화면만 여기서 바로 가져옵니다(첫 화면 묶음에 들어감). 다른 화면은 아래 PAGE_LOADERS가 필요할 때 받습니다.
import { titlePage } from "#pages/title/index.js";

import { createStore } from "../model/store.js";
import { navigate, parseRoute } from "../routing/router.js";

/**
 * 화면(page) 규약: 모든 화면은 아래 모양의 객체 하나를 내보냅니다.
 * - title: 브라우저 탭 제목 / view: 화면 DOM을 만들어 돌려줌(리액트 컴포넌트의 return에 해당)
 * - surface: 배경이 어두운지 밝은지 / screen: 화면을 가르는 이름(바뀌면 새 화면으로 봄)
 * - context: 머리말에 보일 지금 위치 / redirect: 다른 주소로 보내야 하면 그 주소
 * - actions: data-action 이름 → 클릭 처리 / inputs: data-input 이름 → 입력 처리 / keydown: 키보드 처리
 * - mount: 화면에 처음 들어올 때 한 번(정리 함수를 돌려줄 수 있음. useEffect와 비슷) / afterRender: 그릴 때마다
 * PageContext는 화면 함수들이 받는 인수(ctx)의 타입으로, 아래 makeContext가 돌려주는 값 그대로입니다.
 * @typedef {ReturnType<typeof makeContext>} PageContext
 * @typedef {{
 *   title: (ctx: PageContext) => string,
 *   view: (ctx: PageContext) => Node | Node[],
 *   surface?: (ctx: PageContext) => "dark" | "light",
 *   screen?: (ctx: PageContext) => string,
 *   context?: (ctx: PageContext) => string,
 *   redirect?: (ctx: PageContext) => string | null,
 *   actions?: Record<string, (ctx: PageContext, el: HTMLElement, event: Event) => void>,
 *   inputs?: Record<string, (ctx: PageContext, el: HTMLInputElement, event: Event) => void>,
 *   keydown?: (ctx: PageContext, event: KeyboardEvent) => void,
 *   mount?: (ctx: PageContext, main: HTMLElement) => (() => void) | void,
 *   afterRender?: (ctx: PageContext, main: HTMLElement) => void,
 *   stableUi?: boolean,
 * }} Page
 * stableUi: 화면(screen)이 바뀌어도 같은 ui 상태를 씁니다. 화면 이름을 ui 상태에서 정하는 page(2인 듀얼)에 씁니다.
 */

/**
 * 화면별 코드 분할: 처음 화면만 첫 화면 묶음에 넣고, 나머지 화면은 그 화면에 처음 들어갈 때 받습니다.
 * import("...")는 "동적 import"로, 불렸을 때 그 파일을 네트워크로 받아 오는 Promise를 돌려줍니다.
 * 판 진행(전투 화면 등)·도감·도움말·듀얼은 각자 따로 받는 묶음이 됩니다.
 * @type {Record<string, () => Promise<Page>>}
 */
const PAGE_LOADERS = {
  new: () => import("#pages/new-run/index.js").then((m) => m.newRunPage),
  run: () => import("#pages/run/index.js").then((m) => m.runPage),
  codex: () => import("#pages/codex/index.js").then((m) => m.codexPage),
  guide: () => import("#pages/guide/index.js").then((m) => m.guidePage),
  duel: () => import("#pages/duel/index.js").then((m) => m.duelPage),
  skirmish: () => import("#pages/skirmish/index.js").then((m) => m.skirmishPage),
  "not-found": () => import("#pages/not-found/index.js").then((m) => m.notFoundPage),
};

// 받아 둔 화면. 한 번 받은 화면은 여기에 넣어 두고 다시 받지 않습니다.
/** @type {Record<string, Page>} */
const PAGES = { title: titlePage };

// 카드 상세·덱 보기는 처음 열 때 받습니다.
const loadCardDetail = () => import("#widgets/card-detail/index.js");

// 따로 받는 대화상자 묶음을 받지 못했을 때의 안내 (보통 첫 화면 뒤에 미리 받아 두므로 자주 일어나지 않음)
const OFFLINE_DIALOG = "연결이 끊겨 열지 못했습니다. 연결되면 다시 눌러 주세요.";

// 카드 상세 열기. 묶음을 받은 뒤 그 안의 openCardDetail을 꺼내({ ... } 구조 분해) 부릅니다.
/** @param {string} cardId */
const openCard = (cardId) =>
  void loadCardDetail()
    .then(({ openCardDetail }) => openCardDetail(cardId))
    .catch(() => announce(OFFLINE_DIALOG));

// 덱 보기 열기. 덱 보기 묶음과 카드 상세 묶음을 함께 받아, 덱에서 카드를 누르면 상세가 열리게 잇습니다.
/** @param {string} title @param {{ uid: string, id: string, up: boolean }[]} cards @param {string} [empty] */
const openDeck = (title, cards, empty) =>
  void Promise.all([import("#widgets/deck-view/index.js"), loadCardDetail()])
    .then(([{ openDeckView }, { openCardDetail }]) => openDeckView({ title, cards, empty, onSelect: openCardDetail }))
    .catch(() => announce(OFFLINE_DIALOG));

/**
 * 연결이 끊겨 화면 묶음을 받지 못했을 때의 안내. 첫 화면 묶음에 들어 있어 따로 받지 않습니다.
 * 새로 고치면 브라우저의 오류 화면만 남으므로 게임 안에서 알리고, 연결되면(online) 그 화면을 다시 받습니다.
 * @type {Page}
 */
const offlinePage = {
  // 연결된 뒤 받은 화면을 새 화면으로 그리도록(초점 이동·mount) 따로 이름을 씁니다.
  screen: () => "offline",
  title: () => "연결 끊김",
  surface: () => "dark",
  view: () =>
    h(
      "section",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "Offline"),
      h("h1", null, "연결이 끊겨 이 화면을 받지 못했습니다"),
      h(
        "p",
        null,
        "게임 자료와 진행 기록은 이 기기에 그대로 있습니다. 이 화면은 처음 들어갈 때 받으므로, 연결되면 바로 엽니다.",
      ),
      h("a", { href: "#/", class: "button" }, "처음 화면으로"),
    ),
};

/**
 * 따로 받는 묶음을 받지 못하면(새 배포로 옛 묶음이 사라진 탭 등) 한 번만 새로 고칩니다.
 * 같은 탭에서 연달아 실패하면 새로 고치지 않고 알립니다.
 * sessionStorage는 탭을 닫으면 지워지는 저장소라 "이 탭에서 이미 새로 고쳤는지"를 적어 두기에 맞습니다.
 */
const RELOADED = "zero:chunk-reload";
function recoverFromChunkError() {
  // 연결이 끊겼으면 새로 고쳐도 받지 못하므로 새로 고치지 않습니다. (화면은 offlinePage가 안내)
  if (!navigator.onLine) return;
  // 이미 한 번 새로 고쳤는데 또 실패했으면 무한 새로 고침이 되지 않게 알리기만 합니다.
  if (sessionStorage.getItem(RELOADED)) {
    announce("화면을 받지 못했습니다. 연결을 확인하고 새로 고쳐 주세요.");
    return;
  }
  sessionStorage.setItem(RELOADED, "1");
  window.location.reload();
}
// Vite가 묶음을 받지 못했을 때 내는 이벤트. preventDefault로 기본 동작(오류 던지기)을 막고 직접 복구합니다.
window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  recoverFromChunkError();
});

// 화면 함수들에 넘길 "문맥(ctx)"을 만듭니다. 화면은 스토어를 직접 만지지 않고 이 객체로만 읽고 바꿉니다.
/** @param {ReturnType<typeof createStore>} store @param {{ name: string, params: string[] }} route @param {string} uiKey */
function makeContext(store, route, uiKey) {
  const { state } = store;
  return {
    route,
    run: state.run,
    settings: state.settings,
    records: state.records,
    // 이 화면의 임시 상태. 아직 없으면 빈 객체
    ui: state.ui[uiKey] ?? {},
    // 임시 상태 바꾸기. 화면이 자기 열쇠(uiKey)를 몰라도 되게 여기서 끼워 넣습니다.
    /** @param {Record<string, any>} patch */
    setUi: (patch) => store.setUi(uiKey, patch),
    setRun: store.setRun,
    /** @param {() => void} fn */
    // 여러 변경을 묶어 한 번만 다시 그립니다.
    batch: store.batch,
    setSettings: store.setSettings,
    setRecords: store.setRecords,
    resetRecords: store.resetRecords,
    navigate,
    announce,
    openCard,
    openDeck,
  };
}

// 앱을 만듭니다. header·main은 index.html에 미리 있는 두 요소입니다.
/** @param {{ header: HTMLElement, main: HTMLElement }} roots */
export function createApp({ header, main }) {
  const store = createStore();
  // 마지막으로 그린 화면 이름. 비어 있으면 아직 한 번도 그리지 않은 것(첫 진입)
  let lastScreen = "";
  // 지금 화면의 mount가 돌려준 정리 함수
  /** @type {(() => void) | void} */
  let cleanup;
  // 지금 그려진 화면과 그 문맥. 이벤트가 오면 이 화면의 처리 함수를 찾습니다.
  /** @type {{ page: Page, ctx: PageContext } | null} */
  let current = null;

  // 받는 중인 화면(같은 화면을 동시에 두 번 받지 않게)
  /** @type {Record<string, Promise<void>>} */
  const loading = {};
  // 연결이 끊겨 받지 못한 화면
  /** @type {Set<string>} */
  const offline = new Set();

  // 화면 묶음을 받기 시작합니다. 다 받으면 다시 그립니다.
  /** @param {string} name */
  function loadPage(name) {
    loading[name] ??= PAGE_LOADERS[name]()
      .then((page) => {
        // vite:preloadError를 막으면(preventDefault) 받지 못한 import가 오류 없이 undefined로 끝나므로 실패로 다룹니다.
        if (!page) throw new Error(`${name} 화면 묶음을 받지 못했습니다.`);
        PAGES[name] = page;
        // 무사히 받았으니 "새로 고친 적 있음" 표시를 지웁니다.
        sessionStorage.removeItem(RELOADED);
        renderRoute();
      })
      .catch(() => {
        // 실패하면 다음에 다시 받을 수 있게 기록을 지웁니다.
        delete loading[name];
        if (!navigator.onLine) {
          offline.add(name);
          render();
          return;
        }
        recoverFromChunkError();
      });
  }

  /** 지금 주소의 화면. 아직 받지 않은 화면이면 받기 시작하고 null을 돌려줍니다. */
  function resolve() {
    const route = parseRoute();
    // `in`: 객체에 그 열쇠가 있는지 봅니다. 받았거나 받을 수 있는 화면이 아니면 404 화면으로 갑니다.
    const name = route.name in PAGES || route.name in PAGE_LOADERS ? route.name : "not-found";
    let page = PAGES[name];
    if (!page && offline.has(name)) page = offlinePage;
    if (!page) {
      loadPage(name);
      return null;
    }
    // 화면 이름(screen)을 물어보려고 임시 문맥을 먼저 만듭니다.
    const probe = makeContext(store, route, route.name);
    // 화면이 이름을 정해 주지 않으면 주소 조각을 "/"로 이어 씁니다(예: "codex/gods").
    const screen = page.screen ? page.screen(probe) : [route.name, ...route.params].join("/");
    // stableUi인 화면은 화면 이름이 바뀌어도 같은 임시 상태를 쓰고, 아니면 화면 이름마다 따로 씁니다.
    return { route, page, screen, ctx: makeContext(store, route, page.stableUi ? route.name : screen) };
  }

  // 화면 그리기. 상태나 주소가 바뀔 때마다 불립니다. 여러 번 불려도 결과가 같도록 "지금 상태 → 화면"만 계산합니다.
  function render() {
    const resolved = resolve();

    // 화면을 받는 동안에는 지금 화면을 그대로 두고(첫 진입이면 빈 본문), 받은 뒤 다시 그립니다.
    // aria-busy는 화면 낭독기에 "아직 바뀌는 중"이라고 알리는 속성입니다.
    if (resolved === null) main.setAttribute("aria-busy", "true");
    else main.removeAttribute("aria-busy");
    if (!resolved) return;
    const { page, screen, ctx } = resolved;
    // 화면이 "여기 말고 저기로"라고 하면(예: 진행 중인 판이 없는데 #/run) 그 주소로 바꿉니다.
    // replace는 뒤로 가기 기록에 남기지 않아, 뒤로 가기를 눌러도 다시 튕기지 않습니다.
    const redirect = page.redirect?.(ctx);
    if (redirect) {
      window.location.replace(redirect);
      return;
    }
    current = { page, ctx };

    // 배경 밝기와 움직임 설정을 <body>의 data- 속성으로 적어 CSS가 읽게 합니다.
    document.body.dataset.surface = page.surface?.(ctx) ?? "dark";
    document.body.dataset.motion = ctx.settings.motion;
    // 화면마다 고유한 탭 제목(접근성 기준)
    document.title = `${page.title(ctx)} — ZERO`;

    // 머리말을 다시 그립니다. DocumentFragment는 화면에 붙지 않은 임시 상자로, morph에 넘길 "새 모양"을 담습니다.
    const fragment = document.createDocumentFragment();
    fragment.append(
      ...siteHeader({
        route: ctx.route.name,
        context: page.context?.(ctx) ?? "",
        deckCount: ctx.run && ctx.route.name === "run" ? ctx.run.deck.length : null,
      }),
    );
    morphChildren(header, fragment);

    // 본문의 새 모양. 노드 하나를 줘도 배열로 맞춰 다룹니다.
    const view = page.view(ctx);
    const nodes = Array.isArray(view) ? view : [view];
    // 화면이 바뀌었으면 통째로 갈아 끼우고, 같은 화면이면 달라진 곳만 고칩니다(아래 else).
    if (screen !== lastScreen) {
      const first = lastScreen === "";

      // 판의 화면(지도·전투·보상 등)은 떠나면 다시 쓰지 않으므로 그 임시 상태를 지웁니다. 도감 거르기처럼 주소별 상태는 남깁니다.
      if (lastScreen.startsWith("run:")) store.dropUi(lastScreen);
      lastScreen = screen;
      // 앞 화면의 정리 함수를 부르고(리스너·애니메이션 해제), 열려 있던 대화상자를 닫습니다.
      if (typeof cleanup === "function") cleanup();
      closeDialogs();
      main.replaceChildren(...nodes);
      // 새 화면은 맨 위에서 시작합니다.
      window.scrollTo({ top: 0 });

      // 화면이 바뀌면 제목으로 초점을 옮겨 화면 낭독기가 새 화면을 알게 합니다. (첫 진입은 제외)
      // 제목이 없는 화면이면 본문 자체로 옮깁니다.
      if (!first && !focusHeading(main)) main.focus({ preventScroll: true });
      // 새 화면의 mount를 부르고 정리 함수를 받아 둡니다. `?.(`는 mount가 없으면 부르지 않습니다.
      cleanup = page.mount?.(ctx, main);
    } else {
      // 같은 화면: 새 모양과 비교해 달라진 곳만 고칩니다. 초점·스크롤·애니메이션이 유지됩니다.
      const next = document.createDocumentFragment();
      next.append(...nodes);
      morphChildren(main, next);
    }
    // 그린 뒤에 할 일(스크롤 맞추기 등)이 있는 화면은 여기서 합니다.
    page.afterRender?.(ctx, main);
  }

  // 어느 화면에서나 쓰는 동작. 화면의 actions에 없을 때 여기서 찾습니다.
  /** @type {Record<string, (ctx: PageContext) => void>} */
  const globalActions = {
    "open-deck": (ctx) => {
      const { run } = ctx;
      // 머리말의 "덱 ○장" 단추: 정렬 함수를 필요할 때 받아 덱 보기를 엽니다.
      if (run) void import("#features/run/index.js").then(({ sortDeck }) => ctx.openDeck("내 덱", sortDeck(run.deck)));
    },
  };

  // 이벤트 위임: 단추마다 리스너를 붙이지 않고 문서 전체의 클릭을 한 번만 듣습니다.
  // 화면을 다시 그려도(morph) 리스너를 다시 붙일 필요가 없고, 낡은 함수가 남지 않습니다.
  document.addEventListener("click", (event) => {
    if (!current) return;
    // 누른 곳에서 위로 올라가며 data-action이 있는 가장 가까운 요소를 찾습니다(단추 안의 글자를 눌러도 단추를 찾음).
    const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest?.("[data-action]"));
    // 대화상자 안의 클릭은 대화상자가 스스로 처리하므로 건드리지 않습니다.
    if (!el || el.closest("dialog")) return;
    const name = /** @type {string} */ (el.dataset.action);
    // 화면의 처리 함수를 먼저 찾고, 없으면 공용 동작에서 찾습니다.
    const handler = current.page.actions?.[name] ?? globalActions[name];
    if (!handler) return;
    // 링크(<a>)에 data-action이 붙어 있어도 주소로 이동하지 않게 기본 동작을 막습니다.
    event.preventDefault();
    handler(current.ctx, el, event);
  });

  // 입력도 같은 방식으로 위임합니다. data-input 이름으로 화면의 inputs에서 처리 함수를 찾습니다.
  const onInput = (event) => {
    if (!current) return;
    const el = /** @type {HTMLInputElement} */ (event.target);
    const name = el.dataset?.input;
    if (name) current.page.inputs?.[name]?.(current.ctx, el, event);
  };
  // input은 글자를 칠 때마다, change는 고르기·체크처럼 값이 정해졌을 때 납니다. 둘 다 같은 함수로 받습니다.
  document.addEventListener("input", onInput);
  document.addEventListener("change", onInput);

  // 키보드 단축키. 대화상자가 열려 있으면 화면 단축키는 쉬게 합니다(대화상자 안의 키 입력과 겹치지 않게).
  document.addEventListener("keydown", (event) => {
    if (!current || document.querySelector("dialog[open]")) return;
    current.page.keydown?.(current.ctx, event);
  });

  /**
   * 주소(해시)가 바뀌거나 받고 있던 화면 묶음이 도착해 다른 화면으로 옮길 때는
   * View Transitions API로 앞 화면과 새 화면을 부드럽게 겹쳐 바꿉니다.
   * document.startViewTransition(fn)은 ① 지금 화면을 사진으로 찍고 ② fn을 불러 DOM을 바꾸게 한 뒤
   * ③ 옛 사진에서 새 화면으로 넘어가는 효과(기본은 서서히 겹치기)를 브라우저가 대신 그려 줍니다.
   * (리액트의 <ViewTransition>이 안에서 쓰는 것과 같은 브라우저 기능입니다)
   * - 같은 화면 안의 변화(도감 거르기 등), 첫 진입, 아직 받는 중인 화면은 효과 없이 바로 그립니다.
   * - 움직임을 껐거나 운영체제가 동작 줄이기면 쓰지 않습니다. API가 없는 브라우저도 바로 그립니다.
   * - 판 진행처럼 상태가 바뀌어 넘어가는 화면(지도 → 전투)은 store.subscribe 쪽이라 늘 바로(동기로) 그립니다.
   *   (전환 효과는 DOM을 한 박자 늦게 바꾸므로, 바꾼 직후 초점을 옮기는 코드와 어긋날 수 있기 때문)
   */
  function renderRoute() {
    const next = resolve();
    // 아래 조건이 모두 참일 때만 전환 효과를 씁니다(&&는 앞이 거짓이면 뒤를 보지 않음).
    const animated =
      next !== null &&
      next.screen !== lastScreen &&
      lastScreen !== "" &&
      store.state.settings.motion === "on" &&
      !prefersReducedMotion() &&
      typeof document.startViewTransition === "function";
    if (animated) document.startViewTransition(render);
    else render();
  }
  // 상태가 바뀌면 다시 그립니다(전환 효과 없이 바로).
  store.subscribe(render);
  window.addEventListener("hashchange", renderRoute);

  // 연결이 돌아오면 받지 못했던 화면을 다시 받습니다.
  window.addEventListener("online", () => {
    if (!offline.size) return;
    offline.clear();
    // 첫 화면을 그립니다.
    render();
  });
  render();

  // 자주 가는 화면(새 기록·판·도감)은 첫 화면 뒤 한가할 때 미리 받아 두어, 처음 들어갈 때도 바로 그립니다.
  afterLoadIdle(
    () => {
      for (const name of ["new", "run", "codex"]) void PAGE_LOADERS[name]().catch(() => undefined);
    },
    { delay: 3000 },
  );
  return store;
}
