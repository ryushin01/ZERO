# 그림·모델 교체

리소스 파일을 정해진 폴더에 넣으면 코드를 고치지 않아도 게임에 반영됩니다. 파일이 없으면 지금 모습 그대로입니다. 지금 배포본의 교체 현황과 대상별로 넣을 파일 이름은 백오피스 「교체 현황」(`/backoffice/#/assets`)에서 봅니다.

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

`pnpm models`(dev·build가 먼저 실행)가 폴더를 훑어 `src/widgets/battle-stage/model/models.generated.js`를 씁니다. 모델이 없는 인물·지형은 색 막대·육각기둥으로 그립니다. 다른 형식의 모델은 glTF로 바꿔서 넣고, 불러오는 도구(`@babylonjs/loaders`)는 모델이 있을 때만 받습니다.

- 인물: `public/models/<인물 slug>/`에 glTF(`.glb` 또는 `.gltf`)를 넣습니다. 발이 원점, 위쪽이 +Y, 앞쪽이 glTF 기본 방향(+Z)이면 됩니다. 크기는 종류(신이 가장 큼)에 맞춰 줄이거나 늘리고, 옆으로 긴 모델은 칸 폭을 넘지 않게 줄입니다. 두 편이 서로 마주 보게 돌려 세웁니다.
- 육각 칸: `public/tiles/<지형>/`에 glTF를 넣습니다. 지형은 `plain`(평지), `forest`(숲), `water`(물), `high`(높은 곳), `wall`(벽), `shrine`(신전), `rift`(공허의 균열), `lava`(용암), `swamp`(늪), `void`(공허), `snare`(얽힘), `spring`(샘)입니다.
  - 바닥이 y = 0, 칸 가운데가 원점이면 됩니다. 마주 보는 평평한 변 사이를 칸 간격에 맞춰 줄이고, 뾰족한 꼭짓점이 ±X 쪽이면 30도 돌려 판과 같은 방향으로 둡니다.
  - 유닛은 칸 가운데 위에서 아래로 쏜 광선이 닿는 높이(언덕 꼭대기, 성 안뜰 등)에 섭니다.
  - 이동 가능·공격 대상·선택 표시는 칸 위의 육각 테두리로 보입니다.
- 괴물(카드 전투 배경·피규어 원정): `public/enemies/<괴물 id>/`에 glTF를 넣으면 피규어 게임의 원정에서는 그 괴물 유닛 자리에 서고(인물처럼 동작·방향을 맞춤), 카드 전투에서 그 괴물이 괴물 카드 뒤쪽 멀리, 안개 속 실루엣으로 섭니다(키 4.6, 우두머리 6, 넓은 모델은 폭 4·5로 줄임). 발이 원점, 위쪽이 +Y, 앞쪽이 glTF 기본 방향(+Z)이면 반 바퀴 돌려 카메라(사서) 쪽을 보게 세웁니다. 맞으면 옆으로 흔들리고, 쓰러지면 땅으로 가라앉아 사라집니다. 쓰러지면 사라지고, 모델이 없는 괴물은 지금처럼 그림만 보입니다. 괴물 id는 `src/entities/enemy/model/enemies.js`의 `id`이며, 게임에 없는 id면 `models.test.js`가 실패합니다.
- 무구: `public/arms/<무구 id>/`에 glTF를 넣습니다. 앞쪽 끝(칼끝·창끝)이 +Y이면 됩니다.
  - 피규어 게임: 그 무구를 든 유닛이 인물 키의 0.6배 길이로 듭니다. 인물 모델에 손 뼈대(이름에 `RightHand`·`hand_r`·`hand` 등이 든 노드, 오른손 먼저)가 있으면 손에 쥐어 주고, 없거나 인물이 막대면 받침 앞 옆에 살짝 기울여 세웁니다.
  - 카드 전투: 무구를 휘두르면 빛줄기 속에 그 무구가 돌며 떠올랐다가 1.6초 뒤 사라집니다.
  - 무구 id는 백오피스 「교체 현황」의 무구 표나 `src/entities/armament/model/armaments.js`의 `id`이며, 게임에 없는 id면 `models.test.js`가 실패합니다. 피규어 게임에서 유닛은 무구를 다섯 점까지 들고, 첫째 무구는 인물 모델의 손 노드에 쥐며 나머지(와 손이 없을 때의 첫째)는 받침 둘레에 세웁니다.
- 애니메이션: 모델에 든 애니메이션을 이름으로 골라 재생합니다(없는 동작은 하지 않음). 대기 `idle·stand·breath·wait·rest`(반복), 이동 `walk·run·move·jog`(피규어가 칸을 옮기는 동안 반복), 피격 `hit·hurt·damage·impact·flinch`(한 번), 쓰러짐 `death·die·dead·defeat`(한 번, 끝나면 치움). 이름에 낱말이 들어 있으면 되고 대소문자는 가리지 않습니다(예: `Armature|Idle_01`). 규칙은 `src/widgets/battle-stage/model/motion.js`.
- 텍스처는 파일 안에 넣는 것(`.glb`)을 권합니다. 금속 재질은 판이 만든 하늘·바닥 반사 환경과 판 뒤쪽 위의 점광원으로 광이 납니다.
- 폴더에 `credit.json`(`title`·`artist`·`license`·`source`·`note`)을 두면 `pnpm credits`가 출처 목록의 「3D 모델」 절에 넣습니다.
- 크기 예산: 육각 칸 모델 전체 1.5 MB(`pnpm size`).
- 캐시: `/tiles/*`·`/models/*`는 브라우저가 7일 동안 다시 받지 않습니다(`public/_headers`). 같은 이름으로 덮어쓰면 이미 본 사람에게는 최대 7일 동안 옛 모델이 보이므로, 바꿀 때는 파일 이름을 바꿉니다(예: `grass-v2.glb`). 목록은 자동으로 새 이름을 씁니다.

지금 칸 모델은 [Kenney Hexagon Kit](https://kenney.nl/assets/hexagon-kit)(CC0)을 유광 금속(금속성 0.85·거칠기 0.3)으로 바꾼 것입니다. 텍스처를 흑백으로 바꾸고 지형마다 짙은 금속 색(평지 건메탈, 숲 에메랄드, 물 코발트, 높은 곳 청동, 벽 흑철, 신전 금, 균열 보라, 용암 진홍, 늪 올리브, 공허 흑자색, 덫 은, 샘 청록)을 곱했습니다. 균열·용암·빈 공간은 스스로 빛나고(`emissiveFactor`), 늪은 거칠기를 높여 탁하게 했습니다. 모델이 없는 지형의 육각기둥과 인물 막대도 같은 금속 톤으로 그립니다(`board-scene.js`의 `TERRAIN`, `shaders.js`의 `BOARD_FRAGMENT`).
