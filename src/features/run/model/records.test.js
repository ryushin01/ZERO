import { describe, expect, it } from "vitest";

import { dailyKey, dailySeed, shareText } from "./daily.js";
import { emptyRecords, HISTORY_LIMIT, normalizeRecords, readRecordsFile, recordRun, recordsFile } from "./records.js";
import { createRun } from "./run.js";

describe("recordRun", () => {
  it("덱에 넣은 신을 서가에 기록하고, 이번 판에 새로 기록한 신을 남깁니다", () => {
    const run = createRun({ seed: 1, guide: "greek" });
    const { records, run: next } = recordRun(emptyRecords(), run);
    expect(records.seen).toHaveLength(2); // 길잡이 카드 둘, 기본 카드는 빼고
    expect(next.discovered).toEqual(records.seen);
    // 같은 덱을 다시 기록해도 늘지 않습니다
    const again = recordRun(records, next);
    expect(again.records).toBe(records);
    expect(again.run).toBe(next);
  });

  it("히든 카드는 서가 복원과 따로 찾은 목록에 남깁니다", () => {
    const run = createRun({ seed: 1, guide: "greek" });
    run.deck.push({ uid: "y", id: "yushin", up: false });
    const { records, run: next } = recordRun(emptyRecords(), run);
    expect(records.seen).not.toContain("yushin");
    expect(records.found).toEqual(["yushin"]);
    expect(next.discovered).not.toContain("yushin");
  });

  it("끝난 판은 한 번만 셉니다", () => {
    const run = { ...createRun({ seed: 2, guide: "norse" }), phase: "victory" };
    const first = recordRun(emptyRecords(), run);
    expect(first.records).toMatchObject({ runs: 1, wins: 1 });
    expect(first.run.recorded).toBe(true);
    expect(recordRun(first.records, first.run).records.runs).toBe(1);
  });

  it("오늘의 신화는 그날의 가장 좋은 결과를 남깁니다", () => {
    const base = createRun({ seed: 3, guide: "egyptian", daily: "2026-11-10" });
    const deep = { ...base, phase: "defeat", act: 2, stats: { ...base.stats, floors: 12 } };
    const shallow = { ...base, phase: "defeat", act: 1, stats: { ...base.stats, floors: 4 } };
    let records = recordRun(emptyRecords(), deep).records;
    records = recordRun(records, shallow).records;
    expect(records.daily["2026-11-10"]).toMatchObject({ floors: 12, won: false });
  });

  it("예전 모양의 기록도 읽습니다", () => {
    expect(normalizeRecords({ runs: 3, wins: 1, bestFloor: 9 })).toMatchObject({ runs: 3, seen: [], daily: {} });
    expect(normalizeRecords(null)).toEqual(emptyRecords());
  });
});

describe("오늘의 신화", () => {
  it("한국 시간으로 날짜를 셉니다", () => {
    expect(dailyKey(new Date("2026-11-10T15:30:00Z"))).toBe("2026-11-11");
    expect(dailyKey(new Date("2026-11-10T14:59:00Z"))).toBe("2026-11-10");
  });

  it("같은 날은 같은 시드, 다른 날은 다른 시드", () => {
    expect(dailySeed("2026-11-10")).toBe(dailySeed("2026-11-10"));
    expect(dailySeed("2026-11-10")).not.toBe(dailySeed("2026-11-11"));
    expect(dailySeed("2026-11-10")).toBeLessThan(2 ** 31);
  });

  it("나눌 글에 날짜와 결과, 주소가 들어갑니다", () => {
    const run = { ...createRun({ seed: 4, guide: "greek", daily: "2026-11-10" }), phase: "defeat" };
    const text = shareText(run, "https://zero-ryushin01.pages.dev/");
    expect(text).toContain("오늘의 신화 11월 10일");
    expect(text).toContain("그리스 신화 · 1장에서 쓰러짐");
    expect(text).toContain("https://zero-ryushin01.pages.dev/");
  });
});

describe("지난 판", () => {
  const finished = (/** @type {number} */ seed, /** @type {"victory" | "defeat"} */ phase, extra = {}) => ({
    ...createRun({ seed, guide: "greek" }),
    phase,
    ...extra,
  });

  it("끝난 판을 최근 것부터 남기고, 10판까지만 둡니다", () => {
    const now = new Date("2026-11-16T05:00:00Z");
    let records = emptyRecords();
    for (let seed = 1; seed <= 12; seed += 1) {
      records = recordRun(
        records,
        finished(seed, seed % 2 ? "defeat" : "victory", { oblivion: seed % 3 }),
        now,
      ).records;
    }
    expect(records.history).toHaveLength(HISTORY_LIMIT);
    expect(records.history[0]).toEqual({
      at: "2026-11-16",
      guide: "greek",
      won: true,
      act: 1,
      floors: 0,
      oblivion: 0,
      daily: null,
    });
    expect(records.runs).toBe(12);
    // 같은 판을 다시 기록해도 늘지 않습니다.
    const once = recordRun(emptyRecords(), finished(1, "defeat"), now);
    expect(recordRun(once.records, once.run, now).records.history).toHaveLength(1);
  });

  it("오늘의 신화도 남기고, 모양이 다른 옛 기록은 걸러 냅니다", () => {
    const daily = finished(3, "defeat", { daily: "2026-11-16" });
    expect(recordRun(emptyRecords(), daily, new Date("2026-11-16T05:00:00Z")).records.history[0].daily).toBe(
      "2026-11-16",
    );
    const saved = {
      history: [
        { at: "2026-11-15", guide: "norse", won: false, act: 2, floors: 9, oblivion: 7, daily: null },
        { at: "어제", guide: "norse", won: false, act: 2, floors: 9, daily: null },
        { at: "2026-11-14", guide: "norse", won: "yes", act: 2, floors: 9, daily: null },
        null,
      ],
    };
    expect(normalizeRecords(saved).history).toEqual([
      { at: "2026-11-15", guide: "norse", won: false, act: 2, floors: 9, oblivion: 5, daily: null },
    ]);
    expect(normalizeRecords({}).history).toEqual([]);
  });
});

describe("기록 파일", () => {
  it("저장한 기록을 그대로 불러오고, 진행 중인 판은 담지 않습니다", () => {
    const records = { ...emptyRecords(), runs: 4, wins: 1, seen: ["zeus", "odin"], oblivion: 2 };
    const file = recordsFile(records, { motion: "off" }, new Date("2026-11-16T00:00:00Z"));
    expect(file).not.toHaveProperty("run");
    const loaded = readRecordsFile(JSON.stringify(file));
    expect(loaded?.records).toEqual(normalizeRecords(records));
    expect(loaded?.settings).toEqual({ motion: "off" });
  });

  it("ZERO의 기록 파일이 아니면 읽지 않습니다", () => {
    expect(readRecordsFile("not json")).toBeNull();
    expect(readRecordsFile(JSON.stringify({ runs: 3 }))).toBeNull();
    expect(readRecordsFile(JSON.stringify({ kind: "other", records: {} }))).toBeNull();
    const loose = readRecordsFile(JSON.stringify({ kind: "zero-records", records: { runs: "7" }, settings: {} }));
    expect(loose?.records.runs).toBe(7);
    expect(loose?.settings).toBeNull();
  });
});

describe("카드 통계", () => {
  it("끝난 판에서 제시된 카드·고른 카드·덱에 든 카드를 카드별로 셉니다", () => {
    const base = createRun({ seed: 5, guide: "greek" });
    const guide = base.deck.filter((card) => card.id !== "quill" && card.id !== "shelf").map((card) => card.id);
    const run = { ...base, phase: "victory", offers: ["zeus", "odin", "zeus"], picks: ["zeus"] };
    run.deck.push({ uid: "z1", id: "zeus", up: false }, { uid: "z2", id: "zeus", up: true });
    const { records } = recordRun(emptyRecords(), run);
    // 같은 카드가 두 번 제시되면 두 번, 덱에 두 장이어도 한 판으로 셉니다.
    expect(records.cards.zeus).toEqual({ offered: 2, taken: 1, runs: 1, wins: 1 });
    // 제시만 되고 고르지 않은 카드
    expect(records.cards.odin).toEqual({ offered: 1, taken: 0, runs: 0, wins: 0 });
    // 길잡이가 넣어 준 카드는 제시된 적 없이 덱에 든 판만 셉니다.
    for (const id of guide.filter((id) => id !== "zeus"))
      expect(records.cards[id]).toEqual({ offered: 0, taken: 0, runs: 1, wins: 1 });
    // 기본 카드는 세지 않습니다.
    expect(records.cards.quill).toBeUndefined();
  });

  it("진 판은 이긴 판에 더하지 않고, 진행 중인 판은 세지 않습니다", () => {
    const base = createRun({ seed: 6, guide: "norse" });
    const [first] = base.deck.filter((card) => card.id !== "quill" && card.id !== "shelf");
    expect(recordRun(emptyRecords(), base).records.cards).toEqual({});
    const lost = recordRun(emptyRecords(), { ...base, phase: "defeat" }).records;
    expect(lost.cards[first.id]).toEqual({ offered: 0, taken: 0, runs: 1, wins: 0 });
  });

  it("히든 카드와 지금 없는 카드는 세지 않고, 망가진 저장 값은 고쳐 읽습니다", () => {
    const base = createRun({ seed: 7, guide: "greek", hidden: true });
    const run = { ...base, phase: "victory", offers: ["no-such-card", "yushin"], picks: ["no-such-card"] };
    const { records } = recordRun(emptyRecords(), run);
    expect(records.cards.yushin).toBeUndefined();
    expect(records.cards["no-such-card"]).toBeUndefined();

    const fixed = normalizeRecords({
      cards: { zeus: { offered: 2, taken: 9, runs: "x", wins: 3 }, "no-such-card": { offered: 1 }, athena: null },
    });
    expect(fixed.cards).toEqual({ zeus: { offered: 2, taken: 2, runs: 0, wins: 0 } });
    // 카드 통계가 없던 옛 기록은 빈 통계로 읽습니다.
    expect(normalizeRecords({ runs: 3 }).cards).toEqual({});
  });
});
