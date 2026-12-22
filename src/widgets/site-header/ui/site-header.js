import { h } from "#shared/lib/index.js";

import "./site-header.css";

/**
 * 고정 머리글. 왼쪽 로고, 가운데 지금 위치, 오른쪽 메뉴의 세 칸 구성입니다.
 * 요소 세 개를 배열로 돌려주고, 앱 뼈대가 index.html의 <header> 안에 넣습니다.
 * @param {{ route: string, context: string, deckCount: number | null }} props
 */
export function siteHeader({ route, context, deckCount }) {
  // 메뉴 링크 하나. 지금 보고 있는 화면의 링크에는 aria-current="page"를 붙여 화면 낭독기와 CSS가 알게 합니다.
  const link = (href, name, label) =>
    h("li", null, h("a", { href, class: "site-header__link", "aria-current": route === name ? "page" : null }, label));

  return [
    h(
      "a",
      { href: "#/", class: "site-header__brand" },
      // 로고는 장식이고(alt=""), 링크의 이름은 이 숨은 글자가 맡습니다.
      h("span", { class: "sr-only" }, "ZERO 처음 화면"),

      // width·height를 적어 그림을 받기 전에도 자리를 잡아 둡니다.
      // 피규어 게임은 바탕 없는 반전 로고를 씁니다(밝은 바탕에 검은 네모가 뜨지 않게).
      route === "skirmish"
        ? h("img", {
            class: "site-header__logo site-header__logo--inverted",
            src: "/logo-inverted.svg",
            alt: "",
            width: 30,
            height: 30,
          })
        : h("img", { class: "site-header__logo", src: "/logo.svg", alt: "", width: 30, height: 30 }),
    ),
    h("p", { class: "site-header__context label" }, context),
    h(
      "nav",
      // <nav>에 이름을 붙여 화면 낭독기의 "탐색 영역 목록"에서 구별되게 합니다.
      { class: "site-header__nav", "aria-label": "주 메뉴" },
      h(
        "ul",
        null,
        // 판을 진행 중일 때만 덱 단추를 보입니다. 주소를 옮기지 않는 동작이라 링크가 아니라 <button>입니다.
        deckCount !== null
          ? h(
              "li",
              null,
              h(
                "button",
                { type: "button", class: "site-header__link", "data-action": "open-deck" },
                `덱 ${deckCount}장`,
              ),
            )
          : null,
        link("#/codex", "codex", "도감"),
        link("#/guide", "guide", "도움말"),
      ),
    ),
  ];
}
