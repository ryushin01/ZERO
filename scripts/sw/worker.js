// ZERO의 서비스 워커. 빌드할 때 scripts/sw/build.mjs가 이 파일 맨 위에
// `const VERSION = "…"; const PRECACHE = […];` 두 줄을 붙여 dist/sw.js로 내보냅니다.
//
// 하는 일: 한 번 방문한 뒤에는 인터넷이 끊겨도 게임이 열리게 합니다.
// - 설치할 때: 게임·백오피스 문서와 모든 화면의 코드·CSS·첫 화면 글꼴을 미리 받아 둡니다(PRECACHE).
// - 문서 요청: 네트워크 먼저, 끊겼으면 받아 둔 문서.
// - 해시가 붙은 코드·CSS·글꼴(/assets/): 받아 둔 것 먼저, 없으면 받아서 넣어 둡니다(이름이 같으면 내용도 같음).
// - 해시 없는 그림·아이콘·매니페스트: 받아 둔 것을 먼저 보여 주고, 뒤에서 새로 받아 갈아 둡니다(다음 방문에 반영).
// - 바깥 주소(Sentry 등)와 Storybook, GET이 아닌 요청은 건드리지 않습니다.
//
// 서비스 워커 안에서는 window가 없고 self가 전역입니다. 화면(DOM)을 만질 수 없고, 이벤트로만 움직입니다.

/** 미리 받아 두는 묶음의 저장소. 배포마다 이름이 달라져, 새 워커가 켜질 때 옛 것을 지웁니다. */
const SHELL = `zero-shell-${VERSION}`;
/** 쓰면서 쌓이는 저장소(그림, 글꼴 조각, 백오피스). 배포가 바뀌어도 남깁니다. */
const RUNTIME = "zero-runtime";

self.addEventListener("install", (event) => {
  // waitUntil: 이 약속이 끝날 때까지 설치가 끝난 것으로 치지 않습니다. 하나라도 받지 못하면 설치가 취소되고 다음에 다시 합니다.
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      // 새 워커가 기다리지 않고 바로 켜지게 합니다. 코드 파일은 이름에 해시가 있어 옛 화면과 섞여도 안전합니다.
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // 지난 배포의 묶음 저장소를 지웁니다(쓰면서 쌓인 저장소는 남김).
      .then((names) =>
        Promise.all(names.filter((n) => n.startsWith("zero-shell-") && n !== SHELL).map((n) => caches.delete(n))),
      )
      // 이미 열려 있는 탭도 새로 고치지 않고 이 워커가 맡습니다.
      .then(() => self.clients.claim()),
  );
});

/**
 * 받아 둔 응답을 찾을 때 Vary 헤더를 보지 않습니다. 서버가 `Vary: Origin`처럼 "요청 헤더에 따라 응답이 달라진다"고
 * 알리면, 미리 받을 때의 요청과 페이지의 요청이 헤더 하나만 달라도 "다른 응답"으로 보고 찾지 못합니다.
 * 여기서 맡는 파일은 주소가 같으면 내용도 같으므로 주소만 봅니다.
 */
const MATCH = { ignoreVary: true };

/** 받아 둔 것 먼저. 없으면 받아서 넣어 두고 돌려줍니다. */
async function cacheFirst(request) {
  const cached = await caches.match(request, MATCH);
  if (cached) return cached;
  const response = await fetch(request);
  // 정상 응답만 넣어 둡니다(404 같은 응답을 넣어 두면 계속 그 응답이 나옴).
  if (response.ok) {
    const cache = await caches.open(RUNTIME);
    // 응답 본문은 한 번만 읽을 수 있어, 넣어 둘 것은 복사본(clone)을 씁니다.
    void cache.put(request, response.clone());
  }
  return response;
}

/**
 * 받아 둔 것을 바로 돌려주고, 뒤에서 새로 받아 갈아 둡니다(stale-while-revalidate).
 * 해시 없는 파일은 같은 주소로 내용이 바뀔 수 있어, 받아 둔 것만 계속 쓰면 그림을 고쳐도 영영 옛 것이 보입니다.
 */
function staleWhileRevalidate(event) {
  const { request } = event;
  const refresh = fetch(request).then(async (response) => {
    if (response.ok) await (await caches.open(RUNTIME)).put(request, response.clone());
    return response;
  });
  // 받아 둔 것을 돌려준 뒤에도 새로 받기가 끝날 때까지 워커가 멈추지 않게 합니다. 끊겼을 때의 실패는 삼킵니다.
  event.waitUntil(refresh.catch(() => undefined));
  return caches.match(request, MATCH).then((cached) => cached ?? refresh);
}

/** 네트워크 먼저. 끊겼으면 받아 둔 문서를 돌려줍니다. */
async function networkFirst(request, fallbackUrl) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(RUNTIME);
      void cache.put(fallbackUrl, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(fallbackUrl, MATCH);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // 같은 출처만 맡습니다. Storybook은 따로 빌드한 문서라 건드리지 않습니다.
  if (url.origin !== self.location.origin || url.pathname.startsWith("/storybook/")) return;

  // 문서(주소창 이동·새로 고침)
  if (request.mode === "navigate") {
    const shell = url.pathname.startsWith("/backoffice/") ? "/backoffice/" : "/";
    // 게임과 백오피스의 문서만 맡습니다(해시 주소라 문서는 이 둘뿐).
    if (url.pathname === shell || url.pathname === `${shell}index.html`) {
      event.respondWith(networkFirst(request, shell));
    }
    return;
  }

  // 바뀌지 않는 파일: 해시가 붙은 묶음
  if (/^\/(assets|backoffice\/assets)\//.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  // 같은 주소로 바뀔 수 있는 파일: 그림, 아이콘, 매니페스트
  if (/^\/(illust|art)\//.test(url.pathname) || /\.(svg|png|webmanifest)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
