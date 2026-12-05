# 배포

## 환경

| 환경 | 브랜치 | 주소                                                                                            | 방식                                             |
| ---- | ------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 운영 | `main` | https://zero-ryushin01.pages.dev/ · 백오피스 `/backoffice/` · Storybook `/storybook/index.html` | `.github/workflows/deploy.yml`(Cloudflare Pages) |

PR 미리보기 배포는 만들지 않습니다. 2026-12-05 Vercel에서 Cloudflare Pages(프로젝트 `zero-ryushin01`)로 옮겼습니다.

## 배포 흐름

1. `main` 푸시(또는 `workflow_dispatch`·Ark 동기화의 `workflow_call`) → `deploy.yml`이 `pnpm install --frozen-lockfile` → `pnpm build` → `wrangler pages deploy dist --project-name zero-ryushin01 --branch main`.
2. `pnpm build` = 게임(`vite build`) + 백오피스(`backoffice/vite.config.js`, `dist/backoffice`) + Storybook(`dist/storybook`).
3. 시크릿(이름만): `CLOUDFLARE_API_TOKEN`(Pages 편집 권한만), `CLOUDFLARE_ACCOUNT_ID`. 환경 변수 `VITE_SENTRY_DSN`·`VITE_RELEASE`는 선택입니다.
4. `sync-ark.yml`은 매일 한국 시각 새벽 4시에 Ark를 받아 바뀌면 `sync/ark` PR을 열고, CI를 통과하면 `main`에 fast-forward로 올린 뒤 `deploy.yml`을 불러 배포합니다.

응답 헤더는 `public/_headers`(빌드 시 `dist/_headers`)입니다. Pages는 `/x/index.html`을 `/x/`로 고쳐 주므로 `index.html`로 보내는 리디렉션 규칙을 두지 않습니다(무한 반복).

## 배포 전 점검

- [ ] `pnpm check`가 통과했다.
- [ ] CSP나 헤더를 바꿨다면 `e2e/security.spec.js`를 돌렸다.
- [ ] 버전(1.2.3 고정)·README 배지를 바꾸지 않았다.

## 배포 뒤 확인

운영 주소, `/backoffice/`, `/storybook/index.html`이 200인지, 백오피스 「관리자로 둘러보기」가 되는지 확인합니다. 배포본 오프라인 검사는 `E2E_BASE_URL=https://zero-ryushin01.pages.dev pnpm test:e2e e2e/offline.spec.js`.

## 롤백

- Cloudflare Pages 대시보드에서 이전 정상 배포를 되돌립니다(Rollback to this deployment).
- 코드로는 문제가 된 커밋을 `git revert`하는 PR을 만들어 병합하면 다시 배포됩니다.
