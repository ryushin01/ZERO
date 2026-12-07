/**
 * 문 앞을 떠도는 먼지(장식 canvas). 그림 파일 없이 점을 그립니다.
 * 레퍼런스처럼 층 전체는 투명도 0.3으로 두고, 점마다 흰색·흐린 하늘색으로 천천히 떠오릅니다.
 */
// 점의 색 후보("빨강,초록,파랑"). 아래에서 투명도를 붙여 rgba(...)로 씁니다.
const COLORS = ["255,255,255", "201,224,240", "191,255,255", "198,227,255", "204,230,230"];

/**
 * 먼지를 그리기 시작합니다.
 * @param {HTMLCanvasElement} canvas
 * @param {{ still?: boolean }} [options] still: 움직이지 않고 한 번만 그림(동작 줄이기)
 * @returns {() => void} 멈추기
 */
export function startDust(canvas, { still = false } = {}) {
  // 2D 그리기 도구. 얻지 못하는 환경이면 아무것도 하지 않는 "멈추기" 함수를 돌려줍니다.
  const context = canvas.getContext("2d");
  if (!context) return () => undefined;
  let width = 0;
  let height = 0;
  // 점들: 자리(x, y), 반지름(r), 투명도(a), 빠르기(vx, vy), 색
  /** @type {{ x: number, y: number, r: number, a: number, vx: number, vy: number, color: string }[]} */
  let motes = [];

  // canvas 크기를 화면에 맞추고 점을 새로 뿌립니다.
  const resize = () => {
    // 고해상도 화면에서 흐릿하지 않게 실제 픽셀 수를 늘립니다(최대 2배까지만: 그 이상은 느려지기만 함).
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    // 화면 넓이에 맞춰 점 수를 정합니다(1440×900에서 약 200개).
    const count = Math.round(Math.min(220, (width * height) / 6500));
    motes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.4 + Math.random() * 1.1,
      a: 0.25 + Math.random() * 0.75,
      vx: (Math.random() - 0.5) * 0.08,
      vy: -(0.04 + Math.random() * 0.16),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }));
  };

  // 한 장면 그리기: 지우고, 점마다 동그라미를 그립니다.
  const draw = () => {
    context.clearRect(0, 0, width, height);
    for (const mote of motes) {
      context.fillStyle = `rgba(${mote.color},${mote.a})`;
      context.beginPath();
      context.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
      context.fill();
    }
  };

  resize();
  draw();
  // 동작 줄이기면 한 번만 그리고 끝냅니다.
  if (still) return () => undefined;

  let frame = 0;
  // 한 프레임: 점을 조금씩 옮기고(화면 밖으로 나가면 반대편에서 다시 나옴) 다시 그린 뒤, 다음 프레임을 예약합니다.
  const tick = () => {
    for (const mote of motes) {
      mote.x += mote.vx;
      mote.y += mote.vy;
      if (mote.y < -4) mote.y = height + 4;
      if (mote.x < -4) mote.x = width + 4;
      else if (mote.x > width + 4) mote.x = -4;
    }
    draw();
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  window.addEventListener("resize", resize);
  // 멈추기 함수: 예약한 프레임을 취소하고 리스너를 뗍니다.
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
  };
}
