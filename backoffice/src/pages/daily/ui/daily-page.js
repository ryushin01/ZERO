import { setDailySeed } from "#bo/features/balance-draft/index.js";
import { dayPlan, today } from "#bo/features/daily-schedule/index.js";
import { addDays, dayLabel } from "#bo/shared/lib/index.js";
import { button, field, pageTitle, statusNote } from "#bo/shared/ui/index.js";
import { h, randomSeed } from "#shared/lib/index.js";

// 미리 보여 줄 날 수와, 시드로 쓸 수 있는 가장 큰 값(31비트)
const DAYS = 14;
const MAX_SEED = 2 ** 31 - 1;

/**
 * 오늘의 신화 일정: 오늘부터 2주 동안 날마다 길잡이 후보·전장·보스를 미리 보고, 날짜의 시드를 고정할 수 있습니다.
 * @type {import("#bo/shared/lib/page.js").Page}
 */
// 일정 화면: 앞으로 2주의 길잡이 후보·전장·보스를 미리 보고, 날짜마다 시드를 고정할 수 있습니다.
export const dailyPage = {
  title: () => "오늘의 신화 일정",
  view(ctx) {
    const start = today();
    /** @type {Record<string, string>} */
    const seeds = ctx.ui.seeds ?? {};
    /** @type {Record<string, string>} */
    const errors = ctx.ui.errors ?? {};
    return [
      pageTitle({
        ko: "오늘의 신화 일정",
        en: "Daily",
        lead: "오늘의 신화는 날짜(한국 시간)로 시드를 정해 모두가 같은 길잡이 후보·지도·보스로 겨룹니다. 시드를 고정하면 그날의 판을 운영이 정합니다.",
      }),
      statusNote(ctx.ui.notice),
      h(
        "ol",
        { class: "cards-grid", style: { padding: "0", "list-style": "none" } },
        Array.from({ length: DAYS }, (_, i) => {
          const key = addDays(start, i);
          const plan = dayPlan(ctx.balance, key);
          const id = `seed-${key}`;
          return h(
            "li",
            { class: "mini", "data-key": key },
            h(
              "h2",
              { class: "mini__title" },
              dayLabel(key),
              i === 0 ? h("span", { class: "pill pill--dark", style: { "margin-left": "8px" } }, "오늘") : null,
            ),
            h("p", { class: "row-sub" }, plan.pinned ? `고정한 시드 ${plan.seed}` : `날짜 시드 ${plan.seed}`),
            h(
              "ul",
              { class: "mini__list" },
              h("li", null, `길잡이 후보: ${plan.guides.join(", ")}`),
              h("li", null, `전장: ${plan.fields.join(" → ")}`),
              h("li", null, `보스: ${plan.bosses.join(" → ")}`),
            ),
            h(
              "form",
              { "data-form": "pin", "data-day": key, novalidate: true, style: { "margin-top": "16px" } },
              field({
                id,
                label: `${dayLabel(key)} 시드`,
                value: seeds[key] ?? String(plan.seed),
                input: "seed",
                error: errors[key],
                attrs: { inputmode: "numeric", autocomplete: "off", "data-day": key },
              }),
              h(
                "div",
                { class: "actions", style: { "margin-top": "12px" } },
                button("고정", { type: "submit", attrs: { "aria-label": `${dayLabel(key)} 시드 고정` } }),
                button("새 시드", {
                  action: "roll",
                  kind: "line",
                  attrs: { "data-day": key, "aria-label": `${dayLabel(key)} 새 시드 넣기` },
                }),
                plan.pinned
                  ? button("날짜 시드로", {
                      action: "unpin",
                      kind: "line",
                      attrs: { "data-day": key, "aria-label": `${dayLabel(key)} 날짜 시드로 되돌리기` },
                    })
                  : null,
              ),
            ),
          );
        }),
      ),
    ];
  },
  inputs: {
    seed(ctx, el) {
      const day = /** @type {string} */ (el.dataset.day);
      ctx.setUi({ seeds: { ...ctx.ui.seeds, [day]: el.value } });
    },
  },
  actions: {
    roll(ctx, el) {
      const day = /** @type {string} */ (el.dataset.day);
      ctx.setUi({ seeds: { ...ctx.ui.seeds, [day]: String(randomSeed() % MAX_SEED) } });
      ctx.announce(`${dayLabel(day)} 시드 칸에 새 시드를 넣었습니다. 고정을 눌러 저장합니다.`);
    },
    unpin(ctx, el) {
      const day = /** @type {string} */ (el.dataset.day);
      const seeds = { ...ctx.ui.seeds };
      delete seeds[day];
      ctx.ui.seeds = seeds;
      ctx.ui.notice = `${dayLabel(day)}을 날짜로 정한 시드로 되돌렸습니다.`;
      ctx.focusAfterRender(`#seed-${day}`);
      ctx.commit(setDailySeed(ctx.draft, day, null), "");
    },
  },
  forms: {
    pin(ctx, form) {
      const day = /** @type {string} */ (form.dataset.day);
      const text = (ctx.ui.seeds?.[day] ?? String(dayPlan(ctx.balance, day).seed)).trim();
      const seed = /^\d+$/.test(text) ? Number(text) : NaN;
      if (!Number.isInteger(seed) || seed > MAX_SEED) {
        ctx.focusAfterRender(`#seed-${day}`);
        ctx.setUi({
          errors: { ...ctx.ui.errors, [day]: `시드는 0에서 ${MAX_SEED} 사이의 정수로 적어 주세요.` },
          notice: "",
        });
        return;
      }
      const errors = { ...ctx.ui.errors };
      delete errors[day];
      ctx.ui.errors = errors;
      ctx.ui.notice = `${dayLabel(day)} 시드를 ${seed}로 고정했습니다.`;
      ctx.commit(setDailySeed(ctx.draft, day, seed), "");
    },
  },
};
