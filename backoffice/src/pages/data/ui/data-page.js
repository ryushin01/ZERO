import { KNOWN_IDS } from "#bo/entities/catalog/index.js";
import { clearDraft, editCount, exportText, readImport } from "#bo/features/balance-draft/index.js";
import { today } from "#bo/features/daily-schedule/index.js";
import { button, errorList, pageTitle, statusNote } from "#bo/shared/ui/index.js";
import { h } from "#shared/lib/index.js";

/** @typedef {import("#bo/shared/lib/page.js").PageContext} PageContext */

// 패치 묶음의 한글 이름
const SECTION_LABEL = {
  cards: "카드",
  armaments: "무구",
  enemies: "괴물",
  battlefields: "전장",
  bosses: "보스 후보(장)",
  daily: "오늘의 신화 시드(날짜)",
};

/**
 * 확인 대화상자. 본문은 다시 그릴 때 morph가 open 속성을 지우므로, 대화상자는 본문 밖(body)에 잠깐 붙였다가 닫히면 뗍니다.
 * 네이티브 모달이라 초점이 안에 머물고 Escape로 닫히며, 닫히면 연 단추로 초점이 돌아갑니다.
 * @param {{ title: string, text: string, confirm: string, trigger: HTMLElement, onConfirm: () => void }} options
 */
// 확인 대화상자. 네이티브 <dialog>의 showModal()이 초점 가두기와 Escape 닫기를 해 주고, 닫히면 연 단추로 초점을 돌려줍니다.
function confirmDialog({ title, text, confirm, trigger, onConfirm }) {
  const dialog = h(
    "dialog",
    { class: "confirm", "aria-labelledby": "confirm-title", "aria-describedby": "confirm-text" },
    h("h2", { id: "confirm-title" }, title),
    h("p", { id: "confirm-text" }, text),
    h(
      "form",
      { method: "dialog", class: "actions" },
      h("button", { type: "submit", class: "btn btn--solid", value: "yes" }, confirm),
      h("button", { type: "submit", class: "btn btn--line", value: "no", autofocus: true }, "취소"),
    ),
  );
  dialog.addEventListener("close", () => {
    const yes = /** @type {HTMLDialogElement} */ (dialog).returnValue === "yes";
    dialog.remove();
    if (yes) onConfirm();
    else trigger.focus();
  });
  document.body.append(dialog);
  /** @type {HTMLDialogElement} */ (dialog).showModal();
}

/** @param {PageContext} ctx */
// 지금까지 고친 항목을 묶음별로 모아 표로 보여 줄 줄들
function editedRows(ctx) {
  const draft = ctx.draft;
  return /** @type {(keyof typeof SECTION_LABEL)[]} */ (Object.keys(SECTION_LABEL)).flatMap((section) =>
    Object.entries(draft[section]).map(([id, value]) =>
      h(
        "tr",
        { "data-key": `${section}:${id}` },
        h("td", null, SECTION_LABEL[section]),
        h("th", { scope: "row" }, h("code", null, id)),
        h("td", null, h("code", null, JSON.stringify(value))),
      ),
    ),
  );
}

/** @type {import("#bo/shared/lib/page.js").Page} */
// 데이터 화면: 고친 값 보기, JSON 내보내기(파일로 내려받기)·가져오기(검사 뒤 반영), 데모 데이터 초기화
export const dataPage = {
  title: () => "데이터",
  view(ctx) {
    const rows = editedRows(ctx);
    return [
      pageTitle({
        ko: "내보내기·가져오기·초기화",
        en: "Data",
        lead: "고친 값은 저장소 파일 src/shared/config/balance.json과 같은 모양의 JSON으로 내보내고 가져옵니다. 내보낸 파일을 그 자리에 넣어 PR로 병합하면 모두의 게임에 반영됩니다.",
      }),
      h(
        "section",
        { class: "panel", "aria-labelledby": "export-title" },
        h("h2", { class: "panel__title", id: "export-title" }, "내보내기"),
        h("p", null, `이 브라우저에서 고친 항목 ${editCount(ctx.draft)}건을 저장소 파일의 값과 합쳐 내보냅니다.`),
        h("div", { class: "actions" }, button("JSON 내보내기", { action: "export" })),
      ),
      h(
        "section",
        { class: "panel", "aria-labelledby": "import-title" },
        h("h2", { class: "panel__title", id: "import-title" }, "가져오기"),
        h(
          "div",
          { class: "field" },
          h("label", { class: "field__label", for: "import-file" }, "밸런스 JSON 파일"),
          h("input", {
            class: "field__input",
            id: "import-file",
            type: "file",
            accept: "application/json,.json",
            "data-input": "import",
            "aria-describedby": "import-hint",
            "aria-invalid": ctx.ui.importErrors?.length ? "true" : null,
          }),
          h(
            "p",
            { class: "field__hint", id: "import-hint" },
            "kind가 zero-balance인 파일만 가져옵니다. 모양이 틀리거나 게임에 없는 아이디가 있으면 하나도 바꾸지 않습니다. 가져오면 이 브라우저의 고친 값을 파일 내용으로 바꿉니다.",
          ),
        ),
        errorList("가져오지 못했습니다. 아래를 고친 뒤 다시 골라 주세요.", ctx.ui.importErrors ?? [], "import-errors"),
      ),
      h(
        "section",
        { class: "panel", "aria-labelledby": "reset-title" },
        h("h2", { class: "panel__title", id: "reset-title" }, "데모 데이터 초기화"),
        h(
          "p",
          null,
          "이 브라우저에 저장한 고친 값(zero:balance)을 모두 지워 원래 수치로 돌아갑니다. 게임의 판·기록·듀얼 저장은 건드리지 않습니다.",
        ),
        h(
          "div",
          { class: "actions" },
          button("데모 데이터 초기화", { action: "reset" }),
          button("둘러보기 끝내기", { action: "leave", kind: "line" }),
        ),
      ),
      statusNote(ctx.ui.notice),
      h(
        "section",
        { class: "section", "aria-labelledby": "edited-title" },
        h("h2", { class: "section__title", id: "edited-title" }, h("small", null, "이 브라우저"), "Edits"),
        rows.length
          ? h(
              "div",
              { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "고친 항목 표" },
              h(
                "table",
                { class: "table" },
                h("caption", { class: "sr-only" }, "고친 항목"),
                h(
                  "thead",
                  null,
                  h(
                    "tr",
                    null,
                    h("th", { scope: "col" }, "묶음"),
                    h("th", { scope: "col" }, "아이디"),
                    h("th", { scope: "col" }, "고친 값"),
                  ),
                ),
                h("tbody", null, rows),
              ),
            )
          : h("p", null, "고친 항목이 없습니다."),
      ),
    ];
  },
  inputs: {
    import(ctx, el) {
      const file = el instanceof HTMLInputElement ? el.files?.[0] : undefined;
      if (!file) return;
      file.text().then((text) => {
        const result = readImport(text, KNOWN_IDS);
        el.value = "";
        if ("errors" in result) {
          ctx.focusAfterRender("#import-errors");
          ctx.setUi({ importErrors: result.errors, notice: "" });
          return;
        }
        ctx.ui.importErrors = [];
        ctx.ui.notice = `${file.name}을(를) 가져왔습니다. 고친 항목 ${editCount(result.value)}건.`;
        ctx.commit(result.value, "");
      });
    },
  },
  actions: {
    export(ctx) {
      const blob = new Blob([exportText(ctx.draft)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = h("a", { href: url, download: `zero-balance-${today()}.json` });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      ctx.setUi({ notice: "JSON 파일을 내려받았습니다." });
    },
    reset(ctx, el) {
      confirmDialog({
        title: "데모 데이터를 초기화할까요?",
        text: "이 브라우저에서 고친 카드·무구·전장·괴물·보스·시드 값이 모두 지워집니다. 되돌릴 수 없습니다.",
        confirm: "초기화",
        trigger: el,
        onConfirm() {
          ctx.ui.notice = "데모 데이터를 초기화했습니다. 원래 수치로 돌아갔습니다.";
          ctx.ui.importErrors = [];
          ctx.focusAfterRender('[data-action="reset"]');
          ctx.commit(clearDraft(), "");
        },
      });
    },
    leave(ctx) {
      ctx.leave();
      ctx.navigate("#/");
    },
  },
};
