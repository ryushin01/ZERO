#!/usr/bin/env bash
# 시각 회귀 기준 이미지(e2e/*-snapshots)를 CI와 같은 Linux(Playwright 공식 Docker 이미지, amd64)에서 다시 만듭니다.
# 필요: Docker(colima 등). 저장소 파일(git이 아는 파일)만 컨테이너에 복사하고, 만든 기준 이미지만 되돌려 받습니다.
# CI와 다르게 나오면 GitHub Actions의 CI를 「시각 회귀 기준 이미지 다시 만들기」로 실행해 결과물(visual-snapshots-*)을 씁니다.
# -e: 명령이 실패하면 바로 멈춤 / -u: 정의하지 않은 변수를 쓰면 오류 / -o pipefail: 파이프 중간이 실패해도 실패로 봄
# 그다음 줄: 어디서 실행하든 저장소 맨 위 폴더에서 돌게 합니다.
set -euo pipefail
cd "$(dirname "$0")/.."

# 설치된 Playwright 버전과 .nvmrc의 Node.js 버전을 읽어, 같은 버전의 Docker 이미지를 고릅니다.
PW_VERSION=$(node -p "require('@playwright/test/package.json').version")
NODE_VERSION=$(cat .nvmrc)
IMAGE="mcr.microsoft.com/playwright:v${PW_VERSION}-noble"

# git이 아는 파일(추적하는 것과, 무시하지 않는 새 파일)만 tar로 묶어 컨테이너의 표준 입력으로 보냅니다.
# node_modules·dist는 보내지 않고 컨테이너 안에서 새로 설치·빌드합니다(운영체제가 달라 그대로 쓸 수 없음).
git ls-files -co --exclude-standard | tar -cf - -T - |
  # --rm: 끝나면 컨테이너를 지움 / -i: 표준 입력을 받음 / --platform linux/amd64: CI와 같은 CPU
  # --ipc=host: Chromium이 공유 메모리를 넉넉히 쓰게 함 / -e CI=: CI 변수를 비워 기준 이미지를 새로 쓸 수 있게 함
  docker run --rm -i --platform linux/amd64 --ipc=host -e CI= "$IMAGE" bash -c "
    set -euo pipefail
    mkdir -p /work && cd /work && tar -xf -
    {
      curl -fsSL https://nodejs.org/dist/latest-v${NODE_VERSION}.x/ | grep -o 'node-v${NODE_VERSION}[^\"]*-linux-x64.tar.xz' | head -1 |
        xargs -I{} curl -fsSL https://nodejs.org/dist/latest-v${NODE_VERSION}.x/{} | tar -xJ -C /opt
      export PATH=\$(echo /opt/node-v*/bin):\$PATH
      corepack enable pnpm
      pnpm install --frozen-lockfile
      pnpm build
      pnpm exec playwright test e2e/visual.spec.js e2e/storybook.spec.js --update-snapshots=all --reporter=line || true
    # 설치·빌드·테스트의 출력은 표준 오류로 보냅니다. 표준 출력에는 아래 tar(기준 이미지)만 실어야 하기 때문입니다.
    } >&2
    tar -cf - e2e/*-snapshots
  # 컨테이너가 내보낸 기준 이미지 묶음을 이 폴더에 풉니다.
  " | tar -xf -
echo '기준 이미지를 다시 만들었습니다: e2e/*-snapshots'
