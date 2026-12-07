import { ARMAMENT_TOTAL, CARD_TOTAL } from "#bo/entities/catalog/index.js";
import { button, scrollCue } from "#bo/shared/ui/index.js";
import { h } from "#shared/lib/index.js";

/**
 * 입장 화면: 레퍼런스의 첫 화면처럼 큰 두 줄 이름 하나만 두고, 아래에 데모 안내와 입장 단추를 둡니다.
 * @type {import("#bo/shared/lib/page.js").Page}
 */
// 입장 화면: 「관리자로 둘러보기」를 누르면 ctx.enter()가 세션 표시를 남기고 대시보드를 엽니다.
export const entryPage = {
  open: true,
  title: () => "입장",
  view: (ctx) => [
    h(
      "section",
      { class: "hero" },
      h(
        "h1",
        { class: "hero__name", tabindex: "-1" },
        h("small", null, "ZERO 운영 백오피스"),
        h("span", { class: "reveal", lang: "en" }, h("span", null, "ZERØ")),
        h("br"),
        h("span", { class: "reveal reveal--deep", lang: "en" }, h("span", null, "OFFICE")),
      ),
      h(
        "p",
        { class: "lead" },
        `신화 덱빌딩 ZERO의 카드 ${CARD_TOTAL}장·무구 ${ARMAMENT_TOTAL}점의 수치와 출시, 밸런스 지표, 오늘의 신화 일정, 전장·괴물·보스 설정, 2인 듀얼 현황을 한곳에서 봅니다.`,
      ),
      h(
        "div",
        { class: "hero__actions" },
        button("관리자로 둘러보기", { action: "enter" }),
        ctx.route.name === "entry" ? h("a", { class: "text-link", href: "/" }, "게임으로 가기") : null,
      ),
      h(
        "div",
        { class: "notice", id: "demo-notice" },
        h(
          "p",
          null,
          h("strong", null, "공개 데모입니다. "),
          "로그인 없이 데모 관리자로 들어가며, 서버와 데이터베이스가 없습니다.",
        ),
        h(
          "p",
          null,
          "고친 값은 이 브라우저의 저장소(zero:balance)에만 남고, 같은 브라우저로 게임(/)을 새로 열면 그 값으로 플레이합니다. 다른 사람과 다른 기기에는 반영되지 않습니다.",
        ),
        h(
          "p",
          null,
          h("strong", null, "데이터 초기화: "),
          "「데이터」 화면의 「데모 데이터 초기화」를 누르거나 브라우저의 사이트 데이터를 지우면 원래 수치로 돌아갑니다.",
        ),
      ),
      scrollCue(),
    ),
  ],
  actions: {
    enter(ctx) {
      ctx.enter();
      ctx.announce("데모 관리자로 들어왔습니다.");
      const hash = window.location.hash;
      ctx.navigate(hash === "" || hash === "#" || hash === "#/" ? "#/dashboard" : hash);
    },
  },
};
