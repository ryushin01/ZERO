import { effectiveBalance, loadDraft, saveDraft } from "#bo/features/balance-draft/index.js";
import { hasSession, setSession } from "#bo/shared/lib/index.js";
import { STORAGE_KEYS } from "#shared/config/index.js";
import { announce, h, morphChildren, storage } from "#shared/lib/index.js";

import { navigate, parseRoute } from "../routing/router.js";
import { PAGES } from "../routing/pages.js";
import { setupNav } from "./nav.js";

/**
 * @typedef {import("#bo/shared/lib/page.js").Page} Page
 * @typedef {import("#bo/shared/lib/page.js").PageContext} PageContext
 * @typedef {import("#shared/lib/balance/index.js").Balance} Balance
 */

/** 백오피스를 띄웁니다. 본문(main)만 다시 그리고, 액자·메뉴는 index.html의 것을 그대로 둡니다. */
export function startApp() {
  const main = /** @type {HTMLElement} */ (document.getElementById("main"));
  const state = {
    draft: loadDraft(),
    records: storage.read(STORAGE_KEYS.records, null),
    duel: storage.read(STORAGE_KEYS.duel, null),
    session: hasSession(),
    /** @type {Record<string, Record<string, any>>} 화면별 임시 상태(거르기, 입력 중인 값 등) */
    ui: {},
  };
  let lastPath = "";
  /** @type {string | null} */
  let pendingFocus = null;
  const nav = setupNav();

  /** @returns {{ page: Page, route: { name: string, params: string[] }, path: string }} */
  function current() {
    const route = parseRoute();
    const path = [route.name, ...route.params].join("/");
    const page = PAGES[route.name] ?? PAGES["not-found"];
    if (!state.session && !page.open) return { page: PAGES.entry, route: { name: "entry", params: [] }, path: "entry" };
    return { page, route, path };
  }

  /** @param {{ name: string, params: string[] }} route @param {string} path @returns {PageContext} */
  function makeContext(route, path) {
    const ui = (state.ui[path] ??= {});
    return {
      route,
      draft: state.draft,
      balance: effectiveBalance(state.draft),
      records: state.records,
      duel: state.duel,
      ui,
      setUi(patch) {
        Object.assign(ui, patch);
        render();
      },
      commit(draft, message) {
        state.draft = saveDraft(draft);
        if (message) announce(message);
        render();
      },
      navigate,
      announce,
      focusAfterRender(selector) {
        pendingFocus = selector;
      },
      enter() {
        setSession(true);
        state.session = true;
        nav.show(true);
      },
      leave() {
        setSession(false);
        state.session = false;
        state.ui = {};
        nav.show(false);
      },
    };
  }

  function render() {
    const { page, route, path } = current();
    const ctx = makeContext(route, path);
    const changed = path !== lastPath;
    lastPath = path;
    document.title = `${page.title(ctx)} — ZERO 백오피스`;
    const view = page.view(ctx);
    const next = document.createDocumentFragment();
    // 화면마다 다른 키를 주어 화면이 바뀌면 본문을 새로 넣습니다(블록 열기 움직임이 다시 돕니다).
    next.append(h("div", { class: `page page--${route.name}`, "data-key": path }, view));
    morphChildren(main, next);
    nav.mark(route.name);
    if (changed) {
      window.scrollTo(0, 0);
      // 화면이 바뀌면 제목(h1)으로 초점을 옮겨 화면 낭독기가 새 화면을 읽게 합니다.
      main.querySelector("h1")?.focus({ preventScroll: true });
    }
    if (pendingFocus) {
      const target = /** @type {HTMLElement | null} */ (main.querySelector(pendingFocus));
      pendingFocus = null;
      target?.focus();
    }
  }

  /** @returns {[Page, PageContext]} */
  const pageAndContext = () => {
    const { page, route, path } = current();
    return [page, makeContext(route, path)];
  };

  document.addEventListener("click", (event) => {
    const el = /** @type {HTMLElement | null} */ (
      event.target instanceof Element ? event.target.closest("[data-action]") : null
    );
    if (!el || !main.contains(el)) return;
    const [page, ctx] = pageAndContext();
    const handler = page.actions?.[/** @type {string} */ (el.dataset.action)];
    if (!handler) return;
    event.preventDefault();
    handler(ctx, el, event);
  });

  /** @param {Event} event */
  const onInput = (event) => {
    const el = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (
      event.target instanceof Element ? event.target.closest("[data-input]") : null
    );
    if (!el || !main.contains(el)) return;
    // 글자 입력은 input, 고르기·켜고 끄기·파일은 change에서 한 번만 처리합니다.
    const typed = el instanceof HTMLInputElement && !["checkbox", "radio", "file"].includes(el.type);
    if (event.type !== (typed ? "input" : "change")) return;
    const [page, ctx] = pageAndContext();
    page.inputs?.[/** @type {string} */ (el.dataset.input)]?.(ctx, el, event);
  };
  document.addEventListener("input", onInput);
  document.addEventListener("change", onInput);

  document.addEventListener("submit", (event) => {
    const form = /** @type {HTMLFormElement} */ (event.target);
    const name = form.dataset.form;
    if (!name || !main.contains(form)) return;
    event.preventDefault();
    const [page, ctx] = pageAndContext();
    page.forms?.[name]?.(ctx, form, event);
  });

  // 게임 탭에서 듀얼·기록이 바뀌거나, 다른 백오피스 탭에서 값을 고치면 이 탭도 다시 그립니다.
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === STORAGE_KEYS.balance) state.draft = loadDraft();
    if (event.key === null || event.key === STORAGE_KEYS.duel) state.duel = storage.read(STORAGE_KEYS.duel, null);
    if (event.key === null || event.key === STORAGE_KEYS.records)
      state.records = storage.read(STORAGE_KEYS.records, null);
    render();
  });

  window.addEventListener("hashchange", render);
  nav.show(state.session);
  render();
}
