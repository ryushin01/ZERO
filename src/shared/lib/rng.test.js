// 난수(rng.js) 단위 테스트. Vitest의 기본 도구 셋:
// describe(묶음 이름, …) 테스트 묶음 / it(문장, …) 테스트 하나(문장이 곧 "이렇게 동작해야 한다"는 명세) / expect(값).toBe(기대) 확인
// 게임의 난수는 "시드가 같으면 결과도 같아야" 합니다(오늘의 신화가 모두에게 같은 판이 되는 근거).
import { describe, expect, it } from "vitest";

import { createRng, rollWith } from "./rng.js";

describe("createRng", () => {
  // 같은 시드로 만든 두 난수에서 같은 순서로 꺼낸 값은 같습니다. toEqual: 배열·객체의 내용을 견줌(toBe는 같은 것인지)
  it("같은 시드는 같은 순서를 만듭니다", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a.float(), a.float(), a.int(1, 6)]).toEqual([b.float(), b.float(), b.int(1, 6)]);
  });

  // 난수의 상태(state)는 숫자 하나라 저장했다가 그 값으로 다시 만들면 이어서 굴릴 수 있습니다(저장된 판이 이어지는 원리).
  it("상태를 꺼내 이어 쓸 수 있습니다", () => {
    const a = createRng(7);
    a.float();
    const resumed = createRng(a.state);
    expect(resumed.float()).toBe(a.float());
  });

  // 섞기는 원본 배열을 고치지 않고 새 배열을 돌려줘야 합니다(순수 함수). 정렬해 보면 원소는 그대로입니다.
  it("shuffle은 원본을 바꾸지 않고 같은 원소를 돌려줍니다", () => {
    const list = [1, 2, 3, 4, 5];
    const shuffled = createRng(1).shuffle(list);
    expect(list).toEqual([1, 2, 3, 4, 5]);
    expect([...shuffled].sort()).toEqual(list);
  });

  // 무게대로 고르기: 무게 0은 절대 나오지 않습니다. 운에 기대지 않게 50번 되풀이해 봅니다.
  it("weighted는 무게가 0인 항목을 고르지 않습니다", () => {
    const rng = createRng(3);
    for (let i = 0; i < 50; i += 1) expect(rng.weighted({ a: 1, b: 0 })).toBe("a");
  });
});

// rollWith: 상태 객체 안의 난수(state.rng)로 굴리고, 다음 상태를 그 자리에 다시 넣어 주는 도우미
describe("rollWith", () => {
  it("상태 안의 난수로 굴리고 다음 상태를 넣어 두어, 같은 상태에서 다시 굴리면 같은 값이 나옵니다", () => {
    const a = { rng: 7 };
    const b = { rng: 7 };
    expect(rollWith(a, (rng) => rng.float())).toBe(rollWith(b, (rng) => rng.float()));
    expect(a.rng).toBe(b.rng);
    expect(a.rng).not.toBe(7);
  });
});
