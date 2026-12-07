// 조사 고르기(josa.js) 테스트. "오딘을 / 제우스를"처럼 앞말의 받침에 따라 조사를 고릅니다.
// 한 테스트 안에 expect를 여러 개 두어, 한 규칙의 여러 경우를 함께 보입니다.
import { describe, expect, it } from "vitest";

import { withJosa } from "./josa.js";

describe("withJosa", () => {
  // 받침이 있으면 앞의 것(이·을), 없으면 뒤의 것(가·를)
  it("받침 유무에 따라 고릅니다", () => {
    expect(withJosa("하르피이아", "이/가")).toBe("하르피이아가");
    expect(withJosa("미노타우로스", "이/가")).toBe("미노타우로스가");
    expect(withJosa("오딘", "을/를")).toBe("오딘을");
    expect(withJosa("제우스", "을/를")).toBe("제우스를");
  });

  // "영(零)"처럼 괄호로 끝나면 괄호 앞의 한글(영)을 보고 정합니다.
  it("괄호를 건너뛰고 앞의 한글을 봅니다", () => {
    expect(withJosa("영(零)", "이/가")).toBe("영(零)이");
  });

  // 숫자는 읽는 소리로: 4(사)는 받침 없음, 7(칠)은 받침 있음
  it("숫자는 읽는 소리로 판단합니다", () => {
    expect(withJosa(4, "을/를")).toBe("4를");
    expect(withJosa(7, "을/를")).toBe("7을");
    expect(withJosa(36, "으로/로")).toBe("36으로");
    expect(withJosa(31, "으로/로")).toBe("31로");
  });

  // 예외 규칙: "으로/로"는 ㄹ 받침 뒤에서도 "로"입니다(서울로).
  it("ㄹ 받침 뒤의 '으로'는 '로'입니다", () => {
    expect(withJosa("서울", "으로/로")).toBe("서울로");
    expect(withJosa("그리스 신화", "으로/로")).toBe("그리스 신화로");
  });
});
