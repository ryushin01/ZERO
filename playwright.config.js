// Playwright(실제 브라우저를 움직이는 E2E 테스트 도구) 설정. pnpm test:e2e가 읽습니다.
import { defineConfig, devices } from "@playwright/test";

// 미리보기 서버의 포트. 다른 작업이 기본 포트를 쓰고 있으면 E2E_PORT로 바꿉니다. (?? : 앞이 없으면 뒤의 값)
const PORT = Number(process.env.E2E_PORT ?? 4179);

// E2E_BASE_URL을 주면 미리보기 서버를 띄우지 않고 그 주소(배포본)를 검사합니다. (예: 운영 배포의 오프라인 확인)
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  // 테스트 파일이 있는 폴더
  testDir: "e2e",
  // 한 파일 안의 테스트도 동시에 돌립니다(테스트마다 새 브라우저 창이라 서로 영향을 주지 않음).
  fullyParallel: true,
  // CI에서는 test.only(하나만 돌리기)가 남아 있으면 실패시킵니다. 실수로 나머지 검사를 건너뛰지 않게 합니다. (!!: 참·거짓으로 바꿈)
  forbidOnly: !!process.env.CI,
  // CI에서는 실패한 테스트를 한 번 더 돌립니다(느린 기기의 우연한 실패를 거름). 기준 이미지를 다시 만들 때는 다시 돌리지 않습니다.
  retries: process.env.CI && !process.env.UPDATE_SNAPSHOTS ? 1 : 0,

  // CI에서는 시각 기준 이미지를 새로 쓰지 않습니다(없거나 다르면 실패). UPDATE_SNAPSHOTS=1이면 모두 다시 씁니다
  // (CI의 workflow_dispatch 「시각 회귀 기준 이미지 다시 만들기」). 로컬에서는 없는 것만 만듭니다.
  updateSnapshots: process.env.UPDATE_SNAPSHOTS ? "all" : process.env.CI ? "none" : "missing",

  // 결과 표시. CI: 줄마다 알림(github)과, 실패하면 올릴 HTML 리포트(playwright-report). 로컬: 한 줄씩 목록
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",

  // 모든 테스트에 공통으로 적용하는 브라우저 설정
  use: {
    // page.goto("/")처럼 짧게 쓴 주소 앞에 붙는 주소
    baseURL: BASE_URL,
    // 실패한 테스트만 실행 과정(화면·요청·콘솔)을 기록해 둡니다. pnpm exec playwright show-trace로 봅니다.
    trace: "retain-on-failure",
    // 화면 전환 효과가 끝나기 전에 명도 대비를 재지 않도록 "동작 줄이기" 환경에서 검사합니다.
    reducedMotion: "reduce",

    // 서비스 워커는 e2e/sw.spec.js에서만 허용합니다. 받아 둔 파일이 다른 검사의 요청 가로채기(page.route)를 가리지 않게 합니다.
    serviceWorkers: "block",

    // 테스트를 시작할 때 브라우저 저장소에 미리 넣어 둘 값.
    // 입장 인트로는 e2e/intro.spec.js에서만, 피규어 게임의 블랙홀 인트로는 e2e/skirmish-intro.spec.js에서만 봅니다. 다른 검사는 "다음부터 건너뛰기"로 저장한 방문자처럼 시작합니다.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(BASE_URL).origin,
          localStorage: [
            { name: "zero:intro", value: '"skip"' },
            { name: "zero:skirmish-intro", value: '"skip"' },
          ],
        },
      ],
    },
  },
  // 같은 테스트를 돌릴 기기 목록. 휴대폰(Pixel 7)은 이름에 @mobile이 든 테스트만 돌립니다(grep).
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  // 테스트 전에 띄울 서버. 배포본을 검사할 때(E2E_BASE_URL)는 띄우지 않습니다.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // 배포와 같은 결과물(dist)을 검사합니다. 먼저 pnpm build를 실행하세요. --strictPort: 포트가 쓰이고 있으면 다른 포트로 옮기지 않고 실패
        command: `pnpm exec vite preview --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        // 로컬에서는 이미 떠 있는 서버를 그대로 씁니다. CI에서는 늘 새로 띄웁니다.
        reuseExistingServer: !process.env.CI,
      },
});
