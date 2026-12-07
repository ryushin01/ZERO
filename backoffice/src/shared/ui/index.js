// 백오피스 공용 UI 부품: 제목, 작품 블록, 입력 칸, 단추, 안내·오류, 막대, 쪽 넘기기 등.
// 화면들이 같은 모양·같은 접근성 속성을 쓰도록 한곳에서 만듭니다.
import { h } from "#shared/lib/index.js";

/**
 * 백오피스 공용 화면 조각. 레이아웃·글꼴·색·움직임은 레퍼런스(Studio Wøy)의 언어를 따릅니다.
 * - 큰 제목: Questrial, 넓은 자간, 옅은 그림자, 아래 짧은 막대
 * - 작품 블록: 그림 상자 위에 겹친 설명 상자(그림자 7px 7px 16px)
 * - 블록 열기(reveal): 덮개가 왼쪽에서 덮었다가 오른쪽으로 걷히며 내용이 드러남
 */

/**
 * 화면 제목. 영어 큰 글자는 장식이고, 화면 낭독기는 한국어 제목을 먼저 읽습니다.
 * @param {{ ko: string, en: string, lead?: string, align?: "left" | "center" }} options
 */
export function pageTitle({ ko, en, lead, align = "left" }) {
  return h(
    "header",
    { class: ["page-head", align === "center" && "page-head--center"] },
    h(
      "h1",
      { class: "page-head__title", tabindex: "-1" },
      h("span", { class: "eyebrow" }, ko),
      h("span", { class: "display reveal", lang: "en", "aria-hidden": "true" }, h("span", null, en)),
    ),
    lead ? h("p", { class: "lead" }, lead) : null,
  );
}

/**
 * 작품 블록: 그림 상자와 겹친 설명 상자. 대시보드의 요약 칸 등에 씁니다.
 * @param {{ key: string, media: Node, title: string, text?: string, href?: string, link?: string, flip?: boolean, delay?: number }} options
 */
export function work({ key, media, title, text, href, link, flip = false, delay = 0 }) {
  return h(
    "article",
    { class: ["work", flip && "work--flip"], "data-key": key, style: { "--delay": `${delay}ms` } },
    h("div", { class: "work__media reveal reveal--soft" }, h("div", null, media)),
    h(
      "div",
      { class: "work__caption reveal reveal--deep" },
      h(
        "div",
        null,
        h("h2", { class: "work__title" }, title),
        text ? h("p", { class: "work__text" }, text) : null,
        href ? h("a", { class: "discover", href }, link ?? "자세히", h("span", { "aria-hidden": "true" }, " →")) : null,
      ),
    ),
  );
}

/** 어두운 이름표(레퍼런스의 구성원 이름 상자) @param {string} text @param {string} [sub] */
export const tag = (text, sub) =>
  h(
    "span",
    { class: "tag" },
    h("span", { class: "tag__main" }, text),
    sub ? h("span", { class: "tag__sub" }, sub) : null,
  );

/**
 * @typedef {{
 *   id: string, label: string, value?: string | number, error?: string, hint?: string,
 *   type?: string, input?: string, attrs?: Record<string, any>,
 * }} FieldOptions
 */

/** 입력 칸: 레이블, 도움말, 오류(aria-invalid·aria-describedby로 연결) @param {FieldOptions} options */
// 입력 칸의 접근성: <label for>로 이름을 잇고, 오류가 있으면 aria-invalid와 aria-describedby로 오류 글을 잇습니다.
export function field({ id, label, value = "", error, hint, type = "text", input, attrs = {} }) {
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return h(
    "div",
    { class: ["field", error && "field--error"] },
    h("label", { class: "field__label", for: id }, label),
    h("input", {
      class: "field__input",
      id,
      name: id,
      type,
      value: String(value),
      "data-input": input,
      "aria-invalid": error ? "true" : null,
      "aria-describedby": described || null,
      ...attrs,
    }),
    hint ? h("p", { class: "field__hint", id: `${id}-hint` }, hint) : null,
    error ? h("p", { class: "field__error", id: `${id}-error` }, error) : null,
  );
}

/**
 * 고르기 칸
 * @param {{ id: string, label: string, value: string, options: [string, string][], input?: string, hint?: string, attrs?: Record<string, any> }} options
 */
export function selectField({ id, label, value, options, input, hint, attrs = {} }) {
  return h(
    "div",
    { class: "field" },
    h("label", { class: "field__label", for: id }, label),
    h(
      "select",
      {
        class: "field__input field__select",
        id,
        name: id,
        "data-input": input,
        "aria-describedby": hint ? `${id}-hint` : null,
        ...attrs,
      },
      options.map(([optionValue, text]) => h("option", { value: optionValue, selected: optionValue === value }, text)),
    ),
    hint ? h("p", { class: "field__hint", id: `${id}-hint` }, hint) : null,
  );
}

/** 켜고 끄기 칸 @param {{ id: string, label: string, checked: boolean, input?: string, hint?: string, attrs?: Record<string, any> }} options */
export function checkField({ id, label, checked, input, hint, attrs = {} }) {
  return h(
    "div",
    { class: "check" },
    h("input", {
      class: "check__input",
      type: "checkbox",
      id,
      name: id,
      checked,
      "data-input": input,
      "aria-describedby": hint ? `${id}-hint` : null,
      ...attrs,
    }),
    h("label", { class: "check__label", for: id }, label),
    hint ? h("p", { class: "field__hint", id: `${id}-hint` }, hint) : null,
  );
}

/**
 * 버튼. kind: solid(어두운 상자), line(밑줄 막대)
 * @param {string} text @param {{ action?: string, kind?: "solid" | "line", type?: "button" | "submit", attrs?: Record<string, any> }} [options]
 */
export const button = (text, { action, kind = "solid", type = "button", attrs = {} } = {}) =>
  h("button", { type, class: ["btn", `btn--${kind}`], "data-action": action, ...attrs }, text);

/** 화면 안 안내(바뀌면 화면 낭독기가 읽음). 늘 그려 두고 글만 바꿉니다. @param {string} [text] @param {string} [key] */
export const statusNote = (text = "", key = "status") =>
  h("p", { class: ["status-note", text && "status-note--on"], role: "status", "data-key": key }, text);

/** 오류 목록(가져오기 등). 나타나면 바로 읽히도록 alert @param {string} title @param {string[]} errors @param {string} id */
// role="alert": 나타나는 즉시 화면 낭독기가 하던 말을 끊고 읽습니다(급한 안내에만 씀).
export const errorList = (title, errors, id) =>
  errors.length
    ? h(
        "div",
        { class: "error-box", role: "alert", id, tabindex: "-1" },
        h("p", { class: "error-box__title" }, title),
        h(
          "ul",
          null,
          errors.slice(0, 12).map((text) => h("li", null, text)),
        ),
        errors.length > 12 ? h("p", null, `그 밖에 ${errors.length - 12}건`) : null,
      )
    : null;

/**
 * 가로 막대(지표). 값과 함께 글로도 적습니다.
 * @param {number} ratio 0~1 @param {string} label
 */
export const meter = (ratio, label) =>
  h(
    "span",
    { class: "meter" },
    h(
      "span",
      { class: "meter__track", "aria-hidden": "true" },
      h("span", { class: "meter__bar", style: { width: `${Math.max(0, Math.min(1, ratio)) * 100}%` } }),
    ),
    h("span", { class: "meter__value" }, label),
  );

/** 그림 @param {Record<string, any>} attrs @param {string} alt @param {string} [className] */
export const picture = (attrs, alt, className = "art") =>
  h("img", { ...attrs, alt, class: className, decoding: "async" });

/**
 * 쪽 나누기
 * @param {{ page: number, pages: number, action: string, label: string }} options
 */
export function pager({ page, pages, action, label }) {
  if (pages <= 1) return null;
  return h(
    "nav",
    { class: "pager", "aria-label": label },
    button("이전", { action, kind: "line", attrs: { "data-page": page - 1, disabled: page <= 1 } }),
    h("span", { class: "pager__now", "aria-live": "off" }, `${page} / ${pages}쪽`),
    button("다음", { action, kind: "line", attrs: { "data-page": page + 1, disabled: page >= pages } }),
  );
}

/** 위로 스크롤 안내 점(레퍼런스의 스크롤 표시) */
export const scrollCue = () =>
  h("span", { class: "scroll-cue", "aria-hidden": "true" }, h("span", { class: "scroll-cue__dot" }));
