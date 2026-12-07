// 무구 카드의 스토리. 스토리는 컴포넌트를 "이런 값으로 그리면 이렇게 보인다"고 적어 둔 견본입니다(pnpm storybook으로 봄).
// export default: 이 파일 스토리들의 공통 설정 / 이름 붙은 export 하나하나가 스토리 하나입니다.
import { ARMAMENTS, getArmament, HIDDEN_ARMAMENTS } from "../model/armaments.js";

import { armamentCard } from "./armament-card.js";

export default {
  // title: Storybook 왼쪽 목록에 보이는 경로 / surface: 밝은 표면에서 보기 / args: 기본 값
  title: "entities/armament/ArmamentCard",
  parameters: { surface: "light" },
  args: { id: "mjolnir", full: true },
  // argTypes: Storybook 화면에서 값을 바꿔 볼 조작부. id를 모든 무구(히든 포함) 가운데 고르게 합니다.
  argTypes: { id: { control: "select", options: [...ARMAMENTS, ...HIDDEN_ARMAMENTS].map((a) => a.id) } },
  // render: 값(args)을 받아 화면에 놓을 요소를 돌려줍니다. 폭을 정한 상자에 담아 실제 쓰이는 크기로 보입니다.
  render: ({ id, full }) => {
    const wrap = document.createElement("div");
    wrap.style.width = full ? "300px" : "360px";
    wrap.append(armamentCard(getArmament(id), { full }));
    return wrap;
  },
};

// 도감: 이야기까지
export const Full = {};

// 보상·카드 상세: 효과까지(기본 값에서 바꿀 것만 args에 적음)
export const Compact = { args: { id: "gungnir", full: false } };

// 히든 무구: 영혼의 검
export const Hidden = { args: { id: "soul-sword" } };
