/**
 * 문 앞을 떠도는 먼지(장식 canvas). 그림 파일 없이 점을 그립니다.
 * 레퍼런스처럼 층 전체는 투명도 0.3으로 두고, 점마다 흰색·흐린 하늘색으로 천천히 떠오릅니다.
 */

const COLORS = ["255,255,255", "201,224,240", "191,255,255", "198,227,255", "204,230,230"];

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ still?: boolean }} [options] still: 움직이지 않고 한 번만 그림(동작 줄이기)
 * @returns {() => void} 멈추기
 */
export function startDust(canvas, { still = false } = {}) {
  const context = canvas.getContext("2d");
  if (!context) return () => undefined;
  let width = 0;
  let height = 0;
  /** @type {{ x: number, y: number, r: number, a: number, vx: number, vy: number, color: string }[]} */
  let motes = [];

  const resize = () => {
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
  if (still) return () => undefined;

  let frame = 0;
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
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
  };
}
