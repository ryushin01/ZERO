/**
 * 3D 모델의 움직임 고르기(Babylon 없이 판단만). 그리기는 ui/board-scene.js·ui/scene.js가 맡습니다.
 *
 * glTF 모델에 든 애니메이션은 이름으로 고릅니다. 모델마다 이름이 달라(Idle, idle_01, Armature|Walk…) 낱말로 찾고,
 * 맞는 것이 없으면 그 동작은 하지 않습니다(모델이 정지한 채 서 있음).
 *
 * @typedef {"idle" | "move" | "hit" | "death"} MotionKind
 * @typedef {{ c: number, r: number, hp: number }} BarState 판의 유닛 하나: 칸과 남은 체력(0~1)
 */

/** 동작마다 찾는 이름 낱말 */
const CLIP_WORDS = /** @type {Record<MotionKind, RegExp>} */ ({
  idle: /idle|stand|breath|wait|rest/i,
  move: /walk|run|move|jog/i,
  hit: /hit|hurt|damage|impact|flinch/i,
  death: /death|die|dead|defeat/i,
});

/**
 * 애니메이션 이름 목록에서 그 동작에 맞는 이름(없으면 null)
 * @param {string[]} names @param {MotionKind} kind
 */
export const pickClip = (names, kind) => names.find((name) => CLIP_WORDS[kind].test(name)) ?? null;

/**
 * 같은 유닛의 앞뒤 상태로 할 동작: 체력이 줄었으면 피격, 칸이 바뀌었으면 이동, 아니면 null(지금 동작 그대로)
 * @param {BarState | undefined} before @param {BarState} after
 * @returns {MotionKind | null}
 */
export function barMotion(before, after) {
  if (!before) return null;
  if (after.hp < before.hp) return "hit";
  if (after.c !== before.c || after.r !== before.r) return "move";
  return null;
}

/**
 * @typedef {{ name: string, start: (loop?: boolean) => unknown, stop: () => void,
 *   onAnimationGroupEndObservable: { addOnce: (fn: () => void) => unknown } }} Clip Babylon AnimationGroup 가운데 쓰는 부분
 */

/**
 * 모델의 동작 하나를 재생합니다. 대기·이동은 반복, 피격·쓰러짐은 한 번입니다.
 * 한 번만 하는 동작이 끝나면 then을 부르고, then이 없으면 대기 동작으로 돌아갑니다.
 * 맞는 애니메이션이 없으면 아무것도 재생하지 않고 then만 바로 부릅니다(쓰러진 유닛을 바로 치우도록).
 * @param {Clip[]} clips @param {MotionKind} kind @param {() => void} [then]
 * @returns {boolean} 재생했는지
 */
export function startMotion(clips, kind, then) {
  const name = pickClip(
    clips.map((clip) => clip.name),
    kind,
  );
  const clip = clips.find((c) => c.name === name);
  if (!clip) {
    then?.();
    return false;
  }
  for (const other of clips) if (other !== clip) other.stop();
  const loop = kind === "idle" || kind === "move";
  clip.start(loop);
  if (!loop) clip.onAnimationGroupEndObservable.addOnce(() => (then ? then() : startMotion(clips, "idle")));
  return true;
}
