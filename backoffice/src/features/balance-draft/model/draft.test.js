// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { KNOWN_IDS } from "#bo/entities/catalog/index.js";
import { emptyBalance } from "#shared/lib/balance/index.js";

import { STORAGE_KEYS } from "#shared/config/index.js";

import {
  clearDraft,
  editCount,
  exportText,
  loadDraft,
  readImport,
  saveDraft,
  setBosses,
  setDailySeed,
  setPatch,
} from "./draft.js";

describe("백오피스 패치 고치기", () => {
  it("항목을 바꾸고, 빈 패치는 지워 원래 값으로 돌립니다", () => {
    let draft = setPatch(emptyBalance(), "cards", "zeus", { cost: 1 });
    draft = setBosses(draft, 1, ["hydra"]);
    draft = setDailySeed(draft, "2026-11-27", 7);
    expect(editCount(draft)).toBe(3);
    draft = setPatch(draft, "cards", "zeus", {});
    draft = setBosses(draft, 1, null);
    draft = setDailySeed(draft, "2026-11-27", null);
    expect(editCount(draft)).toBe(0);
  });
});

describe("내보내기·가져오기", () => {
  it("내보낸 JSON은 저장소 파일 모양이라 그대로 다시 가져올 수 있습니다", () => {
    const draft = setPatch(emptyBalance(), "armaments", "mjolnir", { cost: 0 });
    const text = exportText(draft);
    expect(JSON.parse(text)).toMatchObject({ kind: "zero-balance", version: 1, armaments: { mjolnir: { cost: 0 } } });
    const result = readImport(text, KNOWN_IDS);
    expect(result).toMatchObject({ ok: true, value: { armaments: { mjolnir: { cost: 0 } } } });
  });

  it("JSON이 아니거나, 게임에 없는 아이디·다른 장의 보스가 있으면 하나도 가져오지 않습니다", () => {
    expect(readImport("{", KNOWN_IDS)).toEqual({ ok: false, errors: ["JSON으로 읽을 수 없는 파일입니다."] });
    const result = readImport(
      JSON.stringify({
        kind: "zero-balance",
        version: 1,
        cards: { "no-such-god": { cost: 1 } },
        bosses: { 1: ["zero"] },
      }),
      KNOWN_IDS,
    );
    expect(result.ok).toBe(false);
    expect("errors" in result && result.errors).toEqual([
      "cards.no-such-god: 게임에 없는 아이디입니다.",
      "bosses.1: zero는 1장의 보스가 아닙니다.",
    ]);
  });
});

describe("이 브라우저에 저장", () => {
  it("저장하면 고친 시각과 함께 게임이 읽는 자리(zero:balance)에 남고, 초기화하면 지워집니다", () => {
    localStorage.clear();
    const saved = saveDraft(setPatch(emptyBalance(), "cards", "zeus", { cost: 1 }));
    expect(Date.parse(saved.updatedAt)).not.toBeNaN();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.balance) ?? "null")).toMatchObject({
      cards: { zeus: { cost: 1 } },
    });
    expect(editCount(loadDraft())).toBe(1);

    const cleared = clearDraft();
    expect(localStorage.getItem(STORAGE_KEYS.balance)).toBeNull();
    expect(editCount(cleared)).toBe(0);
    expect(editCount(loadDraft())).toBe(0);
  });
});
