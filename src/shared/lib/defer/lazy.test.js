// "필요할 때 한 번만 받기"(lazy.js) 테스트. 긴 글·그림 목록을 첫 화면 묶음에서 빼고 따로 받는 데 쓰는 도우미입니다.
// async 테스트: 함수 앞에 async를 붙이고 안에서 await로 약속(Promise)이 끝나기를 기다립니다.
import { describe, expect, it, vi } from "vitest";

import { lazyModule } from "./lazy.js";

describe("lazyModule", () => {
  // 동시에 두 번 불러도(Promise.all) 실제로 받는 것은 한 번이고, 받은 뒤에는 get()으로 바로 꺼냅니다.
  it("여러 번 불러도 한 번만 받고, 받은 뒤에는 바로 꺼내 씁니다", async () => {
    const importer = vi.fn(async () => ({ default: { zeus: "하늘" } }));
    const lazy = lazyModule(importer);
    expect(lazy.get()).toBeNull();
    const [a, b] = await Promise.all([lazy.load(), lazy.load()]);
    expect(a).toBe(b);
    expect(lazy.get()).toEqual({ zeus: "하늘" });
    expect(importer).toHaveBeenCalledTimes(1);
  });

  // 실패한 약속을 붙들고 있으면 영영 못 받으므로, 실패하면 다음 호출에서 다시 받습니다.
  // mockRejectedValueOnce / mockResolvedValueOnce: 첫 호출은 실패, 둘째 호출은 성공하게 꾸밉니다.
  it("받지 못했으면 다음에 다시 받습니다", async () => {
    const importer = vi
      .fn()
      .mockRejectedValueOnce(new Error("끊김"))
      .mockResolvedValueOnce({ default: [1] });
    const lazy = lazyModule(importer);
    await expect(lazy.load()).rejects.toThrow("끊김");
    await expect(lazy.load()).resolves.toEqual([1]);
    expect(importer).toHaveBeenCalledTimes(2);
  });
});
