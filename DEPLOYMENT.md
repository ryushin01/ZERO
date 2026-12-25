# 배포

## 환경

| 환경 | 브랜치 | 주소                                                                                            | 방식                                             |
| ---- | ------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 운영 | `main` | https://zero-ryushin01.pages.dev/ · 백오피스 `/backoffice/` · Storybook `/storybook/index.html` | `.github/workflows/deploy.yml`(Cloudflare Pages) |

PR 미리보기 배포는 만들지 않습니다. 2026-12-05 Vercel(`zero-myth`)에서 Cloudflare Pages(프로젝트 `zero-ryushin01`)로 옮겼습니다.

## 배포 흐름

1. `main` 푸시(또는 `workflow_dispatch`·Ark 동기화의 `workflow_call`) → `deploy.yml`이 `pnpm install --frozen-lockfile` → `pnpm build` → `wrangler pages deploy dist --project-name zero-ryushin01 --branch main` → 운영 주소 확인(`/`, `/backoffice/`, `/storybook/index.html`, `/sw.js`가 열리지 않으면 실행 실패). 수동 실행도 늘 `main`을 받아 배포합니다.
2. `pnpm build` = 게임(`vite build`) + 백오피스(`backoffice/vite.config.js`, `dist/backoffice`) + Storybook(`dist/storybook`).
3. 시크릿(이름만): `CLOUDFLARE_API_TOKEN`(Pages 편집 권한만), `CLOUDFLARE_ACCOUNT_ID`. 환경 변수 `VITE_SENTRY_DSN`은 선택이며, 저장소 변수(Settings → Variables) 또는 시크릿에 같은 이름으로 넣으면 `deploy.yml`이 운영 빌드에 넣습니다. `VITE_RELEASE`는 배포 워크플로가 커밋 SHA로 채웁니다.
4. `sync-ark.yml`은 매일 한국 시각 새벽 4시에 Ark를 받아 바뀌면 `sync/ark` PR을 열고, CI를 통과하면 `main`에 fast-forward로 올린 뒤 `deploy.yml`을 불러 배포합니다.

응답 헤더는 `public/_headers`(빌드 시 `dist/_headers`)입니다. Pages는 `/x/index.html`을 `/x/`로 고쳐 주므로 `index.html`로 보내는 리디렉션 규칙을 두지 않습니다(무한 반복).

## 배포 전 점검

- [ ] `pnpm check`가 통과했다.
- [ ] CSP나 헤더를 바꿨다면 `e2e/security.spec.js`를 돌렸다.
- [ ] 버전(1.2.3 고정)·README 배지를 바꾸지 않았다.

## 배포 뒤 확인

주소 응답(200)은 배포 워크플로의 「운영 주소 확인」 단계가 봅니다(`gh run list -w deploy.yml`). 백오피스 「관리자로 둘러보기」가 되는지는 직접 확인합니다. 배포본 오프라인 검사는 `E2E_BASE_URL=https://zero-ryushin01.pages.dev pnpm test:e2e e2e/offline.spec.js`.

## 서비스 워커

`pnpm build`는 게임과 백오피스를 빌드한 뒤 `scripts/sw/build.mjs`로 `dist/sw.js`를 만듭니다(본문 `scripts/sw/worker.js` 위에 미리 받을 파일 목록과 그 해시인 버전을 붙임). 게임과 백오피스의 진입점이 첫 화면 뒤 한가할 때 등록합니다(운영 빌드에서만).

- 미리 받는 것: 게임·백오피스 문서, 모든 화면의 JS·CSS, 첫 화면 글꼴. 그림(`/illust`, `/art`)과 나머지 글꼴 조각은 화면에서 쓸 때 저장합니다.
- 문서는 네트워크 먼저(끊겼을 때만 받아 둔 문서), 이름에 해시가 붙은 묶음(`/assets/`)은 받아 둔 것 먼저, 해시 없는 그림·아이콘·매니페스트는 받아 둔 것을 먼저 보여 주고 뒤에서 새로 받아 갈아 둡니다(stale-while-revalidate, 다음 방문에 반영). Storybook과 바깥 주소는 맡지 않습니다.
- 새로 배포하면 목록이 바뀌어 `sw.js`도 바뀌고, 다음 방문 때 새 워커가 설치되어 지난 배포의 묶음 저장소(`zero-shell-<버전>`)를 지웁니다. 쓰면서 쌓인 저장소(`zero-runtime`)는 남습니다.
- 끄려면: 등록 호출(`registerServiceWorker()`)을 빼고, `sw.js`를 "등록을 풀고 저장소를 지우는" 워커로 바꿔 한 번 배포합니다(이미 설치된 브라우저는 `sw.js`가 바뀌어야 알아챔).
- 서비스 워커가 없는 브라우저에서 아직 받지 않은 화면을 열지 못하면, 새로 고치지 않고 게임 안에서 안내하다가 연결되면 그 화면을 엽니다.
- 확인: `pnpm exec playwright test e2e/sw.spec.js`(한 번 방문 → 인터넷 끊기 → 새로 고침·가 보지 않은 화면·백오피스).

## 롤백

- Cloudflare Pages 대시보드에서 이전 정상 배포를 되돌립니다(Rollback to this deployment).
- 코드로는 문제가 된 커밋을 `git revert`하는 PR을 만들어 병합하면 다시 배포됩니다.
