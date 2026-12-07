import { pageTitle } from "#bo/shared/ui/index.js";
import { h } from "#shared/lib/index.js";

/** @type {import("#bo/shared/lib/page.js").Page} */
// 없는 주소로 들어왔을 때의 화면
export const notFoundPage = {
  title: () => "찾을 수 없는 화면",
  view: () => [
    pageTitle({ ko: "찾을 수 없는 화면", en: "Ø", lead: "주소가 바뀌었거나 없는 화면입니다." }),
    h("a", { class: "btn btn--solid", href: "#/dashboard" }, "대시보드로"),
  ],
};
