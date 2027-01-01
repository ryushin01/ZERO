import { artworkAttrs, hasArtwork } from "#shared/ui/artwork/index.js";

/**
 * 무구 그림의 img 속성. 무구를 든 주인이나 무구가 나오는 장면을 그린 옛 그림입니다.
 * 그림이 아직 없는 무구(Ark에 자료 그림이 없는 유물)는 그림이 있는 첫 번째 주인의 카드 그림을, 그것도 없으면 서가 그림을 씁니다.
 * `a ?? b ?? c`는 앞에서부터 처음으로 "있는" 값을 고릅니다.
 * @param {import("../model/armaments.js").ArmamentDef} arm
 * @param {{ sizes?: string, eager?: boolean }} [options]
 */
export const armamentArt = (arm, options) => {
  const owner = arm.owners.find((id) => hasArtwork(`figure:${id}`));
  return (
    artworkAttrs(`arm:${arm.id}`, options) ??
    (owner ? artworkAttrs(`figure:${owner}`, options) : null) ??
    artworkAttrs("card:shelf", options)
  );
};
