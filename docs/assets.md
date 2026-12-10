# 그림·모델 교체

리소스 파일을 정해진 폴더에 넣으면 코드를 고치지 않아도 게임에 반영됩니다. 파일이 없으면 지금 모습 그대로입니다.

## 2D 그림 (덱빌딩: 카드·괴물·전장·무구)

1. `art/custom/`에 `<종류>-<id>.<png|jpg|jpeg|webp>` 이름으로 그림을 넣습니다.
   - 종류: `figure`(신·영웅·몬스터 카드), `enemy`(괴물), `field`(전장), `arm`(무구), `card`(사서의 기본 카드)
   - 예: `figure-zeus.png`, `enemy-hydra.jpg`, `arm-achilles-shield.webp`. 히든 카드 유신은 `figure-ryushin.png`
   - id는 지금 그림 파일 이름(`public/illust/l/figure-zeus.webp`)에서 확인할 수 있습니다.
2. `pnpm dev` 또는 `pnpm build`를 실행합니다(직접 돌리려면 `pnpm art`). 큰 그림(긴 변 800px)·작은 그림(너비 480px)
   WebP로 줄여 `public/illust/custom/`에 두고, 그림 표 `src/shared/ui/artwork/artworks.custom.json`을 씁니다.
3. 원본(`art/custom/`)과 결과물(`public/illust/custom/`, `artworks.custom.json`)을 함께 커밋합니다. `pnpm credits`로 출처 목록도 다시 만듭니다.

- 같은 대상의 Commons 그림보다 먼저 씁니다. 파일을 지우고 다시 실행하면 Commons 그림으로 돌아갑니다.
- 줄이기는 macOS의 `sips`·`cwebp`(`brew install webp`)가 필요합니다. 원본이 그대로이면 다시 줄이지 않으므로 CI(Linux)에서는 검사만 합니다.
- 초점(카드처럼 잘라 보일 때의 중심)은 macOS Vision이 얼굴·눈길을 찾아 정합니다. 바꾸려면 옆에 같은 이름의 JSON을 둡니다.
- 이름이 틀렸거나 게임에 없는 대상, 같은 대상의 그림이 둘, 긴 변 400px 미만이면 고칠 내용을 보여 주고 멈춥니다.
- 원본을 바꾸면 결과 파일 이름의 해시가 바뀌어, 캐시된 옛 그림이 보이지 않습니다.

옆 JSON(모두 선택, `figure-zeus.json`):

```json
{ "focus": "50% 20%", "title": "작품 이름", "artist": "그린 분", "license": "사용 허락", "source": "https://…" }
```

출처를 적지 않으면 출처 목록에 「허락을 받아 실은 그림」으로 적습니다. 그림 저작권 규칙(`AGENTS.md` 8절)은 그대로입니다: 직접 그렸거나 허락받은 그림, 퍼블릭 도메인·CC 그림만 넣습니다.

## 3D 모델 (피규어 게임)

- 인물: `public/models/<인물 slug>/`에 glTF(`.glb` 또는 `.gltf`)를 넣습니다. 발이 원점, 위쪽이 +Y. 자세한 내용은 `src/widgets/battle-stage/model/models.js`.
