// 카드 상세의 스토리
import { cardDetail } from "./card-detail.js";

export default {
  // 목록 경로, 여백 있는 배치(padded), 밝은 표면
  title: "widgets/CardDetail",
  parameters: { layout: "padded", surface: "light" },
  args: { id: "odin" },
  argTypes: { id: { control: "select", options: ["odin", "heracles", "zeus", "were-jaguar", "quill"] } },
  render: ({ id }) => cardDetail(id),
};

// 그림이 있는 신 / 천적이 있는 영웅 / Ark 소장 자료가 없는 인물
export const WithArt = {};
export const Nemesis = { args: { id: "heracles" } };
export const WithoutArt = { args: { id: "were-jaguar" } };
