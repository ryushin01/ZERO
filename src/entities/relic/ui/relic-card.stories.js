// 유물 카드의 스토리
import { getRelic, RELICS } from "../model/relics.js";

import { relicCard } from "./relic-card.js";

export default {
  // 목록 경로, 표면, 기본 값
  title: "entities/relic/RelicCard",
  parameters: { surface: "light" },
  args: { id: "ariadne", owned: false },
  argTypes: {
    id: { control: "select", options: RELICS.map((r) => r.id) },
  },
  render: ({ id, owned }) => {
    const wrap = document.createElement("div");
    wrap.style.width = "280px";
    wrap.append(relicCard(getRelic(id), { owned }));
    return wrap;
  },
};

// 기본 모습과, 이미 가진 유물(테두리가 진함)
export const Default = {};
export const Owned = { args: { id: "golden-apple", owned: true } };
