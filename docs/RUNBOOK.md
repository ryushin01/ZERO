# 운영 매뉴얼

## 보는 곳

- 운영: https://zero-ryushin01.pages.dev/ (Cloudflare Pages 프로젝트 `zero-ryushin01`)
- 오류: Sentry(DSN이 있는 배포에서만)
- CI·배포·동기화: GitHub Actions의 `CI`(`ci.yml`), `Deploy`(`deploy.yml`), `Ark 동기화`(`sync-ark.yml`) 워크플로

## 심각도

| 등급  | 정의                                  | 예시                                                     |
| ----- | ------------------------------------- | -------------------------------------------------------- |
| SEV-1 | 사이트가 열리지 않거나 게임 시작 불가 | 빈 화면, 배포 산출물 누락                                |
| SEV-2 | 일부 화면·기능 오류                   | 한 판 진행 불가, 저장된 판 복원 실패, 백오피스 입장 실패 |
| SEV-3 | 사소한 화면 어긋남                    | 특정 너비에서 겹침, 글꼴 늦게 도착                       |

## 대응

1. 운영 주소·`/backoffice/`·`/storybook/index.html`이 200인지 `curl -I`로 확인합니다.
2. 최근 `main` 병합·Ark 동기화(`sync-ark.yml`) 실행과 발생 시점을 맞춰 봅니다(`gh run list`).
3. 배포 직후 문제면 Cloudflare Pages에서 이전 정상 배포로 되돌린 뒤 원인을 고칩니다([DEPLOYMENT](../DEPLOYMENT.md)).
4. 고친 PR에는 실패하는 테스트를 함께 넣습니다.

## 자주 만나는 문제

- **Ark 동기화가 멈춰 `sync/ark` PR이 열려 있음:** 새 짝에 효과가 없거나 새 계열에 신화권이 없을 때입니다. 규칙(`docs/card-rules.md`)을 더하는 PR을 따로 올립니다. Ark 데이터는 고치지 않습니다.
- **Ark 동기화가 15분 만에 "The job was not acquired by Runner"로 실패:** GitHub의 macOS 실행기 자리가 모자란 것이고 코드 문제가 아닙니다. `sync-ark-retry.yml`이 Intel 실행기(`macos-26-intel`)로 두 번까지 다시 돌립니다. 그래도 실패하면 `gh run rerun <실행 번호> --failed`로 다시 돌리거나 다음 날 예약 실행을 기다립니다.
- **Ark 동기화 뒤 배포가 안 됨:** `GITHUB_TOKEN` 푸시는 다른 워크플로를 깨우지 않아 `sync-ark.yml`이 `deploy.yml`을 직접 부릅니다. 실패하면 `gh workflow run deploy.yml`로 다시 돌립니다.
- **시각 회귀 불일치:** Linux에서만 비교합니다. `pnpm test:visual:update`(Docker) 또는 CI의 「시각 회귀 기준 이미지 다시 만들기」로 갱신합니다.
- **처음 화면에 "이 브라우저에 저장하지 못하고 있습니다" 안내:** `localStorage` 쓰기가 실패한 것입니다(용량 초과, 저장소 차단). 사용자는 도움말의 설정에서 기록을 파일로 내려받고, 사이트 데이터를 비우거나 저장을 허용하면 안내가 사라집니다(`shared/lib/storage.js`의 `failed`).
- **저장된 판이 이어지지 않음:** `migrateRun`·`isRunUsable` 검사에 걸린 것입니다. 사용자는 새 판을 시작할 수 있어야 합니다.
- **카드 상세의 Ark 링크가 열리지 않음:** Ark의 주소가 바뀐 것입니다(2026-12-06 Vercel → Cloudflare Workers). `src/shared/config/index.js`의 `ARK_URL`과 README·`scripts/credits.mjs`를 고칩니다([연동](INTEGRATION.md#ark-주소)).
- **저장소 맨 위에 `localhost--*.report.*` 파일이 생김:** 예전 `pnpm check lighthouse`가 남긴 보고서입니다. 지금은 `.lighthouseci/reports`에 남기고 `.gitignore`가 막습니다. 남아 있으면 지웁니다.
- **글꼴 검사(`fonts.test.js`) 실패:** 화면에 쓰는 한글이 늘어난 것입니다. `pnpm fonts`로 다시 만듭니다(fontTools 필요, [개발 가이드](DEVELOPMENT.md#글꼴)).
- **문서 속 수량이 어긋나 테스트 실패:** `pnpm docs:counts`(README·문서), `pnpm credits`(`docs/credits.md`)로 갱신합니다.

## 사후 분석

SEV-1·2는 복구 뒤 원인, 복구 시각, 재발 방지(테스트·린트 추가)를 `CHANGELOG.md`의 해당 날짜 항목에 적습니다.
