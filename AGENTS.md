# AGENTS.md — ZERO (신화 덱빌딩)

AI 코딩 에이전트(Codex, Claude Code 등)가 이 저장소에서 일할 때 지킬 규칙입니다. 자세한 내용은 `docs/DEVELOPMENT.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md`, `docs/INTEGRATION.md`, `docs/sequence-diagrams.md`, `docs/adr/`, `docs/RUNBOOK.md`, `docs/card-rules.md`, `docs/accessibility.md`, `DEPLOYMENT.md`, `ROADMAP.md`, `SECURITY.md`, `README.md`에 있습니다.

## 1. 프로젝트 개요

- 세계 신화 도서관 Ark의 신·영웅·몬스터를 카드로 모으고 신화 무구를 휘둘러 괴물과 태초의 공허 '영(零)'에 맞서는 웹 덱빌딩 게임입니다. 프레임워크 없이 순수 자바스크립트로 만든 포트폴리오이며, 진행 상황은 브라우저에만 저장합니다.
- 화면 축: 웹 게임(로그인 없음), 운영 백오피스(`/backoffice/`, 「관리자로 둘러보기」로 데모 입장).
- 운영: https://zero-ryushin01.pages.dev/ · 백오피스 https://zero-ryushin01.pages.dev/backoffice/ · Storybook https://zero-ryushin01.pages.dev/storybook/index.html

## 2. 기술 스택과 구조

- 순수 자바스크립트(ES 모듈, 타입은 JSDoc + `tsc --checkJs`), Vite(개발 서버·번들링만), Storybook, Sentry·web-vitals(DSN이 있을 때만).
- 화면은 `shared/lib/dom.js`의 `h()`와 `view(ctx)`, 다시 그리기는 `shared/lib/morph.js`, 이벤트는 `document`의 `data-action` 위임, 화면 이동은 해시 주소(`#/codex`, 주소가 바뀌어 넘어갈 때만 View Transitions API로 겹쳐 바꿈), 상태는 `app/model/store.js` 하나(여러 값은 `ctx.batch()`). 대화상자는 네이티브 `<dialog>`.
- **FSD v2.1.** 층 순서(위→아래): `app` → `pages` → `widgets` → `features` → `entities` → `shared`.
  - 슬라이스는 공개 API(`index.js`)로만 가져옵니다. 엔티티끼리는 교차 공개 API(`@x`)로만 읽습니다(`figure/@x/card.js` 등).
  - 별칭은 `package.json`의 `imports`(`#entities/*` 등)이고 `tsconfig.json`의 `paths`에도 같게 적습니다. `pnpm lint:fsd`(Steiger)로 검사합니다.
  - `features/run`의 전투·판 흐름 함수는 상태를 복사해 새 상태를 돌려주는 순수 함수입니다.
- 신화 데이터는 Ark를 그대로 따릅니다(`pnpm sync:ark`, 결과물은 커밋). 게임 규칙(카드·무구 수치, 짝 효과)은 ZERO에 둡니다(`docs/card-rules.md`).
- 긴 글·Ark 소장 자료는 첫 화면 묶음에 넣지 않고 따로 받습니다(`shared/lib/defer/lazy.js`, `loadArkArt()`).
- **백오피스:** `backoffice/`(별도 FSD 뿌리 `backoffice/src`, 별칭 `#bo/*`)는 게임 엔티티를 읽기만 하고 `backoffice/vite.config.js`로 따로 빌드합니다(게임 묶음과 공유 묶음 없음). 디자인은 Studio Wøy 레퍼런스(액자 띠·Questrial·블록 열기)를 따릅니다.
- **편집 → 게임 반영:** 밸런스 패치(`shared/lib/balance/index.js`)를 저장소 파일 `src/shared/config/balance.json`(운영 반영) 위에 브라우저 저장소 `zero:balance`(백오피스 데모)로 덮어, 엔티티가 처음 읽힐 때 카드·무구·괴물·전장·보스·오늘의 신화 시드·피규어 게임 수치에 씁니다. `balance.js`는 공용 `index.js`로 다시 내보내지 않고 바로 가져옵니다(첫 화면 묶음이 잘게 나뉨).
- 전장 3D 배경은 `widgets/battle-stage`(Babylon.js, `@babylonjs/core`를 모듈 경로로만 가져옴)이고 전장에 들어갈 때 `import()`로 받습니다. 게임 규칙·UI는 건드리지 않는 장식 층이며, 연출 이벤트는 상태 앞뒤 비교(`pages/*/model/stage-events.js`)로만 만듭니다.
- 피규어 게임(`pages/skirmish`, `#/skirmish`, 규칙 `docs/skirmish-rules.md`)은 비밀번호 가림막 뒤에 있습니다(`lib/gate.js`에 해시만, 비밀번호를 저장소에 적지 않음).
  - 규칙은 `model/skirmish.js`의 순수 함수, 조작은 DOM 육각 판, 3D 판(색 막대)은 `widgets/battle-stage`의 `showBoard`입니다.
  - 3D 모델은 glTF(`.glb`·`.gltf`, 다른 형식은 glTF로 바꿔서)를 폴더에 넣으면 `pnpm models`(dev·build가 먼저 실행)가 `model/models.generated.js`를 만들어 자동으로 바뀝니다(`@babylonjs/loaders`, 모델이 있을 때만 받음). 인물 `public/models/<인물 slug>/`, 육각 칸 `public/tiles/<지형>/`(지금은 Kenney CC0 유광 금속), 괴물 `public/enemies/<괴물 id>/`, 무구 `public/arms/<무구 id>/`(`docs/assets.md`).

## 3. 설치·개발 명령

- Node.js 26(`.nvmrc`), pnpm 12(`packageManager`).

```bash
corepack enable pnpm
pnpm install
pnpm dev   # http://localhost:5173
```

- 환경 변수(이름만, `.env.example`): `VITE_SENTRY_DSN`, `VITE_RELEASE`(선택). 도구용: `ARK_DIR`(Ark 저장소 위치, 기본 `../Ark`), `SYNC_SUMMARY`, `BASE_URL`(`pnpm screenshots`).
- 자료 명령: `pnpm sync:ark`(Ark에서 가져오기), `pnpm illustrations`(Commons 그림 받기·초점 찾기, macOS `sips`·`cwebp` 필요), `pnpm art`(교체 그림 `art/custom/` 반영, dev·build가 먼저 실행, `docs/assets.md`), `pnpm fonts`(화면 글자를 바꾼 뒤, fontTools 필요. 주석은 세지 않음), `pnpm credits`(출처 목록 `docs/credits.md`), `pnpm docs:counts`(문서 속 수량), `pnpm legends`, `pnpm screenshots`.

## 4. 검사·테스트 명령

| 명령                                | 내용                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm format:check` / `pnpm format` | Prettier 검사 / 정리(Markdown 포함)                                                        |
| `pnpm lint`                         | ESLint                                                                                     |
| `pnpm lint:css`                     | Stylelint(`stylelint-config-standard`)                                                     |
| `pnpm lint:fsd`                     | Steiger(FSD)                                                                               |
| `pnpm check`                        | **CI와 같은 검사 전부**(`scripts/check.mjs`). `pnpm check static build`처럼 단계를 고름    |
| `pnpm typecheck`                    | `tsc` JSDoc 타입 검사                                                                      |
| `pnpm test` / `pnpm test:coverage`  | 단위 테스트(자동 플레이 100판 난이도 포함) / 커버리지 기준(로직 계층 80%, 전체 기준선)     |
| `pnpm build`                        | 앱 + 백오피스(`dist/backoffice`, 따로 빌드) + Storybook(`dist/storybook`)                  |
| `pnpm size`                         | 첫 화면 JS 115 kB, CSS 12 kB, 전장 3D 310 kB·피규어 3D 275 kB, 백오피스 JS 115 kB·CSS 8 kB |
| `pnpm test:e2e`                     | 프로덕션 빌드 E2E(화면·상태별 axe·CSP·오프라인·인트로·INP·프레임·시각 회귀·스토리)         |
| `pnpm test:visual:update`           | 시각 회귀 기준 이미지를 Playwright Docker 이미지(Linux)에서 다시 만듦                      |
| `pnpm lhci` / `pnpm lhci:mobile`    | 데스크톱 / 휴대폰(느린 4G·CPU 4배) Lighthouse 기준                                         |

- CI(`.github/workflows/ci.yml`, PR·main 푸시, Ark 동기화에서도 호출)는 `pnpm check`의 단계를 부릅니다: 정적 검사(`static`, 커버리지 표를 실행 요약에 씀)와 빌드(`build`, 한 번)를 함께 돌리고, 그 빌드로 E2E 2조각(`e2e --shard`)과 Lighthouse 데스크톱·휴대폰을 함께 돌립니다. 문서만 바뀐 PR은 정적 검사만 돌립니다. 실패할 때만 리포트·차이 이미지를 7일 보관으로 올립니다.
- 시각 회귀(`e2e/visual.spec.js`, `e2e/storybook.spec.js`)는 Linux에서만 비교합니다. 기준 이미지는 `pnpm test:visual:update` 또는 CI를 「시각 회귀 기준 이미지 다시 만들기」(`gh workflow run ci.yml --ref <브랜치> -f update_snapshots=true`)로 돌린 결과물 `visual-snapshots-*`로 만듭니다.
- 백오피스 E2E: `e2e/backoffice.spec.js`가 오프라인으로 데모 입장 → 카드 수정 → 게임 반영, 숨김·초기화, 오류 초점, 메뉴 모달, 화면별 제목·axe, CSP를 봅니다.
- 오프라인 검사: `e2e/offline.spec.js`가 localhost 밖 요청을 모두 막은 채 게임 모든 주소·도감 모든 탭·카드 상세·한 판과 듀얼 끝까지·백오피스 모든 화면이 내용과 함께 뜨고 axe 통과·바깥 요청 0건인지 봅니다. 배포본은 `E2E_BASE_URL=<주소>`, 포트는 `E2E_PORT`. 실행 중 Ark·Commons 등 바깥 API를 부르지 않습니다(자료는 `sync:ark`·`illustrations`로 미리 받아 커밋).
- 서비스 워커: `pnpm build`가 `scripts/sw/build.mjs`로 `dist/sw.js`를 만들고 운영 빌드에서만 등록합니다. 한 번 방문한 뒤 인터넷 없이 열리는지는 `e2e/sw.spec.js`가 봅니다(다른 E2E는 `serviceWorkers: "block"`).
- 커밋할 때 Husky + lint-staged(`.lintstagedrc.json`)가 바뀐 파일에 ESLint·Stylelint·Prettier를 돌립니다(`prepare`가 설치, `--no-verify` 금지). PR 전에는 위 검사를 직접 돌립니다. CI·배포·동기화 상태는 명령 결과(`gh pr checks`, `gh run list`, 주소 200 확인)로 확인한 뒤에만 말합니다.
- **테스트 원칙: Testing Library.** 구현 세부가 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름으로 찾습니다. 표준과 다른 점: 프레임워크가 없어 `@testing-library/*`를 쓰지 않고 Vitest에서 직접 DOM을 다룹니다(기본 환경은 node, DOM이 필요한 테스트 파일만 맨 위에 `// @vitest-environment jsdom`)(카드 앞면의 접근 가능한 이름 등 사용자가 보는 결과를 검사). 화면 흐름은 Playwright E2E, 접근성은 axe(`@axe-core/playwright`, 스토리마다 axe를 돌려 위반이면 실패 — `e2e/storybook.spec.js`).

## 5. 코드 스타일

- 서식: Prettier(`.prettierrc.json`, Biome 없음) — 한 줄 120자(나머지는 기본값: 큰따옴표, 세미콜론). Markdown도 Prettier 검사 대상입니다(표 정렬 포함). `docs/credits.md`, 데이터 폴더, 생성 글꼴은 Prettier에서 뺍니다.
- `docs/credits.md`는 직접 고치지 않고 `pnpm credits`로 만듭니다(어긋나면 `scripts/credits.test.js` 실패).
- README·문서 속 수량은 `<!--count:figures-->475<!--/count-->`처럼 표시하고 `pnpm docs:counts`로 갱신합니다(어긋나면 `doc-counts.test.js` 실패).
- 패치(morph)가 모르는 요소·속성은 지워지므로 효과는 본문 밖 층이나 Web Animations API로 줍니다. 목록 항목은 `data-key`로 짝짓습니다.
- 난수는 `shared/lib/rng.js`의 `rollWith`, 동작 줄이기 감지는 `shared/lib/motion.js`의 `prefersReducedMotion`을 씁니다. 저장된 판·듀얼은 `migrateRun`·`isRunUsable`·`isDuelUsable`로 확인합니다.
- 버그를 고치면 고치기 전에 실패하는 테스트를 함께 넣습니다.
- 실행 소스의 설명 주석은 `docs/DEVELOPMENT.md`의 「주석」 규칙을 따릅니다(새 주석은 의미 있는 줄에만, 데이터·생성 파일은 맨 위 설명만, 기존 주석은 그대로, JSDoc 타입 태그는 지우지 않음, 주석만 고친 PR은 빌드 결과물이 그대로인지 확인).
- **타입: JSDoc + `tsc --checkJs`.** 표준과 다른 점: TypeScript 파일이 없는 순수 자바스크립트라 `tsconfig.json`이 `allowJs`·`checkJs`를 켜고 `strict`는 `false`입니다. `any`·`@ts-ignore`는 피하고, 외부 입력(저장된 판·듀얼, 기록 파일)은 `isRunUsable`·`isDuelUsable` 등으로 검사합니다.
- **접근성: WCAG 2.2·KWCAG 2.2**(`docs/accessibility.md`). 네이티브 요소 우선(`<button type="button">`, `<dialog>`), 텍스트 대비 4.5:1 이상, 키보드로 한 판 전체, 초점 표시 유지(`outline: none` 단독 금지), 조작 크기 24px 이상, 입력 레이블과 오류 연결, 전투 기록 등 바뀌는 안내는 `shared/lib/announce.js`의 `role="status"`, 화면이 바뀌면 `h1`로 초점 이동, 카드 앞면의 접근 가능한 이름. 자동 검사는 axe(Playwright E2E, Storybook addon-a11y)와 Lighthouse 접근성 100점(데스크톱·휴대폰)입니다(JSX가 없어 eslint-plugin-jsx-a11y는 쓰지 않음).

## 6. Git·PR

- **흐름: GitHub Flow.** `main`에 직접 커밋·푸시하지 않습니다. 최신 `main`에서 브랜치를 만들어 PR로만 병합합니다. PR은 목적 하나로 작게, 본문에 무엇·왜·검사 결과를 적습니다. `sync/ark`는 동기화 워크플로 전용입니다.
- **브랜치 이름:** `feat/…`, `fix/…`, `refactor/…`, `docs/…`, `test/…`, `chore/…`, `release/…`(예: `feat/code-split`, `chore/sync-pr`).
- **커밋 메시지: Conventional Commits.** `<타입>: <한국어 요약>`, 타입은 `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `style`, `chore`, `ci`, `build`. 호환이 깨지면 본문에 `BREAKING CHANGE:`. 실제 예: `perf: 화면별 코드 분할(첫 화면 JS 113.5 → 89.7 kB), 문서 수량 자동 갱신, 자동 동기화의 변경 기록`, `ci: Ark 동기화를 PR로 남기고 검사 통과 뒤 합치기`.
  - 표준과 다른 점: 버전을 고정했으므로 제목에 `(x.y.z)`를 붙이지 않습니다. 예전에는 `security:`·`a11y:` 타입도 썼지만 새 커밋은 표준 타입을 씁니다.
- **기여자는 ryushin01만 남깁니다(2026-11-21 사용자 결정).** 커밋 작성자는 늘 `ryushin0 <141554987+ryushin01@users.noreply.github.com>`입니다. 이 저장소는 백엔드 코드가 없으므로 `Co-Authored-By` 줄을 넣지 않습니다(백엔드 저장소만 `Co-Authored-By: <실제로 작업한 모델> <noreply@anthropic.com>`(모델 이름은 고정하지 않고 그 커밋을 만든 모델로 적음, 예: `Claude Fable 5.2`)). PR 본문 끝에는 `🤖 Generated with [Claude Code](https://claude.com/claude-code)`를 적습니다.
  - GitHub Actions가 커밋하는 워크플로는 작성자를 ryushin01로 설정합니다(`github-actions[bot]` 금지): `sync-ark.yml`의 `git config user.name/user.email`.
  - Dependabot PR은 그대로 병합하지 않고, 같은 변경을 ryushin01 커밋으로 다시 만들어 PR로 병합합니다.
- **버전: v1.2.3으로 고정(2026-11-15부터, Semantic Versioning 예외).**
  - 기능을 바꿔도 `package.json`의 `version`과 README 배지(`version-1.2.3`)를 올리지 않습니다. `scripts/version.test.js`가 다른 값을 막습니다.
  - 릴리스 태그·GitHub 릴리스를 새로 만들지 않습니다(마지막 릴리스 `v1.2.3`).
  - 프로필 저장소 `ryushin01/ryushin01`의 `scripts/versions.mjs`도 `FIXED`로 ZERO를 v1.2.3에 고정합니다. 이 값을 바꾸지 않습니다.
- **변경 기록: Keep a Changelog를 따르되 날짜 제목.** `CHANGELOG.md`에 최신 항목을 위에 둡니다. 표준과 다른 점: 버전 고정 때문에 `## x.y.z - YYYY-MM-DD` 대신 날짜 제목(`## 2026-11-20`)으로 적고, 추가·변경·수정·제거 소제목 없이 목록으로 적으며, `[Unreleased]` 절은 쓰지 않습니다. Ark 동기화는 `scripts/changelog-sync.mjs`가 오늘 날짜 항목에 한 줄을 더합니다.
- 병합은 squash(제목 끝 `(#번호)`). **CI가 통과하면 바로 병합**하고 CodeRabbit 리뷰는 기다리지 않습니다(이미 달린 맞는 지적은 반영).
- 공개 저장소라 Actions가 돕니다. Actions가 막히면 CI와 같은 검사를 로컬에서 돌려 대신합니다.

## 7. 배포·릴리스

- Cloudflare Pages 프로젝트 `zero-ryushin01`(https://zero-ryushin01.pages.dev/). `.github/workflows/deploy.yml`이 main 푸시 때 `pnpm build` 뒤 `wrangler pages deploy dist`로 올리고 운영 주소(`/`, `/backoffice/`, `/storybook/index.html`, `/sw.js`)가 열리는지 확인합니다(시크릿 `CLOUDFLARE_API_TOKEN`·`CLOUDFLARE_ACCOUNT_ID`). PR 미리보기는 만들지 않습니다. 2026-12-05 Vercel(`zero-myth`)에서 옮김.
- 응답 헤더는 `public/_headers`(빌드하면 `dist/_headers`)에 둡니다. Pages는 `/storybook/`·`/backoffice/`의 `index.html`을 알아서 돌려주므로 리디렉션 규칙은 두지 않습니다(넣으면 `index.html`을 떼는 Pages 동작과 맞물려 무한 반복).
- 데모 모드: 별도 플래그 없이 늘 브라우저 저장소만 씁니다. 백오피스도 서버·DB·비밀값 없이 `zero:balance`에만 씁니다.
- `sync-ark.yml`: 매일 한국 시각 새벽 4시(또는 `gh workflow run sync-ark.yml`, `repository_dispatch: ark-updated`) Ark를 받아 바뀌면 `sync/ark` PR을 열고, CI 전체를 통과하면 검사한 커밋을 main에 fast-forward로 올리고 `deploy.yml`을 불러 운영에 배포합니다. 실패하면 PR을 열어 둡니다. macOS 실행기를 받지 못해 멈추면 `sync-ark-retry.yml`이 Intel 실행기로 두 번까지 다시 돌립니다.
- 배포 뒤 `gh run list -w deploy.yml`로 병합 커밋의 배포(주소 확인 단계 포함)가 성공했는지, 백오피스 데모 입장이 되는지 확인합니다.
- 릴리스는 만들지 않습니다(버전 고정). 백업 `bash ~/Documents/Archive/Backup/backup.sh`는 태그가 아니라 기본 브랜치 최신 커밋을 `<커밋 시각>_<짧은 해시>` 폴더로 받습니다.
- 보관함 계획 문서: `~/Documents/Obsidian Vault/01_Projects/ZERO/ZERO v1.0.0 고도화 계획.md`. 진행 기록을 날짜와 함께 남깁니다.
- 소개가 크게 바뀌면 프로필 저장소 README 프로젝트 표(내용·기술·확인 칸)를 고칩니다(버전 칸은 v1.2.3 고정).

## 8. 보안·주의사항

- 비밀값·`.env`(`.env.local` 포함)를 커밋하지 않습니다. 유료 API 키를 쓰지 않습니다.
- **먼저 묻기:** 새 런타임 의존성(프레임워크 포함) 추가, 빌드·배포 설정(`vite.config.js`, `public/_headers`, 워크플로) 변경.
- **절대 금지:** 비밀값을 `VITE_*` 변수에 넣기(`VITE_SENTRY_DSN`처럼 공개돼도 되는 값만), `.env` 커밋, `eslint-disable`·`--no-verify`로 검사 우회, `main` 직접 푸시.
- 보안 헤더와 앱 문서 CSP(`public/_headers`)를 유지합니다. CSP를 바꾸면 `e2e/security.spec.js`로 확인합니다.
- Sentry에는 오류 내용만 보내고 사용자 정보·쿠키·쿼리·브레드크럼·콜백 인수는 모으지 않습니다.
- **그림 저작권:** 카드·괴물·전장·무구 그림은 Wikimedia Commons의 퍼블릭 도메인·CC0·CC 자료만 씁니다. 저작권이 남은 그림(작가 사후 70년이 지나지 않은 것, Pinterest 등에 다시 올라온 것)은 쓰지 않습니다. 히든 카드 유신 그림(`public/art/hidden/`)은 그린 분의 허락을 받은 파일을 그대로 씁니다.
- 화면에는 출처를 적지 않고 README 출처 표로 가는 링크(`CREDITS_URL`) 하나만 둡니다. 전체 목록은 `docs/credits.md`.
- 마루 부리는 OFL 예약 이름 때문에 줄인 파일 이름을 `ZeroSerif`로 바꿉니다.
- Ark 데이터는 손대지 않고 그대로 가져옵니다. 새 짝에 효과가 없거나 새 계열에 신화권이 없으면 동기화가 멈추므로 규칙을 더하는 PR을 따로 올립니다.
- 하위 의존성 취약점은 `pnpm-workspace.yaml`의 `overrides`로 올립니다.

## 9. 공통 규칙

규칙은 3계층입니다. 1층 전역(`~/.claude/CLAUDE.md`, OpenCode는 `~/.config/opencode/AGENTS.md`로 같은 파일) → 2층 ryushin01 공통(`~/Documents/GitHub/CLAUDE.md`, Claude Code만 읽음) → 3층 이 파일. 충돌하면 이 파일이 우선합니다(예: 버전 고정). 2층을 읽지 못하는 도구를 위해 핵심을 아래에 요약합니다.

- 답변·커밋·PR·문서·코드 주석은 한국어로 씁니다.
- 묻지 않고 끝까지 진행하고 결과를 한 번에 보고합니다. 비용이 드는 일, 새 비밀값, 디자인 결정, 되돌리기 어려운 일, 다른 조직 저장소에 공개로 글 올리기는 진행 전에 보고하고 결정을 받습니다.
- 사용자의 진행 중인 작업(커밋하지 않은 변경, 원격에 없는 브랜치)을 건드리지 말고 `git worktree add /tmp/<이름> -b <브랜치> origin/main`에서 작업한 뒤 worktree를 지웁니다.
- 다른 세션에 공지할 때는 Paseo ryushin01 그룹 세션에만 보냅니다.

## 10. 결정·WBS

- 질문·답·결정 전문은 [`docs/DECISIONS.md`](docs/DECISIONS.md)에 남기고, 핵심 결정만 아래에 한 줄로 더합니다.
- 작업 분해는 파트별 [`docs/wbs/`](docs/wbs/README.md)에 씁니다.

### 결정

- 아직 없음
