import { defineConfig, devices } from "@playwright/test";

// 다른 작업이 기본 포트를 쓰고 있으면 E2E_PORT로 바꿉니다.
const PORT = Number(process.env.E2E_PORT ?? 4179);
// E2E_BASE_URL을 주면 미리보기 서버를 띄우지 않고 그 주소(배포본)를 검사합니다. (예: 오프라인 대체 확인)
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI && !process.env.UPDATE_SNAPSHOTS ? 1 : 0,
  // CI에서는 시각 기준 이미지를 새로 쓰지 않습니다(없거나 다르면 실패). UPDATE_SNAPSHOTS=1이면 모두 다시 씁니다
  // (CI의 workflow_dispatch 「시각 회귀 기준 이미지 다시 만들기」).
  updateSnapshots: process.env.UPDATE_SNAPSHOTS ? "all" : process.env.CI ? "none" : "missing",
  // CI: 줄마다 알림(github)과, 실패하면 올릴 HTML 리포트(playwright-report)
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  // 화면 전환 효과가 끝나기 전에 명도 대비를 재지 않도록 동작 줄이기 환경에서 검사합니다.
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    reducedMotion: "reduce",
    // 서비스 워커는 e2e/sw.spec.js에서만 허용합니다. 받아 둔 파일이 다른 검사의 요청 가로채기(page.route)를 가리지 않게 합니다.
    serviceWorkers: "block",
    // 입장 인트로는 e2e/intro.spec.js에서만 봅니다. 다른 검사는 다음부터 건너뛰기로 저장한 방문자처럼 시작합니다.
    storageState: {
      cookies: [],
      origins: [{ origin: new URL(BASE_URL).origin, localStorage: [{ name: "zero:intro", value: '"skip"' }] }],
    },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // 배포와 같은 결과물(dist)을 검사합니다. 먼저 pnpm build를 실행하세요.
        command: `pnpm exec vite preview --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
      },
});
