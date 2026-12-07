// 공용 대화상자(모달). 카드 상세·덱 보기가 이 함수로 엽니다.
// 네이티브 <dialog>의 showModal()을 쓰면 초점 가두기, Escape로 닫기, 뒤 화면 비활성화를 브라우저가 해 줍니다.
import { h } from "../lib/dom.js";

import "./dialog.css";

/**
 * 네이티브 <dialog>로 모달을 엽니다. 닫으면 연 요소로 초점을 돌려주고 DOM에서 지웁니다.
 * @param {{ title: string, content: Node | Node[], wide?: boolean }} options
 * @returns {HTMLDialogElement}
 */
export function openDialog({ title, content, wide = false }) {
  // 지금 초점이 있는 요소(대화상자를 연 버튼). 닫을 때 초점을 돌려주려고 기억합니다.
  const opener = /** @type {HTMLElement | null} */ (document.activeElement);
  // 제목 요소의 id. 대화상자가 여럿 떠도 겹치지 않게 무작위 글자를 붙입니다.
  // (toString(36)은 숫자를 0-9a-z로 적는 36진법 문자열로 바꿉니다)
  const titleId = `dialog-title-${Math.random().toString(36).slice(2, 8)}`;
  const dialog = /** @type {HTMLDialogElement} */ (
    h(
      "dialog",
      // aria-labelledby: 화면 낭독기가 대화상자를 열 때 이 id의 글(제목)을 이름으로 읽습니다.
      { class: ["dialog", wide && "dialog--wide"], "aria-labelledby": titleId, "data-surface": "light" },
      h(
        "div",
        { class: "dialog__head" },
        h("h2", { id: titleId, class: "dialog__title" }, title),
        // type="button": 폼 안에 있어도 제출하지 않는 보통 단추
        h("button", { type: "button", class: "button dialog__close", "data-dialog-close": "" }, "닫기"),
      ),
      h("div", { class: "dialog__body" }, content),
    )
  );
  // 대화상자 안의 클릭을 한곳에서 받습니다(이벤트 위임).
  dialog.addEventListener("click", (event) => {
    const target = /** @type {HTMLElement} */ (event.target);

    // 바깥 배경을 누르거나 닫기 버튼을 누르면 닫습니다.
    // (배경(::backdrop)을 누르면 event.target이 dialog 자신이 됩니다. 안쪽 내용을 누르면 그 요소가 됩니다)
    if (target === dialog || target.closest("[data-dialog-close]")) dialog.close();
  });
  // 닫히면(Escape 포함) 문서에서 지우고, 열었던 요소가 아직 화면에 있으면 초점을 돌려줍니다.
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (opener?.isConnected) opener.focus();
  });
  // 문서에 붙인 뒤 모달로 엽니다. showModal은 다른 모든 것 위(top layer)에 띄웁니다.
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

/** 열려 있는 대화상자를 모두 닫습니다 (화면을 옮길 때) */
export function closeDialogs() {
  for (const dialog of document.querySelectorAll("dialog.dialog")) {
    /** @type {HTMLDialogElement} */ (dialog).close();
  }
}
