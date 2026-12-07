/**
 * "받은 뒤 채우는 자리". 첫 화면 묶음에 넣지 않고 따로 받는 자료(신 소개, 소장 자료, 계보, 무구 이야기)를
 * 보여 줄 때 씁니다. 빈 자리(slot)를 먼저 화면에 놓고, 자료를 다 받으면 그 자리를 실제 내용으로 바꿉니다.
 *
 *   return fillWhenLoaded(h("div", { class: "story" }), loadLore, () => storyOf(arm));
 *
 * - 보여 줄 것이 없으면(render가 null) 빈 자리를 치웁니다.
 * - 받지 못해도(오프라인) 빈 자리만 치우고 나머지 화면은 그대로 둡니다.
 * - 화면 전체를 다시 그리지 않고 그 자리만 바꾸므로, 대화상자 안의 초점과 스크롤이 유지됩니다.
 * @template {Element} T
 * @param {T} slot 먼저 놓아 둘 빈 자리
 * @param {() => Promise<unknown>} load 자료를 받는 함수(여러 번 불러도 한 번만 받는 것)
 * @param {() => Node | null} render 받은 뒤 보여 줄 내용. 없으면 null
 * @returns {T} 받은 slot 그대로(부른 쪽이 바로 화면에 넣을 수 있게)
 */
export function fillWhenLoaded(slot, load, render) {
  load()
    .then(() => {
      const node = render();
      if (node) slot.replaceWith(node);
      else slot.remove();
    })
    .catch(() => slot.remove());
  return slot;
}
