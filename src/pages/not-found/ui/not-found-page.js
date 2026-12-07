import { h } from "#shared/lib/index.js";

// 없는 주소로 들어왔을 때의 화면. 화면 규약(Page)에 맞춘 가장 작은 예입니다: 제목, 배경, view만 있습니다.
/** @type {import("#app/render/app.js").Page} */
export const notFoundPage = {
  title: () => "찾을 수 없는 페이지",
  surface: () => "dark",
  view: () =>
    h(
      "section",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "Nothing here"),
      h("h1", null, "이 기록은 이미 지워졌습니다"),
      h("p", null, "주소가 바뀌었거나 없는 화면입니다."),
      // 주소를 옮기는 동작이라 <button>이 아니라 링크(<a href>)입니다. 모양만 단추처럼 보이게 합니다.
      h("a", { href: "#/", class: "button" }, "처음 화면으로"),
    ),
};
