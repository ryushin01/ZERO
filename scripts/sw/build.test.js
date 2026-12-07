import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { precacheList, workerSource } from "./build.mjs";

describe("서비스 워커 만들기", () => {
  /** @type {string} */
  let dist;

  /** 빈 파일을 만듭니다(목록은 이름만 봄). */
  const touch = (path) => {
    mkdirSync(join(dist, path, ".."), { recursive: true });
    writeFileSync(join(dist, path), "");
  };

  beforeEach(() => {
    dist = `${mkdtempSync(join(tmpdir(), "zero-sw-"))}/`;
  });

  afterEach(() => {
    rmSync(dist, { recursive: true, force: true });
  });

  it("문서와 코드·CSS·첫 화면 글꼴만 미리 받고, 그림과 나머지 글꼴 조각은 넣지 않습니다", () => {
    touch("assets/index-AAAA1111.js");
    touch("assets/index-BBBB2222.css");
    touch("assets/zero-serif-ui-CCCC3333.woff2");
    touch("assets/alegreya-sc-latin-700-normal-DDDD4444.woff2");
    touch("assets/alegreya-sc-latin-ext-700-normal-EEEE5555.woff2");
    touch("assets/zero-serif-42-FFFF6666.woff2");
    touch("assets/title-GGGG7777.webp");

    expect(precacheList(dist)).toEqual([
      "/",
      "/assets/alegreya-sc-latin-700-normal-DDDD4444.woff2",
      "/assets/index-AAAA1111.js",
      "/assets/index-BBBB2222.css",
      "/assets/zero-serif-ui-CCCC3333.woff2",
    ]);
  });

  it("백오피스를 빌드했으면 백오피스 문서와 묶음도 넣습니다", () => {
    touch("assets/index-AAAA1111.js");
    touch("backoffice/assets/index-HHHH8888.js");

    expect(precacheList(dist)).toEqual([
      "/",
      "/assets/index-AAAA1111.js",
      "/backoffice/",
      "/backoffice/assets/index-HHHH8888.js",
    ]);
  });

  it("목록이 바뀌면 버전도 바뀌어 브라우저가 새 워커를 설치합니다", () => {
    const before = workerSource(["/", "/assets/index-AAAA1111.js"]);
    const after = workerSource(["/", "/assets/index-ZZZZ9999.js"]);
    const version = (source) => /const VERSION = "(\w+)"/.exec(source)?.[1];

    expect(version(before)).toMatch(/^[0-9a-f]{12}$/);
    expect(version(after)).not.toBe(version(before));
    expect(before).toContain('const PRECACHE = ["/","/assets/index-AAAA1111.js"]');
    expect(before).toContain('self.addEventListener("fetch"');
  });
});
