import { cardFace, getCard } from "#entities/card/index.js";
import { cancelPick, pickableCards, resolvePick, sortDeck } from "#features/run/index.js";
import { h, withJosa } from "#shared/lib/index.js";

/** @typedef {import("#app/render/app.js").PageContext} Ctx */

// 카드 고르기 화면(덜어 내기·강화). 카드를 하나 고르고 확인 단추를 누르는 두 단계입니다.
/** @param {Ctx} ctx */
export function pickView(ctx) {
  const run = /** @type {NonNullable<Ctx["run"]>} */ (ctx.run);
  const pick = /** @type {NonNullable<typeof run.pick>} */ (run.pick);
  const cards = sortDeck(pickableCards(run));
  // 고른 카드가 아직 목록에 있을 때만 고른 것으로 봅니다(다른 화면에서 남은 값이 섞이지 않게).
  const selected = cards.some((c) => c.uid === ctx.ui.selected) ? ctx.ui.selected : null;
  const chosen = selected ? cards.find((c) => c.uid === selected) : null;
  const verb = pick.purpose === "remove" ? "지우기" : "강화하기";

  return h(
    "section",
    { class: "pick" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, pick.purpose === "remove" ? "Let go" : "Temper"),
      h("h1", null, pick.title),
      h(
        "p",
        null,
        pick.purpose === "remove" ? "덱에서 영영 지울 카드를 고르세요." : "강화할 카드를 고르세요. 수치가 오릅니다.",
        pick.cost?.hp ? ` 체력 ${withJosa(pick.cost.hp, "을/를")} 잃습니다.` : "",
      ),
    ),
    h(
      "div",
      { class: "pick__bar" },
      h(
        "p",
        // role="status": 글이 바뀌면 화면 낭독기가 읽어 줍니다("제우스를 골랐습니다").
        { role: "status", class: "pick__status" },
        chosen ? `${withJosa(getCard(chosen.id, chosen.up).name, "을/를")} 골랐습니다.` : "아직 고르지 않았습니다.",
      ),
      // 강화할 카드를 고르면 강화한 뒤의 모습을 미리 보여 줍니다.
      chosen && pick.purpose === "upgrade"
        ? h(
            "div",
            { class: "pick__preview" },
            h("p", { class: "label muted" }, "강화하면"),
            cardFace(getCard(chosen.id, true), { size: "s" }),
          )
        : null,
      h(
        "div",
        { class: "actions" },
        h(
          "button",
          {
            type: "button",
            class: "button button--solid",
            "data-action": "confirm-pick",
            // disabled 대신 aria-disabled를 씁니다. 초점은 받을 수 있게 두고, 누르면 왜 안 되는지 알려 주기 위해서입니다.
            "aria-disabled": chosen ? null : "true",
          },
          chosen ? `${getCard(chosen.id).name} ${verb}` : verb,
        ),
        h("button", { type: "button", class: "button button--quiet", "data-action": "cancel-pick" }, "그만두기"),
      ),
    ),
    h(
      "ul",
      { class: "pick__cards" },
      cards.map((instance) =>
        h(
          "li",
          // data-key: 다시 그릴 때 같은 카드끼리 짝을 지어 고쳐 쓰게 하는 표시(morph)
          { "data-key": instance.uid },
          cardFace(getCard(instance.id, instance.up), {
            tag: "button",
            attrs: {
              "data-action": "select-card",
              "data-uid": instance.uid,
              // 고른 카드인지를 낭독기에 알립니다(토글 단추).
              "aria-pressed": selected === instance.uid ? "true" : "false",
            },
          }),
        ),
      ),
    ),
  );
}

// 이 화면의 동작들. 열쇠가 data-action의 값입니다.
/** @type {Record<string, (ctx: Ctx, el: HTMLElement) => void>} */
export const pickActions = {
  "select-card"(ctx, el) {
    const uid = el.dataset.uid;
    // 같은 카드를 다시 누르면 고르기를 풉니다.
    ctx.setUi({ selected: ctx.ui.selected === uid ? null : uid });
  },
  "confirm-pick"(ctx) {
    const run = /** @type {NonNullable<Ctx["run"]>} */ (ctx.run);
    if (!ctx.ui.selected || !run.deck.some((c) => c.uid === ctx.ui.selected)) {
      ctx.announce("먼저 카드를 고르세요.");
      return;
    }
    const next = resolvePick(run, [ctx.ui.selected]);
    // 임시 상태 비우기와 판 바꾸기를 묶어 화면을 한 번만 다시 그립니다.
    ctx.batch(() => {
      ctx.setUi({ selected: null });
      ctx.setRun(next);
    });
    ctx.announce(next.notice ?? "");
  },
  "cancel-pick"(ctx) {
    ctx.batch(() => {
      ctx.setUi({ selected: null });
      ctx.setRun(cancelPick(/** @type {NonNullable<Ctx["run"]>} */ (ctx.run)));
    });
  },
};
