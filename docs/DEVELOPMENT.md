# 개발 가이드

## 순수 자바스크립트로 만든 방식

프레임워크 없이 브라우저 표준만 씁니다. Vite는 개발 서버와 번들링에만 쓰고, 실행되는 코드는 모두 직접 작성한 ES 모듈입니다.

| 문제             | 쓰는 방식                                                                                                                                                                                                                                                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 화면 그리기      | `shared/lib/dom.js`의 `h()`로 DOM을 만들고, 화면마다 `view(ctx)`가 새 DOM을 돌려줍니다.                                                                                                                                                                                                                                                                    |
| 다시 그리기      | `shared/lib/morph.js`가 기존 DOM을 새 DOM 모양으로 고칩니다. 같은 요소를 남기므로 초점, 스크롤, CSS 전환이 이어집니다. `data-key`로 목록 항목을 짝짓고, 짝이 없는 노드를 먼저 지운 뒤 순서가 실제로 바뀐 노드만 옮깁니다. (노드를 옮기면 CSS 애니메이션이 처음부터 다시 돕니다)                                                                            |
| 이벤트           | 요소마다 리스너를 붙이지 않고 `document`에서 `data-action`을 읽어 화면의 `actions`로 보냅니다. 패치 뒤에도 낡은 클로저가 남지 않습니다.                                                                                                                                                                                                                    |
| 화면 이동        | 해시 주소(`#/codex`)로 고릅니다(정적 호스팅 어디서나 새로 고침·뒤로 가기가 됨). 주소가 바뀌어 넘어갈 때는 View Transitions API(`document.startViewTransition`)로 0.18초 겹쳐 바꾸고, 움직임을 껐거나 동작 줄이기·미지원 브라우저면 바로 그립니다. 상태가 바뀌어 넘어가는 화면(지도 → 전투)은 늘 바로(동기로) 그려, 그 뒤의 초점 옮기기가 새 화면을 봅니다. |
| 상태             | `app/model/store.js` 하나. 진행 중인 판(`run`)은 바뀔 때마다 `localStorage`에 저장합니다. 여러 값을 함께 바꿀 때는 `ctx.batch()`로 묶어 한 번만 다시 그리고, 다른 탭이 판·기록·설정·듀얼을 바꾸면 `storage` 이벤트로 받아 같은 값으로 다시 그립니다.                                                                                                       |
| 대화상자         | 네이티브 `<dialog>`와 `showModal()`. 닫으면 연 요소로 초점을 돌려줍니다.                                                                                                                                                                                                                                                                                   |
| 화면 낭독기 알림 | `shared/lib/announce.js`의 공용 `role="status"` 영역. 카드를 내거나 턴을 넘길 때 전투 기록을 읽어 줍니다.                                                                                                                                                                                                                                                  |

화면이 바뀌면(주소나 판의 단계가 바뀌면) 새로 그리고 제목(`h1`)으로 초점을 옮깁니다. 같은 화면 안의 변화는 패치만 합니다. 화면은 `afterRender`로 그린 뒤의 일을 할 수 있습니다. 전투 화면은 이 자리에서 지난 체력과 비교해 떠오르는 숫자와 흔들림을 줍니다(`pages/run/ui/battle-fx.js`). 패치가 모르는 요소와 속성은 지워지므로, 숫자는 본문 밖의 효과 층에 그리고 흔들림은 Web Animations API로 줍니다.

도감의 카드 목록(<!--count:figures-->475<!--/count-->장)은 `data-morph="skip"`인 빈 목록으로 그린 뒤 `afterRender`가 한 번 채우고, 검색어·거르기가 바뀌면 카드마다 `hidden`만 바꿉니다. 글자 하나마다 카드 DOM을 새로 만들면 느린 휴대폰에서 입력이 끊기기 때문입니다(CPU 4배 느리게 107 ms → 9 ms).

카드 상세에서만 쓰는 Ark 소장 자료(`art.json`)는 첫 화면 묶음에 넣지 않고 `loadArkArt()`로 따로 받습니다. `main.js`가 페이지를 다 받고 한가할 때 미리 받아 두고, 그 전에 상세를 열면 빈 자리를 두었다가 받은 뒤 채웁니다.

## 화면별 코드 분할

처음 화면(`pages/title`)만 첫 화면 묶음에 넣고, 나머지 화면은 그 화면에 처음 들어갈 때 받습니다(`app/render/app.js`의 `PAGE_LOADERS`). 새 기록·판(전투 엔진과 지도·보상 등)·도감·도움말·듀얼·찾을 수 없음이 각자의 묶음이고, 카드 상세와 덱 보기도 처음 열 때 받습니다.

- 받는 동안에는 본문에 `aria-busy="true"`를 걸고 지금 화면을 그대로 둡니다. 다 받으면 다시 그립니다. 주소로 바로 들어오면 머리글만 먼저 보이고 본문이 이어서 그려집니다.
- 첫 화면 뒤 한가할 때 자주 가는 화면(새 기록·판·도감)을 미리 받아 두어, 처음 들어갈 때도 바로 그립니다.
- 묶음을 받지 못하면(새 배포로 옛 묶음이 사라진 탭 등) 한 번만 새로 고칩니다(`vite:preloadError`). 같은 탭에서 연달아 실패하면 화면 낭독기 알림으로 새로 고쳐 달라고 알립니다.
- 크기 예산(`.size-limit.js`)은 빌드 매니페스트(`dist/.vite/manifest.json`)에서 진입 묶음과 그것이 정적으로 가져오는 묶음을 모두 더해 잽니다. 첫 화면이 한 파일이 아니기 때문입니다. 2026-11-20 분할로 첫 화면 JS 113.5 → 89.7 kB, CSS 11.7 → 8.2 kB(gzip)가 되었습니다.

## 그림

카드·괴물·전장·무구 그림은 그 신화를 그린 옛 회화·판화·삽화와 박물관 소장품입니다. 모두 Wikimedia Commons의 퍼블릭 도메인·CC0·CC 라이선스 자료이고, 저작권이 남은 그림(작가 사후 70년이 지나지 않은 그림, Pinterest 같은 곳에 다시 올라온 그림)은 쓰지 않습니다.

- 고른 그림: `scripts/illustrations/picks.json`에 대상 키(`figure:<slug>`, `enemy:<id>`, `field:<id>`, `arm:<id>`, `card:<id>`)마다 Commons 파일 이름과 초점(`pos`)을 적습니다. 초점은 얼굴이나 눈길이 모이는 곳으로, 카드처럼 잘라 보여 줄 때 `object-position`이 됩니다.
- 받기: `pnpm illustrations`가 그림을 받아 `public/illust/l/`(긴 변 800px)과 `public/illust/s/`(너비 480px)에 WebP로 줄이고(원본보다 늘리지 않음, 투명한 부분은 종이색으로 채움), 화면이 읽는 목록(`src/shared/ui/artwork/artworks.json`, 너비·높이·초점)과 출처(`scripts/illustrations/credits.json`, `docs/credits.md`)를 다시 씁니다. 이미 받은 그림은 건너뛰고, `--force`면 모두 다시 받습니다. macOS `sips`와 `cwebp`(brew install webp)가 필요합니다.
- 초점: `pos`가 없는 그림은 `pnpm illustrations`가 macOS Vision(`scripts/illustrations/focus.swift`)으로 가장 큰 얼굴, 없으면 가장 두드러진 영역의 위쪽 1/3을 찾아 `picks.json`에 적습니다. 손으로 맞춘 기존 초점과 1~2%p 안쪽으로 같게 나옵니다. macOS가 아니면 기본 초점(50% 30%)을 씁니다.
- 쓰기: 엔티티의 `cardArt`·`enemyArt`·`battlefieldArt`·`armamentArt`가 img 속성(`src`, `srcset`, `sizes`, 크기, 초점, 지연 받기)을 줍니다. 화면에서는 `h("img", { ...cardArt(card, { sizes: "220px" }), alt: "" })`처럼 펼쳐 씁니다. 첫 화면에 바로 보이는 그림은 `eager: true`로 받습니다.
- 새 신·무구: `pnpm sync:ark`가 그림이 아직 없는 신(첫 번째 자료)과 무구(유물의 자료)에 Ark 자료의 Commons 그림을 `picks.json`에 더하고, `pnpm illustrations`가 받아 초점까지 찾습니다. 이미 고른 그림은 건드리지 않으므로, 더 나은 그림을 찾으면 `picks.json`을 고치고 `--only`로 다시 받습니다. 그림이 없는 동안 카드는 서가 그림을, 무구는 첫 번째 주인의 카드 그림을 씁니다.
- 히든 카드 유신의 그림은 그린 분의 허락을 받아 실은 파일(`public/art/hidden/`)을 그대로 씁니다.

## 기록과 오늘의 신화

- `features/run/model/records.js`의 `recordRun`이 run이 바뀔 때마다 덱의 신을 서가 복원 목록(`records.seen`)에 더하고, 끝난 판을 한 번만 셉니다. 저장소(`app/model/store.js`)는 그 결과를 `zero:records`에 씁니다.
- `features/run/model/daily.js`는 한국 시간 날짜(`2026-11-10`)를 FNV-1a로 시드로 바꿉니다. `#/new/daily`는 이 시드로 길잡이 후보를 고르고, run에 `daily` 날짜를 남겨 그날의 가장 좋은 결과를 기록합니다.
- 끝난 판은 최근 10개를 `records.history`에 남기고(`HISTORY_LIMIT`), 자유 도전에서 이기면 다음 망각 단계를 `records.oblivion`에 엽니다. 옛 기록은 `normalizeRecords`가 모양을 맞추고 어긋난 지난 판은 걸러 냅니다.
- 기록 파일: `recordsFile`이 기록과 설정을 `{ kind: "zero-records", version: 1, savedAt, records, settings }`로 묶고(진행 중인 판은 빼고), `readRecordsFile`이 이 형식만 읽어 `normalizeRecords`로 맞춥니다. 도움말의 ‘설정’이 파일로 내려받고(`Blob` + `a[download]`), 보이지 않는 파일 입력을 버튼으로 열어 불러옵니다.
- 웹 앱 설치: `public/manifest.webmanifest`. iOS에서는 홈 화면 앱이 Safari와 저장소를 따로 쓰므로 설치하면 기록이 비어 보입니다. 도움말의 ‘설정’이 설치 전에 판을 끝내고 기록 파일로 옮기라고 안내합니다(기록 파일에는 진행 중인 판이 들지 않음).

## 운영 백오피스

`backoffice/`는 같은 배포의 `/backoffice/`에 놓이는 운영 화면입니다. 게임과 같은 방식(`h()`·morph·`data-action` 위임·해시 주소·네이티브 `<dialog>`)으로 만들고, 게임의 엔티티(카드·무구·괴물·전장)와 판 함수(오늘의 신화 시드·길잡이 후보·전장·보스)를 읽기만 합니다.

- **구조:** `backoffice/src`가 따로 FSD 뿌리(app·pages·widgets·features·entities·shared)이고 별칭은 `#bo/*`입니다. `pnpm lint:fsd`가 `src`와 함께 검사합니다. 게임 듀얼 화면의 모델은 `backoffice/src/shared/game`에서만 가져옵니다(화면·CSS·전장 3D 묶음을 끌어오지 않으려고).
- **빌드:** `backoffice/vite.config.js`로 따로 빌드해 `dist/backoffice`에 둡니다(`pnpm build`가 게임 다음에 부름). 한 번에 빌드하면 둘이 함께 쓰는 모듈이 공용 묶음이 되어 게임 첫 화면이 커집니다. 그림(`/illust`)은 게임 빌드가 넣은 것을 같은 출처에서 씁니다. 개발 서버는 `pnpm dev` 하나로 `/backoffice/`까지 띄웁니다.
- **편집 → 게임 반영:** 고친 값은 밸런스 패치(`src/shared/lib/balance/index.js`의 모양, `kind: "zero-balance"`)입니다. 게임은 엔티티를 처음 읽을 때 저장소 파일 `src/shared/config/balance.json` 위에 브라우저 저장소 `zero:balance`를 필드 단위로 덮어 씁니다. 카드는 비용·희귀도·효과·출시, 무구는 에너지·쉬는 턴·효과·출시, 괴물은 체력, 전장은 효과 수치·판에 나옴, 보스는 장마다 후보, 오늘의 신화는 날짜별 시드입니다. 숨긴 카드·무구는 보상·도감·듀얼 덱에서 빠지지만 목록(`getCard`)에는 남아 이미 든 판을 이어 합니다. 망가진 값은 버리고(검사 `parseBalance`) 원래 수치로 돌아갑니다. `shared/lib/balance`는 공용 `index.js`로 다시 내보내지 않고 바로 가져옵니다(다시 내보내면 첫 화면 묶음이 잘게 나뉨).
- **운영 반영:** 백오피스 「데이터」의 내보내기 JSON(저장소 파일과 같은 모양)을 `src/shared/config/balance.json`에 넣어 PR로 병합하면 배포와 함께 모두에게 반영됩니다. 서버·DB·비밀값은 없습니다(브라우저 저장소 열쇠는 [연동](INTEGRATION.md#백오피스와-게임)). 여러 운영자가 실시간으로 함께 고쳐야 한다면 서버리스 함수와 무료 DB가 필요하므로 따로 결정합니다.
- **지표:** 카드별 선택률·승률·판정은 데모 시드(카드 아이디의 시드 + 비용당 효과의 몫)로 만든 값입니다. 그 옆에 이 브라우저의 실제 기록을 함께 보입니다: 게임이 판이 끝날 때 기록(`zero:records`의 `cards`)에 카드마다 보상에 제시된 횟수·고른 횟수·마지막 덱에 든 판 수·이긴 판 수를 쌓고(`features/run/model/records.js`), 백오피스가 그것을 읽습니다(`realMetric`). 어느 쪽이 데모 값인지 화면 첫머리에 밝힙니다.
- **디자인:** Studio Wøy 레퍼런스의 40px 액자 띠, Questrial 큰 제목과 옅은 그림자(7px 7px 16px), 겹친 작품 블록, 덮개가 덮었다 걷히는 블록 열기(0.5 s × 2, easeInOutQuint), 0.9 s로 밀려 드는 메뉴를 CSS로 옮겼습니다(`backoffice/src/app/styles`). 동작 줄이기에서는 움직임을 끕니다. 레퍼런스의 옅은 회색 글자(대비 약 3.5:1)는 같은 회색 계열 `#575757`(5.4:1)로 진하게 했습니다.

## 계층 (Feature-Sliced Design v2.1)

| 계층       | 슬라이스                                                                                | 하는 일                                                                                     |
| ---------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `app`      | `entrypoint`, `model`, `routing`, `render`, `styles`, `monitoring`                      | 글꼴과 전역 스타일, 상태 저장소, 라우터, 렌더 루프와 이벤트 위임, 오류 수집                 |
| `pages`    | `title`, `new-run`, `run`, `duel`, `skirmish`, `codex`, `guide`, `not-found`            | 화면. `run`은 판의 단계(지도·전투·보상·쉼터·성소·사건·고르기·결과)마다 보기를 고릅니다.     |
| `widgets`  | `site-header`, `card-detail`, `deck-view`, `battle-stage`, `intro`                      | 여러 화면이 함께 쓰는 덩어리(전장 3D 배경, 입장 인트로 포함)                                |
| `features` | `run`                                                                                   | 전투 엔진과 한 판의 흐름. 모든 함수는 상태를 복사해 새 상태를 돌려주는 순수 함수입니다.     |
| `entities` | `figure`, `card`, `armament`, `bond`, `faction`, `battlefield`, `enemy`, `relic`, `map` | Ark 데이터, 카드·무구 생성 규칙과 카드 앞면, 탈것·동반자, 세력, 전장, 괴물, 보물, 지도 생성 |
| `shared`   | `lib`, `ui`, `config`                                                                   | DOM 도구, 시드 난수, 조사 붙이기, 저장소, 대화상자, Ark 주소                                |

- 슬라이스는 공개 API(`index.js`)로만 가져옵니다. 엔티티끼리는 교차 공개 API(`@x`)로만 읽습니다: 카드·무구가 신화 데이터를(`figure/@x/card.js`, `figure/@x/armament.js`), 무구가 카드의 계열과 효과 문장을(`card/@x/armament.js`) 읽습니다.
- `package.json`의 `imports`(`#entities/*` 등)를 별칭으로 쓰고, Steiger가 같은 경로를 읽도록 `tsconfig.json`의 `paths`에도 적었습니다.
- 타입은 JSDoc으로 적고 `pnpm typecheck`(`tsc --checkJs`)로 검사합니다.

## Ark 데이터 동기화

ZERO의 신화 데이터는 Ark를 그대로 따릅니다. `pnpm sync:ark`는 옆 폴더의 Ark 저장소(`ARK_DIR`, 기본 `../Ark`)에서 목업 데이터를 읽어, 손대지 않고 게임이 읽는 파일로 씁니다.

| Ark                                               | ZERO                                                              | 쓰는 곳                                                |
| ------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------ |
| 신화 계열(`pantheon`)                             | `figure/data/pantheons.json`                                      | 세력, 길잡이, 도감                                     |
| 신·영웅·몬스터·그 밖의 존재(`figure`)             | `figure/data/figures.json`, 소개는 `figure/data/summaries.json`   | 모두 카드. 소개는 카드 상세에서만 따로 받음            |
| 신마다 첫 번째 자료(`exhibit`)                    | `figure/data/art.json`, `public/art/*.jpg`(sips로 긴 변 420px)    | 카드 상세의 Ark 소장 자료(따로 받음)                   |
| 유물(`relic`)                                     | `armament/data/relics.json`, 이야기는 `armament/data/lore.json`   | 무구. 이야기(유래·힘·대가·출전)는 도감에서만 따로 받음 |
| 탈것·동반자 짝(`figure/model/bonds`)              | `bond/data/bonds.json`                                            | 장착의 결속                                            |
| 계보(`genealogy`), 현대 작품(`work`, 공개된 것만) | `figure/data/genealogy.json`, `figure/data/works.json`            | 도감의 계보 탭, 카드 상세의 가족·현대 작품(따로 받음)  |
| 자료 그림의 Commons 원본                          | `scripts/illustrations/picks.json` (그림이 없는 신·무구에만 더함) | `pnpm illustrations`가 받아 카드·무구 그림으로         |

- Ark의 TypeScript 목업을 Node의 타입 지우기로 그대로 가져옵니다. 결과물을 커밋하므로 Ark 저장소가 없어도 빌드됩니다.
- 긴 글(신 소개 약 150 KB, 유물 이야기 약 100 KB, 계보 약 60 KB)은 첫 화면 묶음에 넣지 않고 따로 받는 파일에 둡니다(`shared/lib/defer/lazy.js`). 첫 화면 뒤 한가할 때 신 소개를 미리 받고, 받기 전에 열면 빈 자리를 두었다가 채웁니다.
- 게임 규칙은 ZERO에 둡니다. 카드 수치는 관장 영역(`card/model/aspects.js`), 무구 수치는 유물의 생김새와 주인의 관장 영역(`armament/model/forge.js`, [카드 규칙](card-rules.md#ark-유물에서-온-무구)), 짝의 효과는 `bond/model/bonds.js`의 `BOND_RULES`가 정합니다.
- Ark 유물 가운데 ZERO가 먼저 만든 무구와 같은 것(`ARK_ALIASES`)은 ZERO의 무구를 쓰고, ZERO의 보물과 같은 것(`ARK_TREASURES`)은 무구로 넣지 않습니다(`armament/model/ark.js`).
- README와 문서 속 수량(인물·계열·무구·그림 수)은 숫자 자리를 `<!--count:figures-->475<!--/count-->`처럼 표시해 두어, `pnpm docs:counts`(`scripts/doc-counts.mjs`)가 데이터에서 다시 씁니다. `pnpm sync:ark`와 `pnpm illustrations`도 끝에서 부르고, 어긋나면 `doc-counts.test.js`가 실패합니다. 새로 수량을 적을 때도 표시를 달아 둡니다.
- 끝에서 전설 확장 실행 파일과 출처 목록(`docs/credits.md`)도 다시 만들고, 바뀐 내용(새 계열·인물·유물·짝, 새 그림 후보)을 요약해 출력합니다(`SYNC_SUMMARY`로 파일에도 씀).

### 자동 동기화 (GitHub Actions)

`.github/workflows/sync-ark.yml`이 매일 한국 시각 새벽 4시에 Ark의 main을 받아 맞춥니다(바로 돌리려면 `gh workflow run sync-ark.yml`). 가져오기 → CI 전체 검사 → main에 fast-forward → 배포 순서이고, 흐름 그림과 멈추는 경우(실패하는 테스트별 고치는 곳)는 [연동](INTEGRATION.md#흐름)에 있습니다.

- 가져오기는 macOS 러너에서 돕니다(그림 줄이기 `sips`, Vision 초점). 바뀐 것이 있으면 새 그림을 받고, 화면 글자가 늘었으면 글꼴을 다시 만들어 `sync/ark`에 커밋하고 PR을 엽니다(이미 열려 있으면 고침).
- 바뀐 내용은 커밋 메시지와 실행 요약에 남고, 새로 들어온 것은 CHANGELOG의 오늘 날짜 항목에 한 줄로 적습니다(`scripts/changelog-sync.mjs`).
- 검사한 그 커밋을 그대로 올리므로 작성자(ryushin0)가 남습니다. 하나라도 실패하면 PR을 열어 두고 GitHub가 실패 알림을 보냅니다. 규칙을 더하는 PR을 따로 합치면 다음 동기화가 이어서 맞춥니다.

## 출처

화면에는 그림·글꼴·참고 자료의 출처를 적지 않습니다. 카드 상세와 도감, 안내에는 README의 출처 표로 가는 링크(`CREDITS_URL`) 하나만 둡니다.

- README의 `## 출처`: 글꼴, 자료 묶음별 저작자·사용 허락·원본을 한 표로 적습니다.
- `docs/credits.md`: 그림 한 점, 참고한 글 하나까지 적은 전체 목록입니다. `pnpm credits`가 `art.json`, 무구의 `sources`, Ark 유물의 출전(`lore.json`), 전장의 `source`에서 만듭니다. 직접 고치지 않으며 Prettier에서도 뺍니다.
- 데이터를 바꾸고 목록을 다시 만들지 않으면 `scripts/credits.test.js`가 실패합니다.

## 글꼴

영문·숫자는 Alegreya SC(`@fontsource/alegreya-sc`), 한글은 마루 부리를 씁니다. 제목·본문·카드 이름이 모두 같은 짝이고(`tokens.css`의 `--font-display`), 받기 전에는 올드스타일 세리프와 운영체제 명조로 잇습니다. 예전의 이름 전용 글꼴(나눔명조 800, ZeroNames)은 마루 부리로 바꾸며 없앴습니다.

첫 화면 제목·표어에 쓰는 Alegreya SC 400·700은 `index.html`에서 `preload`로 CSS보다 먼저 받습니다(Vite가 CSS와 같은 해시 파일 이름으로 바꿔 씀). 늦게 오면 대체 글꼴로 그린 제목이 다시 배치되어, 휴대폰 첫 화면 CLS가 0.19였습니다.

- 마루 부리는 저장소에 넣어 제공합니다. 원본(300·400·600·700)과 라이선스는 `scripts/fonts/maruburi/`, 설정은 `scripts/fonts/config.json`에 있습니다. 네이버 나눔글꼴 라이선스(OFL)의 예약 이름 때문에 줄인 파일은 글꼴 이름을 `ZeroSerif`로 바꿉니다(`scripts/fonts/rename-font.py`, fontTools 필요).
- `pnpm fonts`가 `src/app/styles/fonts/`에 두 가지를 만듭니다.
  - `zero-serif.css`, `zero-serif/zero-serif-<굵기>-ui.woff2`: 소스의 문자열(카드·무구·유물·전장 이름과 설명 포함)과 `index.html`에 쓰인 한글·기호만 담은 파일입니다. `main.js`가 불러와 첫 화면과 함께 받습니다. 이름 <!--count:figures-->475<!--/count-->개가 모인 도감에서도 조각을 따로 받지 않습니다.
  - `zero-serif-rest.css`, `zero-serif/zero-serif-<굵기>-<번호>.woff2`: 나머지 글자를 Google Fonts 한국어 글꼴과 같은 글자 묶음으로 나눈 조각입니다. `attachRestFonts`가 페이지를 다 받고 1초 뒤 한가할 때 붙이고, 브라우저는 화면에 쓴 글자가 든 조각만 받습니다.
- 새 카드나 이름 변경으로 글자가 늘면 `src/app/styles/fonts.test.js`가 실패합니다. 그때 다시 만듭니다.

```bash
pip install fonttools brotli   # 이름 바꾸기에 필요
pnpm fonts
```

- 화면 글자는 소스를 구문 분석해 문자열·템플릿 글자만 모읍니다(주석은 세지 않음). TypeScript 6 이하에서는 TypeScript 파서를, 파서 API가 없는 TypeScript 7에서는 Vite에 든 파서(`parseAstAsync`)를 씁니다. 둘 다 읽지 못하는 파일만 원문 전체를 셉니다.
- 시스템 Python이 전역 설치를 막으면(PEP 668) 임시 가상 환경으로 돌립니다: `python3 -m venv /tmp/fontvenv && /tmp/fontvenv/bin/pip install fonttools brotli && PATH=/tmp/fontvenv/bin:$PATH pnpm fonts`
- 작은 글꼴 파일(woff·woff2)은 Vite가 CSS에 base64로 넣지 않도록 `vite.config.js`의 `assetsInlineLimit`에서 뺍니다. 글꼴 선언이 늘어 첫 화면 CSS 예산을 10KB에서 12KB로 올렸습니다.

## 전설 확장 데이터

Ark에 아직 없는 전설의 영웅·인물은 `scripts/legends/`에서 먼저 만들어 ZERO에 넣고, 나중에 Ark로 옮깁니다. 0.4.0에서 더한 149명(새 계열 8개)은 Ark 0.14.0으로 옮겨 이제 Ark의 기록을 따릅니다.

- `data.py`에 계열과 인물(이름, 별칭, 관장 영역, 소개 두 문단, 희귀도, 위키백과 제목)을 Ark와 같은 모양으로 적습니다.
- `python3 scripts/legends/build.py`가 위키백과 API로 문서가 있는지 확인해(한국어 문서가 있으면 한국어, 없으면 영어) 원본 `scripts/legends/legends.json`을 씁니다.
- `pnpm legends`(`scripts/legends/runtime.mjs`)가 원본에서 게임이 실행 중에 쓰는 것만 골라 `src/entities/figure/data/legends.json`에 씁니다. Ark에 아직 없는 계열·인물은 모든 필드를, Ark로 옮겨 간 인물은 희귀도만 남깁니다. 원본 전체(소개 문단 등 약 70 KB)를 첫 화면 묶음에 싣지 않으려는 것입니다. `pnpm sync:ark`도 끝에서 이 파일을 다시 만들고, 원본·Ark 데이터와 어긋나면 `scripts/legends/runtime.test.js`가 실패합니다.
- `entities/figure`가 Ark 데이터(`source: "ark"`)와 합쳐 쓰며, 전설 확장(`source: "zero"`)은 카드 상세에서 Ark 대신 위키백과로 잇고 소개 문단을 직접 보여 줍니다.
- 같은 인물이나 계열이 Ark에 들어오면 `pnpm sync:ark` 뒤 자동으로 Ark의 기록을 따르고, 희귀도만 전설 확장의 것을 씁니다. (Ark의 순서로 정하면 아킬레우스 같은 영웅이 일반 카드가 되기 때문입니다)

## 검사

| 검사               | 명령                 | 내용                                                                                                                                                                                                                                                                                             |
| ------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 한 번에            | `pnpm check`         | CI와 같은 검사 전부. `pnpm check static`·`build`·`e2e`·`lighthouse`로 단계를 고르고, 뒤의 `--옵션`은 Playwright·Lighthouse에 넘깁니다                                                                                                                                                            |
| 정적 검사          | `pnpm lint:css`      | Stylelint(`stylelint-config-standard`, `.stylelintrc.json`). 폰트 CSS(`zero-serif*`)·`public` 등은 제외. CSS 클래스·변수 이름 규칙과 `no-descending-specificity`(순서 의존이 큰 인트로 CSS와 맞지 않음)는 끔                                                                                     |
| 단위·화면 테스트   | `pnpm test`          | 카드 생성, 전투 규칙, 한 판의 흐름, DOM 패치, 조사, 카드 앞면의 접근 가능한 이름                                                                                                                                                                                                                 |
| 커버리지           | `pnpm test:coverage` | 로직 계층(게임 규칙·밸런스 패치·전장 연출 이벤트, `vitest.config.js`의 `LOGIC_LAYERS`)은 줄·문장·함수·분기 80% 이상, 전체는 기준선(2026-11-27 값) 이상                                                                                                                                           |
| 시각 회귀          | `pnpm test:e2e`      | `e2e/visual.spec.js`(게임·백오피스·인트로, 데스크톱·휴대폰)와 `e2e/storybook.spec.js`(스토리마다)를 Linux 기준 이미지와 비교. 날짜·Math.random 고정, 애니메이션 멈춤, 3D 캔버스·먼지 가림. 기준 이미지는 CI 「시각 회귀 기준 이미지 다시 만들기」 결과물(또는 `pnpm test:visual:update`, Docker) |
| 실행 성능          | `pnpm test:e2e`      | `e2e/perf.spec.js`: 전투·도감 상호작용 INP 200ms 이하, 전장 3D 프레임 중앙값 20fps 이상(소프트웨어 렌더러)                                                                                                                                                                                       |
| 난이도             | `pnpm test`          | 자동 플레이어 100판의 승률이 3~40%이고 1장에서 절반 넘게 지지 않는지                                                                                                                                                                                                                             |
| E2E                | `pnpm test:e2e`      | 프로덕션 빌드에서 한 판 흐름, 키보드 조작, 새로 고침 뒤 이어 하기, 모바일 가로 넘침, axe                                                                                                                                                                                                         |
| 스토리             | `pnpm storybook`     | 카드 앞면, 무구, 유물, 머리글, 카드 상세, 그림(초점 자르기). addon-a11y로 접근성을 봅니다. `pnpm build`가 `dist/storybook`에 함께 빌드해 배포 주소의 `/storybook/index.html`로 열립니다. 이때 `public`은 복사하지 않고(`STORYBOOK_SHARED_PUBLIC`) 같은 주소에 있는 앱의 그림을 씁니다.           |
| 번들 크기          | `pnpm size`          | 첫 화면에서 받는 묶음 전체(진입 묶음과 함께 받는 묶음)의 JS 115 kB, CSS 12 kB(gzip) 예산. 전장 3D 310 kB·피규어 3D 275 kB, 백오피스 JS 115 kB·CSS 8 kB도 함께 봅니다. `.size-limit.js`가 빌드 매니페스트로 묶음을 고름                                                                           |
| Lighthouse         | `pnpm lhci`          | 처음 화면·도감·도움말을 데스크톱 기준 3번씩 재서 성능 90, 접근성 100, 권장 사항 95, SEO 90점과 LCP 2.5초·TBT 200ms·CLS 0.1 이하인지. `lighthouserc.json`                                                                                                                                         |
| Lighthouse(휴대폰) | `pnpm lhci:mobile`   | 처음 화면을 휴대폰 기준(느린 4G·CPU 4배)으로 3번 재서 성능 90, 접근성 100점과 LCP 2.5초·TBT 200ms·CLS 0.1 이하인지. 데스크톱만 재면 글꼴이 늦게 와서 생기는 밀림을 놓칩니다. `lighthouserc.mobile.json`                                                                                          |

커밋할 때는 Husky(`.husky/pre-commit`)가 lint-staged(`.lintstagedrc.json`)를 돌려 바뀐 파일에만 ESLint(--fix)·Stylelint(--fix)·Prettier를 적용합니다. `pnpm install`의 `prepare` 스크립트가 설치하고(`husky || true`라 CI·Git이 없는 환경에서도 실패하지 않음) `--no-verify`로 건너뛰지 않습니다.

E2E는 동작 줄이기(`reducedMotion: "reduce"`) 환경에서 돕니다. 화면 전환 중 배경색이 바뀌는 사이에 명도 대비를 재는 오탐을 막고, 동작 줄이기 경로도 함께 검사합니다.

### CI와 E2E 구성

- CI(`.github/workflows/ci.yml`, PR·main 푸시, Ark 동기화에서도 호출)는 `pnpm check`의 단계를 부릅니다: 정적 검사(`static`, 커버리지 표를 실행 요약에 씀)와 빌드(`build`, 한 번)를 함께 돌리고, 그 빌드로 E2E 2조각(`e2e --shard`)과 Lighthouse 데스크톱·휴대폰을 함께 돌립니다. 문서만 바뀐 PR은 정적 검사만 돌립니다. 실패할 때만 리포트·차이 이미지를 7일 보관으로 올립니다.
- 시각 회귀(`e2e/visual.spec.js`, `e2e/storybook.spec.js`)는 Linux에서만 비교합니다. 기준 이미지는 `pnpm test:visual:update` 또는 CI를 「시각 회귀 기준 이미지 다시 만들기」(`gh workflow run ci.yml --ref <브랜치> -f update_snapshots=true`)로 돌린 결과물 `visual-snapshots-*`로 만듭니다.
- 백오피스 E2E: `e2e/backoffice.spec.js`가 오프라인으로 데모 입장 → 카드 수정 → 게임 반영, 숨김·초기화, 오류 초점, 메뉴 모달, 화면별 제목·axe, CSP를 봅니다.
- 오프라인 검사: `e2e/offline.spec.js`가 localhost 밖 요청을 모두 막은 채 게임 모든 주소·도감 모든 탭·카드 상세·한 판과 듀얼 끝까지·백오피스 모든 화면이 내용과 함께 뜨고 axe 통과·바깥 요청 0건인지 봅니다. 배포본은 `E2E_BASE_URL=<주소>`, 포트는 `E2E_PORT`. 실행 중 Ark·Commons 등 바깥 API를 부르지 않습니다(자료는 `sync:ark`·`illustrations`로 미리 받아 커밋).
- 서비스 워커: `pnpm build`가 `scripts/sw/build.mjs`로 `dist/sw.js`를 만들고 운영 빌드에서만 등록합니다. 한 번 방문한 뒤 인터넷 없이 열리는지는 `e2e/sw.spec.js`가 봅니다(다른 E2E는 `serviceWorkers: "block"`).

## 주석

저장소의 코드에는 신입 프론트엔드 개발자가 따라 읽을 수 있게 줄별 설명 주석을 답니다(2026-12-07): 실행 소스(`src/`, `backoffice/src/`), 테스트(`*.test.js`), 스토리(`*.stories.js`), E2E(`e2e/`), 도구(`scripts/`), CSS, 설정 파일.

- 기준(2026-12-08): 새 줄별 주석은 의미 있는 줄에만 답니다. 단순 대입·단순 import·이름만 봐도 아는 줄에는 달지 않습니다. 데이터·생성 파일(시드, JSON, 자동 생성물)은 파일 맨 위 설명만 둡니다. 이미 있는 주석은 그대로 두고, 새로 쓰거나 고치는 코드에만 적용합니다.
- 파일 맨 위: 이 파일이 무엇이고 왜 있는지. 의미 있는 줄: 하는 일보다 **왜 그렇게 하는지**(접근성, 성능, 겪었던 함정)와 처음 보면 낯선 문법(구조 분해, `??=`, `?.`, 나머지 매개변수, JSDoc 타입 단언, `structuredClone` 등).
- 타입은 JSDoc(`@param`·`@type`·`@typedef`)이 맡으므로, 주석을 고칠 때 태그 줄은 지우지 않습니다(`pnpm typecheck`가 읽음).
- 자료 표(괴물·무구·전장·사건·클래스)와 셰이더는 항목마다 적어 둔 기존 메모를 그대로 두고 구조 설명만 더했습니다.
- 주석은 묶음 크기와 글꼴에 영향을 주지 않습니다: 빌드가 주석을 지우고, 한글 화면 글자 수집(`scripts/build-fonts.mjs`)은 문자열·템플릿 글자만 셉니다. 주석만 고친 PR은 빌드 결과물(`dist`의 JS·CSS·HTML)이 그대로인지로 확인할 수 있습니다.
- 테스트의 주석은 "무엇을 왜 확인하는지"와 쓰인 기법(가짜 시계, 모듈 바꿔치기, 데이터 검사 등)을 적습니다. 테스트 이름(`it("…")`)이 이미 명세 문장이므로 같은 말을 되풀이하지 않습니다.
- CSS의 주석은 규칙 앞에 그 규칙이 꾸미는 것을, 뜻이 드러나지 않는 선언 앞에 까닭을 적습니다. 선택자 목록 사이(쉼표 뒤)에는 주석을 넣지 않습니다. 넣은 뒤 `pnpm lint:css`로 확인합니다.
- 만드는 파일(`src/app/styles/fonts/zero-serif*.css`, `docs/credits.md`, 데이터 JSON)과 데이터만 든 `scripts/legends/data.py`에는 달지 않습니다.

## 모니터링

`src/app/monitoring`이 처음 화면을 그리기 전에 켜지고, Sentry와 web-vitals는 나중에 따로 받습니다. Sentry는 페이지를 다 받은 뒤(load) 브라우저가 한가할 때 받고, load가 10초 안에 오지 않으면 그때 바로 받습니다. 오류에 붙는 콜백 인수와 Error가 아닌 일반 객체로 거부된 Promise의 필드 값(`extra.__serialized__`)은 보내지 않습니다.

| 환경 변수         | 내용                                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_SENTRY_DSN` | 있으면 처리하지 못한 오류와 나쁜(poor) Web Vitals를 Sentry로 보냅니다. 없으면 Sentry를 번들에 넣지 않고, 개발 모드에서 Web Vitals를 콘솔에만 찍습니다 |
| `VITE_RELEASE`    | (선택) Sentry에 남길 릴리스 이름                                                                                                                      |

- Sentry에는 오류 내용만 보냅니다. 모으지 않는 것(사용자 정보·쿠키·헤더·쿼리 문자열, 세션, 브레드크럼, 콘솔 기록, 감싼 콜백의 인수)은 [연동](INTEGRATION.md#sentry)과 [보안 정책](../SECURITY.md)에 있습니다.
- Sentry를 받기 전에 난 오류는 최대 20개까지 모아 두었다가 처리되지 않은 오류로 보냅니다.
- 쓰는 함수만 `sentry.js`에서 다시 내보내 약 31 kB(gzip)로 받습니다(모듈 전체를 불러오면 리플레이·피드백까지 들어가 140 kB).

## 저장된 판과 듀얼

저장된 판은 `features/run/model/run.js`의 `migrateRun`이 옛 형식을 바꾸고 `isRunUsable`이, 듀얼은 `pages/duel/model/duel.js`의 `isDuelUsable`이 확인합니다. 카드·유물·무구·동반자가 Ark 동기화로 바뀌거나 빠졌으면, 또는 전투 더미·상태 이상 칸이 어긋나면 그 기록을 버리고 처음 화면으로 갑니다. 옛 저장에 없던 전투 더미는 빈 더미로 채웁니다. 무구·세력이 생기기 전에 저장한 듀얼은 `migrateDuel`이 무구·세력 없이 이어 두게 맞춥니다.

상태 안의 난수는 `shared/lib/rng.js`의 `rollWith`, 손패 최대 장수는 `shared/config`의 `MAX_HAND`, 동작 줄이기 감지는 `shared/lib/motion.js`의 `prefersReducedMotion`을 씁니다.

## 의존성 갱신 (Dependabot)

`.github/dependabot.yml`이 npm 패키지를 매주, GitHub Actions를 매달 확인합니다. 어느 PR이든 CI가 통과할 때만 병합합니다(같은 변경을 ryushin01 커밋으로 다시 만들어 병합, `AGENTS.md` 6절).

- 묶음: Storybook 묶음과 린트 묶음(ESLint·Steiger·FSD 플러그인)은 주 버전까지 한 PR, 나머지 패키지는 부 버전·패치만 한 PR, 그 밖의 주 버전은 따로 PR.
- 하위 의존성의 알려진 취약점은 고친 버전이 있으면 `pnpm-workspace.yaml`의 `overrides`로 올립니다(지금: `@lhci/cli`가 쓰는 `basic-ftp` 6.2.6).

## 버전

버전은 1.2.3으로 고정합니다(2026-11-15부터). `package.json`의 `version`과 README 배지를 올리지 않고(`scripts/version.test.js`가 막음), 변경 기록은 날짜 제목으로 적으며, 릴리스 태그를 새로 만들지 않습니다. 저장소 백업은 기본 브랜치의 최신 커밋을 `<커밋 시각>_<짧은 해시>` 폴더로 받습니다. 자세한 규칙은 [`AGENTS.md`](../AGENTS.md) 6절에 있습니다.

## 배포

Cloudflare Pages 프로젝트 `zero-ryushin01`(https://zero-ryushin01.pages.dev/)에 `.github/workflows/deploy.yml`이 올립니다. 흐름·점검·서비스 워커·롤백은 [배포 문서](../DEPLOYMENT.md)에 있습니다. 2026-12-05 Vercel에서 옮겼습니다(Vercel 계정 전체 하루 배포 한도를 아끼려고).

- 미리보기 대신 CI가 프로덕션 빌드로 E2E(axe 포함)를 돌립니다. 화면을 직접 보려면 `pnpm build && pnpm preview`로 확인합니다.

### 응답 헤더 (`public/_headers`)

| 경로                | 헤더                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 모든 경로           | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`(카메라·마이크·위치·결제·USB 끔), `X-Frame-Options: SAMEORIGIN`, `Cross-Origin-Opener-Policy: same-origin`                                                                                                                                                         |
| 앱 문서(`/`)        | CSP: 스크립트·글꼴·그림은 같은 출처만, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`. 다시 그리기(morph)가 `style` 속성을 옮기므로 `style-src`에 `'unsafe-inline'`을 둡니다. Sentry DSN을 넣으면 오류를 보낼 수신 주소(`*.ingest.sentry.io` 등)를 `connect-src`에 미리 열어 둡니다. Storybook(`/storybook/`)은 인라인 스크립트를 써서 CSP를 걸지 않습니다. |
| `/illust/`, `/art/` | 7일 캐시 + `stale-while-revalidate` 하루. 파일 이름에 해시가 없어 영구 캐시는 쓰지 않습니다.                                                                                                                                                                                                                                                                                  |
| `/assets/`          | 1년 `immutable` (Vite가 해시를 붙인 파일)                                                                                                                                                                                                                                                                                                                                     |
| 아이콘·공유 그림    | 하루 캐시 + `stale-while-revalidate` 7일                                                                                                                                                                                                                                                                                                                                      |

미리보기 서버(`vite preview`)는 `_headers`를 읽지 않으므로, E2E(`e2e/security.spec.js`)가 `public/_headers`의 헤더를 앱 문서 응답에 똑같이 붙여 한 판·도감·카드 상세·듀얼을 돌며 CSP 위반이 없는지 확인합니다. CSP를 바꾸면 이 검사로 확인합니다.

### 검색·공유

- `public/robots.txt`(Storybook은 빼고)와 `public/sitemap.xml`(해시 주소라 처음 화면 하나), `index.html`의 canonical과 공유 메타(`og:*`, `twitter:*`)를 둡니다.
- 공유 그림 `public/og.jpg`(1200×630)는 `pnpm screenshots`가 지금 첫 화면으로 다시 찍습니다.
- 해시 없이 `/codex`처럼 들어오면 Cloudflare Pages가 `404.html`(게임과 같은 먹색 화면, 처음 화면으로 가는 링크)을 보여 줍니다.
