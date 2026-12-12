# 연동

ZERO는 서버·계정·DB가 없는 정적 사이트라 실행 중에는 바깥 서비스와 주고받는 것이 거의 없습니다. 연동은 대부분 **빌드 전에 자료를 받아 저장소에 커밋하는 방식**입니다. 직접 제공하는 엔드포인트가 없으므로 `API.md`는 두지 않습니다.

| 상대                        | 방향           | 언제                                   | 실행 중 요청          | 자세한 곳                                                           |
| --------------------------- | -------------- | -------------------------------------- | --------------------- | ------------------------------------------------------------------- |
| Ark 저장소(`ryushin01/Ark`) | Ark → ZERO     | 매일 새벽 4시(KST) 또는 손으로         | 없음                  | 아래 「Ark」, [개발 가이드](DEVELOPMENT.md#ark-데이터-동기화)       |
| Ark 사이트                  | ZERO → Ark     | 카드 상세의 「Ark에서 읽기」 링크      | 링크뿐                | `shared/config`의 `ARK_URL`                                         |
| Wikimedia Commons           | Commons → ZERO | `pnpm illustrations`를 돌릴 때         | 없음                  | [개발 가이드](DEVELOPMENT.md#그림)                                  |
| 위키백과                    | ZERO → 위키    | 전설 확장 만들 때 확인, 카드 상세 링크 | 링크뿐                | [개발 가이드](DEVELOPMENT.md#전설-확장-데이터)                      |
| Sentry                      | ZERO → Sentry  | DSN이 있는 배포에서 오류가 났을 때     | 오류 내용만           | [개발 가이드](DEVELOPMENT.md#모니터링), [보안 정책](../SECURITY.md) |
| Cloudflare Pages            | ZERO → Pages   | `main`에 올라갈 때                     | —                     | [배포](../DEPLOYMENT.md)                                            |
| 운영 백오피스 ↔ 게임        | 같은 출처      | 백오피스에서 값을 고칠 때              | 없음(브라우저 저장소) | 아래 「백오피스와 게임」                                            |

`e2e/offline.spec.js`가 localhost 밖 요청을 모두 끊은 채 게임과 백오피스의 모든 화면이 뜨는지, 바깥 요청이 0건인지 확인합니다.

## Ark

Ark는 신화 자료의 원본입니다. ZERO는 자료를 고치지 않고 그대로 가져오며, 게임 규칙(수치·효과)만 ZERO에 둡니다.

### 가져오는 것

| Ark의 자료                    | ZERO에 놓이는 곳                                          | 쓰는 곳                     |
| ----------------------------- | --------------------------------------------------------- | --------------------------- |
| 신화 계열, 신·영웅·몬스터     | `src/entities/figure/data/pantheons.json`, `figures.json` | 카드, 세력, 도감            |
| 신 소개, 소장 자료 그림 정보  | `figure/data/summaries.json`, `art.json`                  | 카드 상세(따로 받음)        |
| 계보, 현대 작품               | `figure/data/genealogy.json`, `works.json`                | 도감의 계보 탭, 카드 상세   |
| 유물(이름·종류·주인)과 이야기 | `src/entities/armament/data/relics.json`, `lore.json`     | 무구, 도감의 무구 이야기    |
| 탈것·동반자 짝                | `src/entities/bond/data/bonds.json`                       | 장착, 카드 상세             |
| 자료 그림의 Commons 원본      | `scripts/illustrations/picks.json`                        | `pnpm illustrations`의 후보 |

### 흐름

```mermaid
sequenceDiagram
    participant Ark as Ark 저장소
    participant Sync as sync-ark.yml<br/>(macOS 러너)
    participant PR as sync/ark PR
    participant CI as ci.yml
    participant Main as main
    participant Pages as Cloudflare Pages

    Note over Sync: 매일 새벽 4시(KST), gh workflow run,<br/>또는 repository_dispatch: ark-updated
    Sync->>Ark: main을 받음
    Sync->>Sync: pnpm sync:ark (자료 → JSON)
    alt 바뀐 것 없음
        Sync-->>Sync: 끝
    else 바뀜
        Sync->>Sync: pnpm illustrations(새 그림·초점), 화면 글자가 늘었으면 pnpm fonts
        Sync->>PR: sync/ark에 커밋(작성자 ryushin0), PR 열기, CHANGELOG에 한 줄
        PR->>CI: 형식·린트·FSD·타입·단위·빌드·크기·E2E·Lighthouse
        alt 모두 통과
            CI->>Main: 검사한 커밋을 fast-forward
            Main->>Pages: deploy.yml을 직접 불러 배포
        else 하나라도 실패
            CI-->>PR: PR을 열어 둠(GitHub가 실패 알림)
        end
    end
```

- 손으로 돌리기: `pnpm sync:ark`(Ark 저장소가 옆 폴더 `../Ark`에 있어야 함, 다른 곳이면 `ARK_DIR`), 워크플로는 `gh workflow run sync-ark.yml`.
- 결과물을 커밋하므로 Ark 저장소가 없어도 ZERO는 빌드되고 실행됩니다.

### 동기화가 멈추는 경우

새 관장 영역 낱말은 표에 없어도 가까운 낱말이나 전투 속성으로 카드가 만들어지므로 멈추지 않습니다(어울리는 속성을 주려면 `entities/card/model/aspects.js`에 낱말을 더함). Ark에 새 자료가 들어왔는데 ZERO에 그에 맞는 규칙이 없으면 단위 테스트가 실패해 PR이 열린 채 남습니다. Ark 자료는 고치지 않고, 규칙을 더하는 PR을 따로 병합하면 다음 동기화가 이어서 맞춥니다.

| 실패하는 테스트                          | 뜻                                | 고치는 곳                                     |
| ---------------------------------------- | --------------------------------- | --------------------------------------------- |
| `figures.test.js`                        | 새 신화 계열에 신화권이 없음      | `entities/figure/model/regions.js`            |
| `bonds.test.js`                          | 새 짝에 효과가 없음               | `entities/bond/model/bonds.js`의 `BOND_RULES` |
| `fonts.test.js`                          | 화면 글자 파일에 없는 글자가 생김 | `pnpm fonts`                                  |
| `doc-counts.test.js` · `credits.test.js` | 문서 속 수량·출처 목록이 어긋남   | `pnpm docs:counts`, `pnpm credits`            |

### Ark 주소

카드 상세는 Ark의 인물·계열 소개로 링크합니다(`arkFigureUrl`, `arkPantheonUrl`). Ark가 2026-12-06에 Vercel에서 Cloudflare Workers로 옮겨 가 주소는 `https://ark-ryushin01.ryushin01.workers.dev`입니다. Ark의 주소가 바뀌면 `src/shared/config/index.js`의 `ARK_URL`, README의 출처 표, `scripts/credits.mjs`를 함께 고칩니다(`pnpm credits`로 `docs/credits.md` 다시 만들기).

## 백오피스와 게임

서버가 없으므로 둘은 **같은 출처의 브라우저 저장소**로 이어집니다.

| 열쇠                                        | 쓰는 쪽           | 읽는 쪽                 | 내용                                                                    |
| ------------------------------------------- | ----------------- | ----------------------- | ----------------------------------------------------------------------- |
| `zero:balance`                              | 백오피스          | 게임(시작할 때 한 번)   | 밸런스 패치(카드·무구·괴물·전장·보스·오늘의 신화 시드·피규어 게임 수치) |
| `zero:duel`                                 | 게임(2인 듀얼)    | 백오피스(듀얼 현황)     | 진행 중인 듀얼. `storage` 이벤트로 실시간 반영                          |
| `zero:records`                              | 게임              | 백오피스(대시보드·지표) | 판 수·승리 수·서가 복원, 카드별 통계(제시·선택·든 판·이긴 판)           |
| `zero:skirmish-stats`                       | 게임(피규어 게임) | 백오피스(피규어 게임)   | 놀이 방식·시나리오별 판 수와 이긴 수                                    |
| `zero:run` · `zero:settings` · `zero:intro` | 게임              | 게임                    | 진행 중인 판, 설정, 인트로 건너뛰기                                     |

- 게임은 저장소 파일 `src/shared/config/balance.json`(운영 반영) 위에 `zero:balance`(백오피스 데모)를 덮어 씁니다. 두 값 모두 `parseBalance`로 검사해 모양이 맞는 값만 씁니다.
- 모두에게 반영하려면 백오피스 「데이터」에서 내보낸 JSON을 `balance.json`에 넣어 PR로 병합합니다(같은 모양의 파일).
- 흐름 그림은 [시퀀스 다이어그램](sequence-diagrams.md#4-백오피스-편집--게임-반영)에 있습니다.

## Sentry

- `VITE_SENTRY_DSN`이 있는 배포에서만 켭니다(없으면 Sentry도 web-vitals도 받지 않음). 지금 운영 배포에는 DSN이 없습니다.
- 첫 화면 뒤 한가할 때 받아 초기화하고, 그 전에 난 오류는 20개까지 모아 두었다가 보냅니다.
- 오류 내용만 보내고 사용자 정보·쿠키·헤더·쿼리·브레드크럼·콜백 인수는 모으지 않습니다. CSP의 `connect-src`에 Sentry 수집 주소만 열려 있습니다(`public/_headers`).
