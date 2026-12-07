// @vitest-environment jsdom
// 카드 상세(cardDetail) 테스트. 만들어진 화면 조각(요소)에서 사용자가 보게 될 글·링크·그림 설명을 확인합니다.
import { describe, expect, it, vi } from "vitest";

import { getCard } from "#entities/card/index.js";
import { isArkArtLoaded, loadArkArt } from "#entities/figure/index.js";

import { cardDetail } from "./card-detail.js";

describe("cardDetail", () => {
  // 따로 받는 자료: 처음 열 때는 빈 자리만 있고, 받은 뒤에 채워집니다.
  it("Ark 소장 자료를 아직 받지 않았으면 빈 자리를 두었다가 받은 뒤 채웁니다", async () => {
    expect(isArkArtLoaded()).toBe(false);
    const el = cardDetail("zeus");
    expect(el.querySelector(".card-detail__source")).toBeNull();

    // 자료(약 120 KB)를 따로 받으므로, 테스트가 몰려 느릴 때도 기다릴 수 있게 기한을 넉넉히 둡니다.
    // vi.waitFor: 안의 확인이 통과할 때까지 되풀이해 봅니다.
    await vi.waitFor(() => expect(el.querySelector(".card-detail__source")?.textContent).toContain("Ark 소장 자료"), {
      timeout: 10_000,
    });
    expect(el.querySelector(".card-detail__source-slot")).toBeNull();
    expect(isArkArtLoaded()).toBe(true);

    // 테스트 기한이 기다리는 기한(10초)보다 길어야 끝까지 기다립니다.
  }, 15_000);

  // 이미 받았으면 빈 자리를 거치지 않고 바로 보입니다.
  it("받아 둔 뒤에는 열 때 바로 보여 줍니다", async () => {
    await loadArkArt();
    expect(cardDetail("zeus").querySelector(".card-detail__source")).not.toBeNull();
  });

  // 새 창으로 여는 링크는 글자로 "(새 창)"임을 알립니다(접근성).
  it("Ark의 신 상세로 새 창 링크를 걸고 새 창임을 알립니다", () => {
    const el = cardDetail("odin");
    const link = el.querySelector("a[href='https://ark-ryushin01.ryushin01.workers.dev/figures/odin']");
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.textContent).toContain("(새 창)");
  });

  // 같은 그림을 두 번 보여 주지 않습니다.
  it("카드 그림과 Ark 소장 그림이 같으면 Ark 자료를 또 보여 주지 않습니다", () => {
    const el = cardDetail("odin");
    expect(el.querySelector(".card-detail__illust")?.getAttribute("src")).toBe("/illust/l/figure-odin.webp");
    expect(el.querySelector(".card-detail__source")).toBeNull();
  });

  // 큰 그림에는 대체 텍스트가 있고, 화면에는 출처(Wikimedia Commons)를 적지 않고 README의 출처 표로 가는 링크만 둡니다.
  it("새 일러스트에 대체 텍스트를 붙이고 Ark 소장 자료를 보여 주되, 출처는 화면 대신 README로 잇습니다", async () => {
    await loadArkArt();
    const el = cardDetail("zeus");
    expect(el.querySelector(".card-detail__illust")?.getAttribute("alt")).toContain("제우스의 일러스트");
    const source = el.querySelector(".card-detail__source");
    expect(source?.textContent).toContain("Ark 소장 자료");
    expect(source?.querySelector("img")?.getAttribute("alt")).toBeTruthy();
    expect(el.textContent).not.toContain("Wikimedia Commons");
    const credit = el.querySelector(".card-detail__credit a");
    expect(credit?.getAttribute("href")).toBe("https://github.com/ryushin01/ZERO#출처");
    expect(credit?.textContent).toContain("(새 창)");
  });

  // 이 신의 세력과, 이 신이 주인인 무구
  it("세력과 주인 신의 무구를 보여 줍니다", () => {
    const el = cardDetail("thor");
    expect(el.textContent).toContain("아스가르드");
    expect(el.querySelector(".card-detail__arms")?.textContent).toContain("묠니르");
  });

  // 천적 안내
  it("천적인 괴물을 알려 줍니다", () => {
    expect(cardDetail("heracles").textContent).toContain("히드라에게 피해 50% 증가");
  });

  // 전설 확장에서 Ark로 옮겨 간 인물은 Ark 링크로 잇습니다.
  it("Ark로 옮겨 간 전설의 영웅은 Ark로 잇고, 희귀도는 전설 확장의 것을 따릅니다", () => {
    const el = cardDetail("king-arthur");
    expect(el.textContent).not.toContain("ZERO 전설 확장");
    expect(el.querySelector("a[href$='/figures/king-arthur']")?.textContent).toMatch(/^Ark에서 .+ 읽기/);
    expect(el.querySelector(".card-detail__arms")?.textContent).toContain("엑스칼리버");
    expect(getCard("achilles").rarity).toBe("legend");
  });

  // 버그를 고치며 넣은 검사: 저작자가 없을 때 화면에 "null"이 찍히던 문제
  it("저작자를 알 수 없는 소장 자료는 null 대신 라이선스부터 적습니다", async () => {
    await loadArkArt();
    const el = cardDetail("loki");
    expect(el.querySelector(".card-detail__source")?.textContent).not.toContain("null");
  });

  // 짝이 있는 인물은 서로를 알려 줍니다.
  it("Ark의 탈것·동반자를 보여 줍니다", () => {
    expect(cardDetail("odin").textContent).toContain("탈것 슬레이프니르");
    expect(cardDetail("sleipnir").textContent).toContain("타는 이 오딘");
    expect(cardDetail("perseus").textContent).toContain("중세 이후");
  });
});
