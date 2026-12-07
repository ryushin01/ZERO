# 피규어 시험 시안 (버릴 코드)

[피규어 게임 설계](../superpowers/specs/2026-11-22-figure-skirmish-design.md)를 확인하려고 만든 시험 코드입니다. 게임 화면·빌드·배포와 연결되지 않으며, 품질이 기준에 못 미쳐 구현 계획은 다시 세웁니다.

## 무엇이 있나

- Three.js 부품 조립으로 만든 피규어 15명과 괴물 2: 토르·제우스·아테나·오딘·아누비스(첫 시안), 하데스·포세이돈·아르테미스·헤라클레스·호루스·아르주나·아서 왕·유신·치우(2026-12-07 시험), 히드라·불사조의 군주
- 무구(묠니르·케라우노스·궁니르·아이기스·와스 홀·엑스칼리버·간디바·트리아이나·바이덴트·은활·환도, 도깨비 방패)와 동반자(후긴과 무닌·케르베로스) 끼우기, 채색·레진 모드

## 2026-12-07 시험에서 알게 된 것

- 10명을 만들고 화면을 보며 한 번 고치는 데 Claude 출력 약 5.1만 토큰, 캐시 읽기 약 426만 토큰이 들었습니다(헛걸음 포함, 1명당 출력 약 5천).
- 부품 조립으로는 참고 그림과 같은 품질이 나오지 않았습니다. 대표 인물은 라이선스가 맞는 glTF 모델을 받아 쓰는 방식을 검토합니다.

## 돌려 보기

three 0.187.0을 이 폴더의 `vendor/`에 넣고(저장소에는 넣지 않음) 정적 서버로 엽니다.

```bash
cd docs/figure-spike
mkdir -p vendor/controls
T=<three 패키지 경로>   # 예: npm pack three@0.187.0 으로 받아 푼 폴더
cp $T/build/three.module.js $T/build/three.core.js vendor/
cp $T/examples/jsm/controls/OrbitControls.js vendor/controls/
cp $T/examples/jsm/environments/RoomEnvironment.js vendor/
python3 -m http.server 8731   # http://localhost:8731/
```

주소 옵션: `?fig=chiyou`(초점) `&az=180`(돌려 보기) `&close=1&d=1.3&y=1.1`(거리) `&clean=1`(패널 숨김) `&resin=1`(레진).
