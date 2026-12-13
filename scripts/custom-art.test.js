// 교체 그림(scripts/custom-art.mjs) 테스트. 앞 묶음은 파일 이름 검사를, 뒤 묶음은 커밋된 그림 표·변환본·원본이 맞는지 봅니다.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { hashOf, keyOf, knownKeys, MANIFEST, OUT, scanCustom, SOURCE_DIR } from "./custom-art.mjs";

/** @type {string[]} */
const dirs = [];
// 파일 이름만 있는 임시 폴더(내용은 검사하지 않으므로 빈 파일)
const folder = (/** @type {Record<string, string>} */ files) => {
  const dir = mkdtempSync(join(tmpdir(), "zero-custom-art-test-"));
  dirs.push(dir);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("파일 이름 → 대상 키", () => {
  it("첫 '-'만 ':'로 바꿔 id 안의 '-'는 남깁니다", () => {
    expect(keyOf("figure-zeus.png")).toBe("figure:zeus");
    expect(keyOf("arm-achilles-shield.webp")).toBe("arm:achilles-shield");
  });
});

describe("scanCustom", () => {
  const known = new Set(["figure:zeus", "enemy:hydra"]);

  it("그림만 고르고 옆의 JSON을 초점·출처로 읽습니다", () => {
    const dir = folder({ "figure-zeus.png": "", "figure-zeus.json": '{ "focus": "50% 20%" }', "README.md": "" });
    expect(scanCustom(dir, known)).toEqual([
      { key: "figure:zeus", file: "figure-zeus.png", meta: { focus: "50% 20%" } },
    ]);
  });

  it("모양이 틀리거나 게임에 없거나 같은 대상이 둘인 그림은 모두 모아 알리고 멈춥니다", () => {
    const dir = folder({ "zeus.png": "", "figure-zues.png": "", "enemy-hydra.jpg": "", "enemy-hydra.png": "" });
    expect(() => scanCustom(dir, known)).toThrow(/zeus\.png: 이름이/);
    expect(() => scanCustom(dir, known)).toThrow(/게임에 없는 대상 figure:zues/);
    expect(() => scanCustom(dir, known)).toThrow(/enemy-hydra\.png: enemy-hydra\.jpg와 같은 대상/);
  });

  it("폴더가 없으면 빈 목록입니다", () => {
    expect(scanCustom(join(tmpdir(), "zero-no-such-folder"))).toEqual([]);
  });
});

describe("커밋된 교체 그림", () => {
  const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));

  // 원본을 넣고 pnpm art를 돌리지 않았거나, 원본을 바꾸고 변환본을 커밋하지 않으면 여기서 실패합니다.
  it("art/custom의 그림과 그림 표가 같고, 해시가 원본과 맞습니다. 다르면 pnpm art로 다시 만듭니다", async () => {
    const entries = scanCustom(SOURCE_DIR, await knownKeys());
    expect(Object.keys(manifest).toSorted()).toEqual(entries.map((e) => e.key).toSorted());
    for (const { key, file } of entries) expect(manifest[key][3]).toBe(hashOf(readFileSync(join(SOURCE_DIR, file))));
  });

  it("그림 표의 모든 그림에 큰 파일과 작은 파일이 있습니다", () => {
    for (const [key, row] of Object.entries(manifest)) {
      for (const dir of ["l", "s"])
        expect(existsSync(join(OUT, dir, `${key.replace(":", "-")}.${row[3]}.webp`))).toBe(true);
    }
  });
});

describe("모듈 순환", () => {
  // illustrations.mjs는 끝에서 credits.mjs → custom-art.mjs를 부릅니다. custom-art.mjs가 맨 위에서 illustrations.mjs를 가져오면
  // 아직 실행 중인 illustrations.mjs를 서로 기다려 멈춥니다(pnpm illustrations·Ark 동기화가 종료 코드 13으로 끝남, 2026-12-13 발견).
  it("custom-art.mjs는 illustrations.mjs를 맨 위에서 가져오지 않습니다(쓸 때만 import())", () => {
    const source = readFileSync(new URL("./custom-art.mjs", import.meta.url), "utf8");
    expect(source).not.toMatch(/^import [^;]*from "\.\/illustrations\.mjs";/m);
  });
});
