# 아키텍처

프레임워크 없이 순수 자바스크립트로 만든 정적 웹 덱빌딩 게임입니다. 서버·계정·DB가 없습니다. 선택 이유는 [ADR-001](adr/001-프레임워크-없는-순수-자바스크립트.md), 자세한 규칙은 [개발 가이드](development.md)에 있습니다.

## 화면 축

| 축            | 주소                        | 설명                                                                              |
| ------------- | --------------------------- | --------------------------------------------------------------------------------- |
| 웹 게임       | `/`(해시 주소 `#/codex` 등) | 로그인 없음. 진행 상황은 `localStorage`                                           |
| 운영 백오피스 | `/backoffice/`              | 「관리자로 둘러보기」로 데모 입장. 카드·무구 등 밸런스를 브라우저 저장소에서 고침 |
| Storybook     | `/storybook/index.html`     | 부품 스토리와 axe 검사                                                            |

## 계층(Feature-Sliced Design v2.1)

`app` → `pages` → `widgets` → `features` → `entities` → `shared` 순서로 위 층만 아래 층을 가져옵니다. 슬라이스는 공개 API(`index.js`)로만 가져오고, 엔티티끼리는 `@x`로만 읽습니다. 별칭 `#app/*` 등은 `package.json`의 `imports`입니다. `pnpm lint:fsd`(Steiger)가 `src`와 `backoffice/src`를 검사합니다.

- `src/pages`: 타이틀, 새 판, 한 판(`run`), 듀얼, 도감, 안내, 404
- `src/widgets`: 인트로, 헤더, 카드 상세, 덱 보기, 전장 3D 배경(`battle-stage`)
- `src/features/run`: 전투·판 흐름(상태를 복사해 새 상태를 돌려주는 순수 함수)
- `src/entities`: 카드, 무구, 유물, 괴물, 전장, 짝, 계열, 인물, 지도
- `src/shared`: 설정, 유틸리티(`dom.js`·`morph.js`·`rng.js` 등), 공용 UI(대화상자, 제목으로 초점 옮기기, 그림)
- `backoffice/src`: 따로 FSD 뿌리(별칭 `#bo/*`). 게임 엔티티를 읽기만 합니다.

## 실행 구조

- 화면은 `h()`로 DOM을 만드는 `view(ctx)`, 다시 그리기는 `morph.js`(기존 DOM을 새 모양으로 패치), 이벤트는 `document`의 `data-action` 위임, 화면 이동은 해시 주소, 상태는 `app/model/store.js` 하나입니다.
- 주소가 바뀌어 다른 화면으로 넘어갈 때는 View Transitions API로 겹쳐 바꾸고(`app/render/app.js`의 `renderRoute`), 상태가 바뀌어 넘어가는 화면과 움직임을 끈 환경은 바로 그립니다. 흐름은 [시퀀스 다이어그램](sequence-diagrams.md#3-화면-이동과-그리기)에 있습니다.
- 첫 화면 묶음은 화면별 코드 분할로 작게 두고(`size` 예산 115 kB), 3D 전장(Babylon.js)과 Ark 소장 자료(`art.json`)는 필요할 때 `import()`로 받습니다.
- 밸런스: 저장소 `src/shared/config/balance.json` 위에 브라우저 저장소 `zero:balance`를 덮어, 엔티티가 처음 읽힐 때 카드·무구·괴물·전장 수치에 씁니다. 백오피스에서 내보낸 JSON을 `balance.json`에 넣어 PR로 병합하면 운영에 반영됩니다.
- 신화 데이터는 Ark 저장소에서 `pnpm sync:ark`로 가져와 커밋합니다(실행 중에는 바깥 API를 부르지 않음). 바깥과 주고받는 것은 [연동](INTEGRATION.md)에 모았습니다.
- 색·글자·간격 토큰과 공용 부품은 [디자인 시스템](DESIGN_SYSTEM.md)에 있습니다.

## 빌드와 배포

`pnpm build` = 게임 + 백오피스(따로 빌드해 공유 묶음을 만들지 않음) + Storybook → `dist`. PostCSS(`postcss-preset-env`, `package.json`의 browserslist)가 CSS 하위 호환을 맞춥니다. `deploy.yml`이 Cloudflare Pages에 올립니다([DEPLOYMENT](../DEPLOYMENT.md)).

서비스 워커(`dist/sw.js`)는 빌드 뒤 `scripts/sw/build.mjs`가 만듭니다. 한 번 방문하면 문서·모든 화면의 묶음·첫 화면 글꼴을 받아 두어 인터넷 없이도 열립니다(자세한 내용은 `DEPLOYMENT.md`의 「서비스 워커」).

## 검사

`pnpm check`(`scripts/check.mjs`)가 CI와 같은 검사를 돌립니다: format, ESLint, Stylelint(`lint:css`), Steiger, `tsc --checkJs`, 커버리지 단위 테스트, 빌드와 size-limit, Playwright E2E(axe·CSP·오프라인·시각 회귀), Lighthouse 데스크톱·휴대폰. 커밋 전에는 Husky + lint-staged가 바뀐 파일에 ESLint·Stylelint·Prettier를 돌립니다.
