/**
 * 화면(page) 규약. 앱(app/render)이 ctx를 만들어 넘기고, 화면은 그리기와 이벤트 처리만 합니다.
 *
 * @typedef {import("#shared/lib/balance/index.js").Balance} Balance
 * @typedef {{
 *   route: { name: string, params: string[] },
 *   draft: Balance,
 *   balance: Balance,
 *   records: unknown,
 *   duel: unknown,
 *   ui: Record<string, any>,
 *   setUi: (patch: Record<string, any>) => void,
 *   commit: (draft: Balance, message: string) => void,
 *   navigate: (hash: string) => void,
 *   announce: (message: string) => void,
 *   focusAfterRender: (selector: string) => void,
 *   enter: () => void,
 *   leave: () => void,
 * }} PageContext
 * @typedef {{
 *   title: (ctx: PageContext) => string,
 *   view: (ctx: PageContext) => Node | Node[],
 *   actions?: Record<string, (ctx: PageContext, el: HTMLElement, event: Event) => void>,
 *   inputs?: Record<string, (ctx: PageContext, el: HTMLInputElement | HTMLSelectElement, event: Event) => void>,
 *   forms?: Record<string, (ctx: PageContext, form: HTMLFormElement, event: Event) => void>,
 *   open?: boolean,
 * }} Page open: 입장하지 않아도 볼 수 있는 화면
 */
// 이 파일에는 타입 설명만 있습니다. `export {}`는 "이 파일은 모듈"이라고 알려 주는 빈 내보내기입니다.
export {};
