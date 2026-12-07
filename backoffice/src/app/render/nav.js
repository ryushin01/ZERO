/**
 * 오른쪽 띠의 메뉴 단추와 메뉴(<dialog>). 레퍼런스처럼 액자 안을 왼쪽에서 밀려 들어오는 판으로 엽니다.
 * 네이티브 모달 대화상자라 바깥으로 초점이 나가지 않고 Escape로 닫히며, 닫히면 메뉴 단추로 초점이 돌아갑니다.
 */
// 메뉴는 index.html에 미리 있는 요소라(다시 그리지 않음) 여기서는 여닫기와 "지금 화면" 표시만 맡습니다.
export function setupNav() {
  const button = /** @type {HTMLButtonElement} */ (document.getElementById("menu-button"));
  const dialog = /** @type {HTMLDialogElement} */ (document.getElementById("site-nav"));
  const links = /** @type {HTMLAnchorElement[]} */ ([...dialog.querySelectorAll(".nav__link")]);

  // 메뉴 닫기. 닫은 뒤 메뉴를 열었던 단추로 초점을 돌려놓습니다(모달의 접근성 규칙).
  const close = () => {
    if (dialog.open) dialog.close();
  };
  button.addEventListener("click", () => {
    dialog.showModal();
    button.setAttribute("aria-expanded", "true");
  });
  dialog.addEventListener("close", () => {
    button.setAttribute("aria-expanded", "false");
    button.focus();
  });
  dialog.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    // 링크를 누르거나, 닫기 단추·바깥(대화상자 자체)을 누르면 닫습니다.
    if (target?.closest("a, [data-close-nav]") || target === dialog) close();
  });

  return {
    /** 입장한 뒤에만 메뉴를 보입니다 @param {boolean} on */
    show(on) {
      button.hidden = !on;
      if (!on) close();
    },
    /** 지금 화면의 메뉴 항목에 aria-current @param {string} name */
    mark(name) {
      const base = name === "card" ? "cards" : name === "armament" ? "armaments" : name;
      for (const link of links) {
        const on = link.getAttribute("href") === `#/${base}`;
        if (on) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      }
    },
  };
}
