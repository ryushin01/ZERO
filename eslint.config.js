import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";

export default [
  { ignores: ["dist", "storybook-static", "test-results", "playwright-report", "!.storybook"] },
  js.configs.recommended,
  prettier,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      eqeqeq: "error",
      "prefer-const": "error",
    },
  },
  {
    // 서비스 워커 본문: 모듈이 아닌 스크립트이고, VERSION·PRECACHE는 빌드할 때 scripts/sw/build.mjs가 맨 위에 붙입니다.
    files: ["scripts/sw/worker.js"],
    languageOptions: {
      sourceType: "script",
      globals: { ...globals.serviceworker, VERSION: "readonly", PRECACHE: "readonly" },
    },
  },
];
