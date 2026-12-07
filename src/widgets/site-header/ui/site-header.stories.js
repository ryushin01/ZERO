// 머리말의 스토리
import { siteHeader } from "./site-header.js";

export default {
  // 화면 폭 전체로 보기(fullscreen)
  title: "widgets/SiteHeader",
  parameters: { layout: "fullscreen" },
  args: { route: "run", context: "1장 · 지상의 경계 — 체력 72/72", deckCount: 11 },
  // 실제 화면에서는 머리말이 위에 고정되지만, 스토리에서는 제자리에 두어(static) 보이게 합니다.
  render: (args) => {
    const header = document.createElement("header");
    header.className = "site-header";
    header.style.position = "static";
    header.append(...siteHeader(args));
    return header;
  },
};

// 판 진행 중(덱 버튼 있음)과 도감(밝은 표면, 덱 버튼 없음)
export const InRun = {};
export const Codex = { args: { route: "codex", context: "도감", deckCount: null }, parameters: { surface: "light" } };
