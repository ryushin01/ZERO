// ESLint(코드의 실수와 나쁜 습관을 찾는 도구) 설정. pnpm lint가 읽습니다.
// 배열의 뒤쪽 항목이 앞쪽 항목을 덮어씁니다(평면 설정, flat config).
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";

export default [
  // 검사하지 않는 폴더(빌드 결과물·리포트). "!.storybook": 점으로 시작하는 폴더는 기본으로 빠지므로 다시 넣습니다.
  {
    ignores: [
      "dist",
      "storybook-static",
      "test-results",
      "playwright-report",
      "!.storybook",
      "src/pages/skirmish/lib/blackhole/{base,scene}.js",
    ],
  },
  // ESLint가 권하는 기본 규칙(쓰지 않는 변수, 정의하지 않은 이름 등)
  js.configs.recommended,
  // 서식(들여쓰기·따옴표)은 Prettier가 맡으므로, 서식과 겹치는 ESLint 규칙을 끕니다.
  prettier,
  {
    // 코드를 읽는 방식: 최신 문법, ES 모듈(import/export), 브라우저와 Node.js의 전역 이름(window, process 등)을 압니다.
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.node },
    },
    // 이 저장소가 더한 규칙
    rules: {
      // 쓰지 않는 변수는 오류. 단, 이름이 _로 시작하는 매개변수는 "일부러 안 씀"으로 봅니다.
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // ==·!= 대신 ===·!==만 씁니다(==는 "1" == 1이 참이 되는 등 헷갈림).
      eqeqeq: "error",
      // 다시 대입하지 않는 변수는 const로 선언합니다.
      "prefer-const": "error",
    },
  },
  {
    // 서비스 워커 본문: 모듈이 아닌 스크립트이고, VERSION·PRECACHE는 빌드할 때 scripts/sw/build.mjs가 맨 위에 붙입니다.
    // 그래서 서비스 워커의 전역 이름(self, caches, clients)과 이 두 이름을 "있는 것"으로 알려 줍니다.
    files: ["scripts/sw/worker.js"],
    languageOptions: {
      sourceType: "script",
      globals: { ...globals.serviceworker, VERSION: "readonly", PRECACHE: "readonly" },
    },
  },
];
