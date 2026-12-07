// @vitest-environment jsdom
// 백오피스의 밸런스 초안(draft.js) 테스트: 패치 고치기, 내보내기·가져오기, 브라우저에 저장.
// `#bo/*`는 백오피스 안의 경로, `#shared/*`는 게임과 함께 쓰는 경로입니다(백오피스는 게임의 shared·entities를 읽기만 함).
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

// 초안도 순수 함수로 고칩니다: 초안을 받아 새 초안을 돌려줍니다.
describe("백오피스 패치 고치기", () => {
  // 카드 하나·보스 후보·오늘의 신화 시드를 고치면 고친 수가 3. 빈 패치({})나 null을 넣으면 그 항목이 지워져 원래 값으로 돌아갑니다.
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

// 파일로 주고받기
describe("내보내기·가져오기", () => {
  // 내보낸 글을 그대로 다시 가져올 수 있어야 합니다(왕복 검사).
  it("내보낸 JSON은 저장소 파일 모양이라 그대로 다시 가져올 수 있습니다", () => {
    const draft = setPatch(emptyBalance(), "armaments", "mjolnir", { cost: 0 });
    const text = exportText(draft);
    expect(JSON.parse(text)).toMatchObject({ kind: "zero-balance", version: 1, armaments: { mjolnir: { cost: 0 } } });
    const result = readImport(text, KNOWN_IDS);
    expect(result).toMatchObject({ ok: true, value: { armaments: { mjolnir: { cost: 0 } } } });
  });

  // 가져오기는 "전부 아니면 전무"입니다: 틀린 것이 하나라도 있으면 아무것도 반영하지 않고 이유를 모두 알려 줍니다.
  // KNOWN_IDS: 게임에 실제로 있는 카드·무구·괴물·전장의 id 목록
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

// 서버가 없으므로 브라우저 저장소에만 씁니다.
describe("이 브라우저에 저장", () => {
  // 저장한 자리는 게임이 읽는 자리(zero:balance)와 같습니다. 그래서 백오피스에서 저장하면 같은 브라우저의 게임에 반영됩니다.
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
