#!/usr/bin/env bash
# 시각 회귀 기준 이미지(e2e/*-snapshots)를 CI와 같은 Linux(Playwright 공식 Docker 이미지, amd64)에서 다시 만듭니다.
# 필요: Docker(colima 등). 저장소 파일(git이 아는 파일)만 컨테이너에 복사하고, 만든 기준 이미지만 되돌려 받습니다.
# CI와 다르게 나오면 GitHub Actions의 CI를 「시각 회귀 기준 이미지 다시 만들기」로 실행해 결과물(visual-snapshots-*)을 씁니다.
set -euo pipefail
cd "$(dirname "$0")/.."

PW_VERSION=$(node -p "require('@playwright/test/package.json').version")
NODE_VERSION=$(cat .nvmrc)
IMAGE="mcr.microsoft.com/playwright:v${PW_VERSION}-noble"

git ls-files -co --exclude-standard | tar -cf - -T - |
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
    } >&2
    tar -cf - e2e/*-snapshots
  " | tar -xf -
echo '기준 이미지를 다시 만들었습니다: e2e/*-snapshots'
