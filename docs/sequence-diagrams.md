# 시퀀스 다이어그램

ZERO는 서버 없이 브라우저에서만 동작하는 순수 자바스크립트 게임입니다. 상태는 불변 객체로 다루며(`prev → next`), 진행 상황은 localStorage에 남습니다. 수치 규칙은 [카드 규칙](card-rules.md)에 있습니다.

| 번호 | 흐름                      | 관련 코드                                                              |
| ---- | ------------------------- | ---------------------------------------------------------------------- |
| 1    | 전투 한 턴                | `pages/run/ui/battle-view.js`, `features/run/model/combat.js`          |
| 2    | 한 판의 진행과 자동 저장  | `features/run/model/run.js`, `app/model/store.js`                      |
| 3    | 화면 이동과 그리기        | `app/render/app.js`, `app/routing/router.js`, `shared/lib/morph.js`    |
| 4    | 백오피스 편집 → 게임 반영 | `backoffice/src/features/balance-draft`, `shared/lib/balance/index.js` |
| 5    | 전투의 3D 연출            | `pages/run/model/stage-events.js`, `widgets/battle-stage`              |

Ark 자동 동기화의 흐름은 [연동](INTEGRATION.md#흐름)에 있습니다.

## 1. 전투 한 턴

```mermaid
sequenceDiagram
    actor 플레이어
    participant 화면 as battle-view<br/>(pages/run)
    participant 전투 as combat.js<br/>(features/run/model)
    participant 안내 as 화면 낭독기 안내<br/>(ctx.announce)

    화면->>전투: startCombat (에너지 3, 카드 5장, 괴물의 다음 행동 미리 보기)
    플레이어->>화면: 카드 고르기 (키보드·마우스·터치)
    화면->>전투: canPlay(상태, 카드)
    alt 낼 수 없음 (에너지 부족 등)
        전투-->>화면: 이유
        화면->>안내: 이유 읽어 주기
    else
        화면->>전투: previewCard (공명·울림·천적을 반영한 예상 수치)
        플레이어->>화면: 대상 고르고 내기
        화면->>전투: playCard(prev, 카드, 대상)
        전투->>전투: 피해 = (수치 × 공명) + 힘 → 약화 ×0.75 → 천적 ×1.5 → 취약 ×1.5, 방어가 먼저 막음
        전투->>전투: 세력 효과, 장착한 무구·동료 반영
        전투-->>화면: next 상태와 전투 기록
        화면->>안내: 기록 읽어 주기
    end
    플레이어->>화면: 무구 휘두르기 (선택)
    화면->>전투: useArmament (에너지 사용, 몇 턴 쉼, 주인 신 카드를 낸 턴엔 50% 강함)
    플레이어->>화면: 턴 끝내기
    화면->>전투: endTurn(prev)
    전투->>전투: 괴물마다 정해진 순서로 행동 (도깨비만 무작위)
    전투->>전투: 취약·약화 1 감소, 다음 턴 침식 피해, 새 패 5장 (뽑을 카드가 없으면 버린 카드를 섞음)
    전투-->>화면: next 상태
    화면->>안내: 괴물의 행동 결과
```

## 2. 한 판의 진행과 자동 저장

```mermaid
sequenceDiagram
    actor 플레이어
    participant 페이지 as 새 기록 / 지도 화면
    participant 진행 as run.js
    participant 스토어 as app store
    participant 저장 as localStorage

    플레이어->>페이지: 길잡이 신화 고르기 (오늘의 신화면 날짜 시드)
    페이지->>진행: createRun({ seed, guide, daily, hidden })
    진행-->>스토어: 덱(길잡이 카드 + 기본 9장), 7층 × 3칸 지도
    스토어->>저장: run 저장
    loop 층마다
        플레이어->>페이지: 갈림길에서 칸 고르기
        페이지->>진행: enterNode(prev, 칸)
        alt 전투 / 정예 / 보스
            진행-->>페이지: 전투 시작 → 끝나면 updateCombat
            진행-->>페이지: 카드 보상(35%는 길잡이 신화), 정예는 유물, 보스는 유물 셋 중 하나와 전설 카드
            플레이어->>페이지: takeCard / takeRelic / takeArmament
        else 사건 / 쉼터 / 성소
            진행-->>페이지: 사건 선택지, 회복, 장착(equipArm·equipPartner)
        end
        스토어->>저장: setRun: 저장된 최신 기록 위에 recordRun 반영(덱에 들어온 신, 끝난 판의 결과)
        스토어->>저장: run 저장 (새로고침해도 이어 감)
    end
    페이지-->>플레이어: 마지막 보스 영(零)을 이기거나 쓰러지면 결과 화면 (오늘의 신화는 결과 복사)
    Note over 저장: 다른 탭에서 기록이 바뀌면 storage 이벤트로 따라감
```

## 3. 화면 이동과 그리기

주소(해시)가 바뀌면 그 화면의 코드 묶음을 필요할 때 받고, 다른 화면으로 넘어갈 때만 View Transitions API로 겹쳐 바꿉니다. 같은 화면 안의 변화는 달라진 곳만 고칩니다.

```mermaid
sequenceDiagram
    actor 사용자
    participant 브라우저
    participant 앱 as app.js<br/>(renderRoute · render)
    participant 묶음 as 화면 묶음<br/>(import())
    participant 화면 as page.view(ctx)
    participant 패치 as morph.js

    사용자->>브라우저: 링크 누름 (#/codex)
    브라우저->>앱: hashchange
    앱->>앱: resolve(): 주소 → 화면 이름
    alt 아직 받지 않은 화면
        앱->>묶음: import("#pages/codex/index.js")
        Note over 앱: 받는 동안 지금 화면을 그대로 두고 aria-busy
        묶음-->>앱: 화면 객체 (받지 못하면 오프라인 안내 또는 한 번 새로 고침)
    end
    alt 다른 화면으로 넘어감 + 움직임 켜짐 + API 있음
        앱->>브라우저: document.startViewTransition(render)
        브라우저->>앱: 앞 화면을 찍은 뒤 render 호출, 0.18초 겹쳐 바꿈
    else 첫 진입, 움직임 끔·동작 줄이기, 미지원 브라우저
        앱->>앱: render() 바로
    end
    앱->>화면: view(ctx): 새 DOM
    alt 화면이 바뀜
        앱->>브라우저: 본문 교체, 맨 위로, 제목(h1)으로 초점, page.mount
    else 같은 화면 (상태만 바뀜)
        앱->>패치: morphChildren(기존, 새 DOM)
        패치->>브라우저: 달라진 속성·글자만 고침 (초점·스크롤 유지)
    end
    사용자->>브라우저: 단추 누름 (data-action)
    브라우저->>앱: document의 click (이벤트 위임)
    앱->>화면: page.actions[이름](ctx, el)
    화면->>앱: ctx.setRun / ctx.setUi → 스토어가 알림 → render() (전환 효과 없이 바로)
```

## 4. 백오피스 편집 → 게임 반영

서버가 없어 같은 출처의 브라우저 저장소로 이어집니다. 모두에게 반영하려면 내보낸 JSON을 저장소 파일에 넣어 PR로 병합합니다.

```mermaid
sequenceDiagram
    actor 운영자
    participant 백오피스 as 백오피스<br/>(/backoffice/)
    participant 초안 as balance-draft
    participant 저장 as localStorage<br/>(zero:balance)
    participant 게임 as 게임 (/)
    participant 파일 as balance.json<br/>(저장소)

    운영자->>백오피스: 「관리자로 둘러보기」 (세션 저장소에 표시)
    운영자->>백오피스: 카드 비용·효과 고치고 저장
    백오피스->>백오피스: validateForm (틀리면 오류 칸으로 초점, 저장 안 함)
    백오피스->>초안: setPatch(초안, "cards", id, 패치)
    초안->>저장: saveDraft (parseBalance로 검사한 값만)
    Note over 게임: 게임을 새로 열 때
    게임->>파일: 저장소 파일의 패치 읽기 (빌드에 포함)
    게임->>저장: 브라우저 패치 읽기
    게임->>게임: BALANCE = mergeBalance(파일, 브라우저)
    게임->>게임: 엔티티가 처음 읽힐 때 카드·무구·괴물·전장·보스·오늘의 신화 시드·피규어 게임 수치에 덮음
    opt 운영 반영 (모두에게)
        운영자->>백오피스: 「데이터」에서 JSON 내보내기
        운영자->>파일: balance.json에 넣어 PR → 병합 → 배포
    end
    opt 데모 데이터 초기화
        운영자->>백오피스: 「데모 데이터 초기화」
        백오피스->>저장: zero:balance 지움 (저장소 파일의 값만 남음)
    end
```

## 5. 전투의 3D 연출

규칙은 연출을 모릅니다. 화면이 전투 상태의 앞뒤를 비교해 이벤트를 만들고, 장식 층(Babylon.js)이 그것만 보고 그립니다. 켤 수 없는 환경에서는 2D 화면 그대로 플레이합니다.

```mermaid
sequenceDiagram
    participant 화면 as run-page<br/>(afterRender)
    participant 비교 as stage-events.js
    participant 조정 as stage.js<br/>(widgets/battle-stage)
    participant 장면 as scene.js<br/>(Babylon.js, 따로 받음)

    화면->>조정: showStage({ realm, motion })
    alt 움직임 끔 · 동작 줄이기 · WebGL 없음 · 묶음 받기 실패
        조정-->>화면: false (2D 그대로)
    else 켤 수 있음
        조정->>장면: 처음이면 import("./scene.js") 뒤 장면 만들기
        조정-->>화면: true
        화면->>비교: combatStageEvents(지난 상태, 지금 상태)
        비교-->>화면: [카드 냄, 맞음(피해량), 방어, 회복, 무구]
        화면->>조정: playStage(이벤트)
        조정->>장면: play: 입자 폭발·빛줄기·카메라 흔들림
    end
    Note over 장면: 1초마다 초당 프레임을 재고, 45 아래가 두 번 이어지면 품질을 한 단계 낮춤
    Note over 조정: 탭이 숨으면 그리기를 멈추고, 전장을 떠나면 hideStage
```
