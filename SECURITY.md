# 보안 정책

## 취약점 제보

저장소 Security 탭 → Report a vulnerability(비공개 제보)로 알려 주세요. 공개 이슈에 취약점 내용을 쓰지 마세요.

- 포함할 내용: 문제가 생기는 주소(게임 또는 `/backoffice/`), 재현 순서, 예상되는 영향 범위.

## 이 프로젝트의 보안 기준

- 서버·계정·데이터베이스가 없는 정적 사이트입니다. 진행 상황은 브라우저 `localStorage`에만 저장합니다. 백오피스(`/backoffice/`)도 서버 없이 브라우저 저장소(`zero:balance`)에만 씁니다.
- 응답 헤더와 앱 문서 CSP는 `public/_headers`에 있습니다(Cloudflare Pages가 읽음): `nosniff`, Referrer-Policy, Permissions-Policy, `X-Frame-Options: SAMEORIGIN`, `Cross-Origin-Opener-Policy`, 게임(`/`)·백오피스(`/backoffice/`)별 CSP(`script-src 'self'`, 연결은 같은 출처와 게임의 Sentry 수집 주소만). CSP를 바꾸면 `e2e/security.spec.js`로 확인합니다.
- 서비스 워커(`/sw.js`)는 같은 출처의 GET 요청만 맡고(문서·묶음·그림·글꼴), 바깥 주소와 Storybook은 건드리지 않습니다. CSP는 그대로입니다(워커 스크립트는 `script-src 'self'`로 허용됨). 저장하는 것은 누구에게나 같은 정적 파일뿐이고 사용자 정보는 없습니다.
- 비밀값과 `.env`는 커밋하지 않습니다. 유료 API 키를 쓰지 않습니다. `VITE_*`는 클라이언트 번들에 실리므로 공개해도 되는 값(`VITE_SENTRY_DSN`)만 넣습니다.
- Sentry에는 오류 내용만 보내고 사용자 정보·쿠키·쿼리·브레드크럼·콜백 인수를 모으지 않습니다.
- 저장된 판·듀얼은 `isRunUsable`·`isDuelUsable`·`migrateRun`으로, 백오피스 밸런스 패치는 `parseBalance`로 검사한 뒤 씁니다(망가진 값은 버림).
- 그림은 퍼블릭 도메인·CC0·CC 자료와 허락받은 파일만 씁니다.
- 의존성은 Dependabot이 확인하고, 개발 도구가 끌어오는 간접 의존성의 보안 권고는 `pnpm-workspace.yaml`의 `overrides`로 고쳐진 버전에 맞춥니다.
