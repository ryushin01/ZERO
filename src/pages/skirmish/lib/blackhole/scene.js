// @ts-nocheck
// 장면: 스크롤(S.p)에 따라 블랙홀과 여섯 세계를 오가는 그리기·움직임·소리·조작
// 원본: https://zero.humanisedigital.com/ (Humanise Digital). 쓰도록 허락받은 작품을 ZERO의 인트로로 옮긴 것입니다.
// 모양과 움직임이 원본과 어긋나지 않게 계산식과 짧은 이름을 그대로 두었습니다. 옮기며 바꾼 것은 docs/skirmish-intro.md에 적었습니다.
import { createBase } from "./base.js";

export function createScene(env) {
  const base = createBase(env);
  const {
    TAU,
    cl,
    mix,
    ss,
    ez,
    v3,
    QS,
    CAP,
    gl,
    HF,
    PAR,
    PHONE,
    CALM,
    SOFT,
    NP,
    COLD,
    MK,
    prog,
    use,
    f1,
    f2,
    f3,
    f4,
    m3,
    tex,
    NS,
    rnd,
    nz,
    gs,
    HD,
    FSV,
    PVS,
    SIM,
    PFS,
    BGSRC,
    DOWN,
    UPS,
    WIN,
    FINS,
    PW,
    PH,
    TX,
    texNear,
    NXT,
    build,
    D,
    handSD,
    wallT,
    LETC,
    walkers,
    FTX,
    faceT,
    folk,
    CB,
    cityBake,
    faceD,
    earthD,
  } = base;
  const cv = env.gl.canvas,
    ROOT = env.root,
    TXT = env.text,
    WORKER = { w: null },
    STOP = new AbortController();
  const listen = (target, type, handler, options) =>
    target.addEventListener(type, handler, {
      ...(options === true ? { capture: true } : options),
      signal: STOP.signal,
    });
  const raf = (f) => (STOP.signal.aborted ? 0 : requestAnimationFrame(f));
  const WORLDS = [
    { id: 4, m: -35, c: "#ffd9a8" },
    { id: 5, m: 23, c: "#ffb26b" },
    { id: 2, m: 24, c: "#b79bff" },
    { id: 6, m: 20.8, c: "#9cc0ff" },
    { id: 17, m: 17, c: "#7fe3d4" },
    { id: 7, m: 12.9, c: "#ffc266" },
    { id: 14, m: -9, c: "#d8c46a" },
    { id: 15, m: -8.9, c: "#ff9d8a" },
    { id: 16, m: -8, c: "#8fe0a8" },
    { id: 8, m: -6, c: "#74e6d2" },
    { id: 18, m: -5.5, c: "#9fe07a" },
    { id: 9, m: -1, c: "#6fc3ff" },
    { id: 10, m: 1, c: "#d4dd7a" },
    { id: 19, m: 0.4, c: "#e3b27a" },
    { id: 20, m: 4, c: "#ff8a4a" },
    { id: 21, m: 1.2, c: "#c9b6e6" },
    { id: 11, m: 0.5, c: "#ff9a5c" },
    { id: 12, m: 0.2, c: "#f0a070" },
    { id: 13, m: 7.1, c: "#8db4ff" },
    { id: 0, m: -0.6, c: "#ffb48a" },
    { id: 1, m: 21, c: "#a9b9ff" },
    { id: 3, m: 9, c: "#ff7a5a" },
  ];
  WORLDS.forEach((w) => Object.assign(w, TXT.worlds[w.id]));
  const WD = {};
  WORLDS.forEach((w) => {
    const h = parseInt(w.c.slice(1), 16);
    w.rgb = [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
    WD[w.id] = w;
  });
  const AGES = [[4], [5, 7], [16, 8], [9, 20], [11, 21, 12], [0, 13], [3]].map((L) => ({ ...WD[L[0]], L }));
  const NA = AGES.length,
    GROW = [0.925, 0.945, 0.968, 0.997, 1, 1, 1.08];
  const WHEN = [13.8e9, 13.8e9, 4.25e9, 5e8, 8e6, 0, -1e14];
  const yrs = (y) => TXT.years(y);
  const dateAt = (i, x) => {
    const a = AGES[i].id === 11 ? 3e5 : WHEN[i],
      b = WHEN[i + 1];
    if (b === undefined) return "";
    if (a === b) return yrs(a);
    const g = (v) => Math.log10(Math.max(1, Math.abs(v)));
    return a > 4e9 && b > 4e9
      ? yrs(mix(a, b, x))
      : b < 0
        ? yrs(-Math.pow(10, mix(g(a), g(b), x)))
        : yrs(Math.pow(10, mix(g(a), g(b), x)));
  };
  const growAt = (p) => {
    p = ((p % NA) + NA) % NA;
    const i = Math.floor(p),
      f = p - i;
    return mix(GROW[i], GROW[(i + 1) % NA], f * f * (3 - 2 * f));
  };
  const ANG = (i) => ((((i % NA) + NA) % NA) / NA) * TAU;
  const DIR = (i) => {
    const a = AGES[((i % NA) + NA) % NA].m,
      b = AGES[(((i + 1) % NA) + NA) % NA].m;
    return b > a ? 1 : -1;
  };
  const ELS = {
    4: [
      [TXT.controls["Spin"], 2],
      [TXT.controls["Blueshift"], "#6f9dff"],
      [TXT.controls["Lost light"], 4, "#ffe2b8", 1.2],
    ],
    5: [
      [TXT.controls["Sound waves"], 6],
      [TXT.controls["Cooling"], "#ff4a2a"],
      [TXT.controls["Photons"], 4, "#fff0d0", 1.6],
    ],
    2: [
      [TXT.controls["Dark energy"], 6],
      [TXT.controls["X-rays"], "#58e0ff"],
      [TXT.controls["Gas"], 3, "#ff9ad8", 0.7],
    ],
    6: [
      [TXT.controls["Spin"], 2],
      [TXT.controls["Starburst"], "#ff6fae"],
      [TXT.controls["Halo stars"], 3, "#cfe0ff", 0.4],
    ],
    17: [
      [TXT.controls["Shock wave"], 6],
      [TXT.controls["Oxygen glow"], "#38f0c8"],
      [TXT.controls["Iron dust"], 4, "#ffb070", 1],
    ],
    7: [
      [TXT.controls["Turbulence"], 3],
      [TXT.controls["Infrared"], "#ff3a4e"],
      [TXT.controls["Solar wind"], 4, "#ffe6a8", 1.8],
    ],
    14: [
      [TXT.controls["Boil"], 4],
      [TXT.controls["Lightning"], "#9a86ff"],
      [TXT.controls["Ash"], 1, "#d8cdb8", 0.35],
    ],
    15: [
      [TXT.controls["Heat"], 4],
      [TXT.controls["Ultraviolet"], "#8a5cff"],
      [TXT.controls["Salt"], 3, "#ffffff", 0.8],
    ],
    16: [
      [TXT.controls["Tide"], 1],
      [TXT.controls["Sunlight"], "#ffcf6a"],
      [TXT.controls["Minerals"], 3, "#ffc48a", 0.7],
    ],
    8: [
      [TXT.controls["Current"], 1],
      [TXT.controls["Fluorescence"], "#5cff7a"],
      [TXT.controls["Nutrients"], 3, "#ffd98a", 0.8],
    ],
    18: [
      [TXT.controls["Waves"], 1],
      [TXT.controls["Sunlight"], "#ffdf7a"],
      [TXT.controls["Oxygen"], 2, "#d8fff0", 0.55],
    ],
    9: [
      [TXT.controls["Current"], 1],
      [TXT.controls["Moonlight"], "#7ea6ff"],
      [TXT.controls["Plankton"], 3, "#6affe0", 0.7],
    ],
    10: [
      [TXT.controls["Wind"], 1],
      [TXT.controls["Moonlight"], "#86a8ff"],
      [TXT.controls["Spores"], 2, "#fff0a8", 0.22],
    ],
    19: [
      [TXT.controls["Surf"], 1],
      [TXT.controls["Dusk"], "#ff6a4a"],
      [TXT.controls["Rain"], 1, "#bcd8ff", 4.2],
    ],
    20: [
      [TXT.controls["Aftershock"], 4],
      [TXT.controls["Firestorm"], "#ff4418"],
      [TXT.controls["Embers"], 2, "#ff9a4a", 0.5],
    ],
    21: [
      [TXT.controls["Wind"], 1],
      [TXT.controls["Moonlight"], "#8fa6ff"],
      [TXT.controls["Ashfall"], 1, "#e8e0f0", 0.42],
    ],
    11: [
      [TXT.controls["Wind"], 1],
      [TXT.controls["Moonlight"], "#7d9cff"],
      [TXT.controls["Fireflies"], 3, "#e8ff8a", 0.8],
    ],
    12: [
      [TXT.controls["Draught"], 1],
      [TXT.controls["Daylight"], "#a8c8ff"],
      [TXT.controls["Sparks"], 2, "#ffb060", 0.7],
    ],
    13: [
      [TXT.controls["Solar storm"], 6],
      [TXT.controls["Aurora"], "#3cff9a"],
      [TXT.controls["Satellites"], 5, "#ffffff", 1],
    ],
    0: [
      [TXT.controls["Breath"], 6],
      [TXT.controls["Neon"], "#ff4fc0"],
      [TXT.controls["Static"], 2, "#a8d4ff", 0.8],
    ],
    1: [
      [TXT.controls["Slingshot"], 2],
      [TXT.controls["Nebula light"], "#ff78c8"],
      [TXT.controls["Probes"], 3, "#ffffff", 1.2],
    ],
    3: [
      [TXT.controls["Tide"], 5],
      [TXT.controls["Last flare"], "#ffe0a0"],
      [TXT.controls["Embers"], 2, "#ff7a4a", 0.3],
    ],
  };
  const hx = (h) => {
    h = parseInt(h.slice(1), 16);
    return [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  };
  const FLY = {
    4: { L: 4, s: [1, 1] },
    5: { L: 4, s: [1.4, 1] },
    2: { L: 4.8, s: [1.2, 0.8], ob: 1 },
    6: { L: 4.8, s: [1.9, 1.1], ob: 1 },
    17: { L: 5.2, s: [1.5, 0.9], ob: 1 },
    7: { L: 5, s: [1.8, 0.8], ob: 1 },
    14: { L: 3.2, s: [0.8, 0.6] },
    15: { L: 3.6, s: [1.6, 1] },
    16: { L: 3.4, s: [1.3, 0.9] },
    8: { L: 4.8, s: [1.5, 0.9], ob: 1 },
    18: { L: 3.2, s: [0.9, 0], d: [0, -0.29, -1] },
    9: { L: 3.4, s: [1.3, 0.8] },
    10: { L: 3, s: [0.9, 0] },
    19: { L: 3, s: [0.25, 0.1], d: [-0.62, 0.66, -0.42] },
    20: { L: 4, s: [1, 1] },
    21: { L: 3.1, s: [0.25, 0], d: [0, 0.27, -1] },
    11: { L: 3.2, s: [0.9, 0] },
    12: { L: 4.8, s: [0.7, 0.4], ob: 1 },
    13: { L: 4, s: [1, 1] },
    0: { L: 4, s: [1.5, 0.5] },
    1: { L: 4, s: [1.2, 0.8] },
    3: { L: 5.4, s: [1.6, 0.8], ob: 1 },
  };
  const MORE = {
    4: [
      [TXT.controls["Twist space"], 3],
      [TXT.controls["Infrared"], 1],
    ],
    5: [
      [TXT.controls["Expansion"], 1],
      [TXT.controls["Microwaves"], 1],
    ],
    2: [
      [TXT.controls["Stretch"], 1],
      [TXT.controls["Dark matter"], 4],
    ],
    6: [
      [TXT.controls["All at once"], 6],
      [TXT.controls["Infrared"], 1],
    ],
    17: [
      [TXT.controls["Blast"], 1],
      [TXT.controls["X-ray"], 2],
    ],
    7: [
      [TXT.controls["Collapse"], 2],
      [TXT.controls["Magnetism"], 4],
    ],
    14: [
      [TXT.controls["Split apart"], 4],
      [TXT.controls["Spectrum"], 3],
    ],
    15: [
      [TXT.controls["Layers"], 5],
      [TXT.controls["X-ray"], 2],
    ],
    16: [
      [TXT.controls["Unwind"], 3],
      [TXT.controls["X-ray"], 2],
    ],
    8: [
      [TXT.controls["Divide"], 6],
      [TXT.controls["Prism"], 3],
    ],
    18: [
      [TXT.controls["Layers"], 5],
      [TXT.controls["Heat"], 1],
    ],
    9: [
      [TXT.controls["Shoal"], 6],
      [TXT.controls["Sonar"], 4],
    ],
    10: [
      [TXT.controls["Open out"], 1],
      [TXT.controls["Prism"], 3],
    ],
    19: [
      [TXT.controls["Undertow"], 3],
      [TXT.controls["Heat"], 1],
    ],
    20: [
      [TXT.controls["Shatter"], 4],
      [TXT.controls["Infrared"], 1],
    ],
    21: [
      [TXT.controls["Echoes"], 6],
      [TXT.controls["Contours"], 4],
    ],
    11: [
      [TXT.controls["Generations"], 6],
      [TXT.controls["Heat"], 1],
    ],
    12: [
      [TXT.controls["Crumble"], 4],
      [TXT.controls["X-ray"], 2],
    ],
    13: [
      [TXT.controls["Unfold"], 5],
      [TXT.controls["Heat"], 1],
    ],
    0: [
      [TXT.controls["Many lives"], 6],
      [TXT.controls["X-ray"], 2],
    ],
    1: [
      [TXT.controls["Warp"], 3],
      [TXT.controls["Radio"], 4],
    ],
    3: [
      [TXT.controls["Collapse"], 2],
      [TXT.controls["Spectrum"], 3],
    ],
  };
  for (const k in MORE) ELS[k].push(...MORE[k]);
  const ART = TXT.walls;
  const EVO = TXT.walkers;
  const evoE = (t) => {
    const c = ((t % 34) + 34) % 34,
      p = c / 5,
      k = Math.min(5, Math.floor(p));
    return c > 30 ? 5 * (1 - ss(31.5, 34, c)) : Math.min(5, k + (k < 5 ? ss(0.72, 1, p - k) : 0));
  };
  const Snd = (() => {
    let C,
      out,
      an,
      vol = 1,
      bus,
      rev,
      on = false,
      ready = false;
    const V = [],
      st = {};
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const SC = [64, 67, 69, 71, 74, 76, 79, 81, 83, 86];
    const set = (p, v, t = 0.12) => p.setTargetAtTime(v, C.currentTime, t);
    const G = (v, to) => {
        const g = C.createGain();
        g.gain.value = v;
        to && g.connect(to);
        return g;
      },
      F = (t, f, q, to) => {
        const b = C.createBiquadFilter();
        b.type = t;
        b.frequency.value = f;
        b.Q.value = q;
        to && b.connect(to);
        return b;
      };
    let nb;
    function init() {
      C = new (window.AudioContext || webkitAudioContext)();
      out = G(0);
      const lim = C.createDynamicsCompressor();
      lim.threshold.value = -10;
      lim.ratio.value = 12;
      lim.attack.value = 0.004;
      lim.release.value = 0.2;
      out.connect(lim);
      lim.connect(C.destination);
      an = C.createAnalyser();
      an.fftSize = 512;
      an.smoothingTimeConstant = 0.55;
      an.minDecibels = -86;
      an.maxDecibels = -22;
      lim.connect(an);
      st.lp = F("lowpass", 19000, 0.4, out);
      bus = G(1, st.lp);
      const L = (C.sampleRate * 5) | 0,
        ir = C.createBuffer(2, L, C.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < L; i++) {
          const t = i / C.sampleRate;
          lp += (Math.random() * 2 - 1 - lp) * (0.5 * Math.exp(-t) + 0.04);
          d[i] = lp * Math.exp(-t * 1.0) * Math.min(1, t * 30) * 0.6;
        }
      }
      const cv = C.createConvolver();
      cv.buffer = ir;
      rev = G(1);
      rev.connect(cv);
      cv.connect(G(0.9, bus));
      nb = C.createBuffer(1, C.sampleRate * 3, C.sampleRate);
      {
        const d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      st.sh = G(0.1, bus);
      st.sh.connect(G(0.5, rev));
      for (let i = 0; i < 9; i++) {
        const o = C.createOscillator(),
          g = G(0, st.sh);
        o.type = i < 4 ? "triangle" : "sine";
        o.connect(g);
        o.start();
        V.push({ o, g, i });
      }
      st.pf = F("lowpass", 420, 0.6);
      st.pg = G(0.045, bus);
      st.pf.connect(st.pg);
      st.pf.connect(G(0.05, rev));
      st.pad = [40, 47, 52, 55, 59, 66].map((m, i) =>
        [-6, 6].map((d) => {
          const o = C.createOscillator();
          o.type = "sawtooth";
          o.frequency.value = hz(m);
          o.detune.value = d + i;
          const p = C.createStereoPanner();
          p.pan.value = Math.sign(d) * (0.2 + i * 0.1);
          o.connect(p);
          p.connect(st.pf);
          o.start();
          return o;
        }),
      );
      st.gr = [1, 2, 3, 4, 5].map(() => G(0));
      st.gr.forEach((g, i) => {
        g.connect(G(i === 0 || i === 3 ? 0.9 : 0.45, bus));
        g.connect(G(i === 0 || i === 3 ? 0.15 : 0.8, rev));
      });
      st.vx = [];
      const V_ = (t, k, o, to, d = 0) => {
          const q = C.createOscillator();
          q.type = t;
          q.detune.value = d;
          q.connect(to);
          q.start();
          st.vx.push([q, k, o]);
          return q;
        },
        LF = (f, d, p) => {
          const q = C.createOscillator();
          q.frequency.value = f;
          q.connect(G(d, p));
          q.start();
        };
      {
        const f = F("lowpass", 190, 0.7, st.gr[0]);
        V_("sawtooth", 0, 0, f, -4);
        V_("sawtooth", 1, -12, f, 5);
      }
      {
        const a = F("bandpass", 620, 3.5, st.gr[1]),
          b = F("bandpass", 1130, 5, G(0.6, st.gr[1]));
        [3, 4, 5].forEach((k, i) =>
          [-7, 8].forEach((d) => {
            const q = V_("sawtooth", k, 0, a, d + i);
            q.connect(b);
            if (d > 0) LF(4.6 + i * 0.35, 5, q.detune);
          }),
        );
      }
      [
        [2, 24, 0.11],
        [4, 12, 0.17],
        [5, 12, 0.13],
      ].forEach(([k, o, f]) => {
        const g = G(0.5, st.gr[2]);
        LF(f, 0.5, g.gain);
        V_("sine", k, o, g);
      });
      {
        const g = G(0.35, st.gr[3]);
        LF(1.0, 0.35, g.gain);
        const f = F("lowpass", 300, 0.8, g);
        V_("triangle", 0, 0, f);
        V_("triangle", 1, 0, f);
      }
      {
        const f = F("lowpass", 2600, 0.5, st.gr[4]);
        V_("sawtooth", 5, 12, f, -5);
        V_("sawtooth", 4, 12, f, 6);
      }
      const n = C.createBufferSource();
      n.buffer = nb;
      n.loop = true;
      st.af = F("bandpass", 300, 0.7);
      st.ag = G(0.0, bus);
      n.connect(st.af);
      st.af.connect(st.ag);
      st.af.connect(G(0.02, rev));
      n.start();
      st.sub = C.createOscillator();
      st.sub.frequency.value = hz(28);
      st.sg = G(0.16, bus);
      st.sub.connect(st.sg);
      st.sub.start();
      ready = true;
    }
    const CH = [
      [40, 47, 52, 55, 59, 66],
      [45, 52, 57, 59, 64, 67],
      [36, 43, 52, 55, 59, 62],
      [38, 45, 50, 54, 57, 64],
      [28, 40, 47, 52, 59, 64],
      [43, 50, 55, 59, 62, 69],
      [40, 47, 54, 55, 59, 64],
      [45, 52, 55, 60, 64, 67],
      [36, 43, 50, 55, 59, 64],
      [38, 45, 54, 57, 61, 64],
      [43, 50, 57, 59, 62, 66],
      [45, 52, 57, 60, 64, 71],
      [40, 47, 52, 55, 62, 67],
      [36, 48, 52, 59, 62, 67],
      [33, 45, 52, 55, 58, 64],
      [41, 48, 53, 57, 60, 67],
      [43, 50, 55, 59, 64, 67],
      [31, 43, 50, 57, 60, 66],
      [41, 48, 55, 60, 62, 69],
      [38, 45, 52, 57, 59, 64],
      [30, 42, 49, 52, 57, 63],
      [40, 47, 54, 57, 61, 64],
    ];
    function age(i) {
      if (!ready) return;
      const c = CH[i],
        t = C.currentTime;
      st.pad.forEach((q, k) => q.forEach((o) => o.frequency.setTargetAtTime(hz(c[k]), t, 0.8)));
      st.vx.forEach(([o, k, d]) => o.frequency.setTargetAtTime(hz(c[k] + d), t, 0.9));
      let r = c[0];
      while (r > 34) r -= 12;
      st.sub.frequency.setTargetAtTime(hz(r < 28 ? r + 12 : r), t, 0.5);
    }
    function pluck(m, v = 0.15, pan = 0, br = 0.5) {
      if (!ready || !on) return;
      const t = C.currentTime + 0.005,
        p = C.createStereoPanner();
      p.pan.value = cl(pan, -1, 1);
      p.connect(G(0.85, out));
      p.connect(G(1.1, rev));
      const f = hz(m),
        F = C.createBiquadFilter(),
        g = G(0, p);
      F.type = "lowpass";
      F.Q.value = 1.4;
      F.frequency.setValueAtTime(Math.min(6500, f * (9 + 14 * br)), t);
      F.frequency.exponentialRampToValueAtTime(Math.max(420, f * 2.6), t + 1.5);
      F.connect(g);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0004, t + 3.6);
      for (const [ty, k, a] of [
        ["sawtooth", 1, 0.55],
        ["sawtooth", 1.0035, 0.45],
        ["sine", 0.5, 0.4],
        ["triangle", 2, 0.55],
        ["sine", 4.01, 0.16],
      ]) {
        const q = C.createOscillator(),
          e = G(a, F);
        q.type = ty;
        q.frequency.setValueAtTime(f * k * 1.018, t);
        q.frequency.exponentialRampToValueAtTime(f * k, t + 0.09);
        q.connect(e);
        q.start(t);
        q.stop(t + 3.7);
      }
    }
    function bell(m, v = 0.12, pan = 0, k = 1) {
      if (!ready || !on) return;
      const t = C.currentTime + 0.01,
        p = C.createStereoPanner();
      p.pan.value = cl(pan, -1, 1);
      p.connect(G(0.6, bus));
      p.connect(G(0.9, rev));
      for (const [f, a, d] of [
        [1, 1, 2.6],
        [2.003, 0.35, 1.6],
        [3.01, 0.12, 0.8],
        [5.4, 0.05, 0.3],
      ]) {
        const o = C.createOscillator(),
          g = G(0, p);
        o.frequency.value = hz(m) * f;
        o.connect(g);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v * a, t + 0.006 + 0.05 * (1 - k));
        g.gain.exponentialRampToValueAtTime(0.0004, t + d);
        o.start(t);
        o.stop(t + d + 0.05);
      }
    }
    function thud(v = 0.5) {
      if (!ready || !on) return;
      const t = C.currentTime + 0.01,
        o = C.createOscillator(),
        g = G(0, bus);
      g.connect(G(0.4, rev));
      o.frequency.setValueAtTime(92, t);
      o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.6);
      o.connect(g);
      o.start(t);
      o.stop(t + 1.7);
    }
    function frame(p, sp, s, e) {
      if (!ready || C.state !== "running") return;
      const ph = ((((p / NA) * 4) % 1) + 1) % 1;
      for (const v of V) {
        const x = (v.i + ph) / 9;
        set(v.o.frequency, hz(16 + (v.i + ph) * 12), 0.03);
        set(
          v.g.gain,
          Math.pow(Math.sin(Math.PI * x), 2.2) * (0.1 + 0.75 * Math.min(1, sp)) * (v.i < 2 ? 1.2 : 0.7),
          0.08,
        );
      }
      set(st.ag.gain, 0.012 + 0.11 * Math.min(1, sp), 0.1);
      set(st.af.frequency, 260 + 1900 * Math.min(1, sp), 0.12);
      const pm = ((p % NA) + NA) % NA,
        q = Math.max(0, 1 - Math.min(pm, NA - pm) * 2.2);
      set(st.pg.gain, 0.045 * (1 - q), 0.15);
      set(st.sg.gain, 0.16 + 0.12 * q, 0.15);
      set(st.pf.frequency, 340 + 500 * e + 900 * Math.min(1, sp), 0.2);
    }
    const GV = [0.115, 0.13, 0.045, 0.125, 0.014];
    let gk = "";
    const grow = (n, m) => {
      if (!ready) return;
      const k = n + "|" + m.toFixed(1);
      if (k === gk) return;
      gk = k;
      st.gr.forEach((g, i) =>
        g.gain.setTargetAtTime(n >= i + 2 ? GV[i] * m : 0, C.currentTime, m < 0.05 ? 0.12 : m > 1 ? 0.8 : 2.2),
      );
    };
    const hush = (x, t = 0.2) => {
      if (ready) bus.gain.setTargetAtTime(x ? 0 : 1, C.currentTime, t / 3);
    };
    const air = (a, b, d, pan = 0) => {
      if (!ready || !on) return;
      const t = C.currentTime + 0.01,
        s = C.createBufferSource(),
        f = F("bandpass", a, 1.3),
        g = G(0),
        p = C.createStereoPanner();
      s.buffer = nb;
      s.connect(f);
      f.connect(g);
      g.connect(p);
      p.connect(G(0.7, bus));
      p.connect(G(0.6, rev));
      p.pan.setValueAtTime(cl(pan, -1, 1), t);
      p.pan.linearRampToValueAtTime(0, t + d);
      f.frequency.setValueAtTime(a, t);
      f.frequency.exponentialRampToValueAtTime(b, t + d * 0.85);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.22, t + d * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0005, t + d * 1.15);
      s.start(t);
      s.stop(t + d * 1.2);
    };
    const bub = (r = 0.01, pan = 0) => {
      if (!ready || !on) return;
      const t = C.currentTime + 0.01 + Math.random() * 0.05,
        o = C.createOscillator(),
        g = G(0),
        p = C.createStereoPanner(),
        f = cl(5.2 / Math.max(0.007, r), 95, 620) * (0.9 + 0.2 * Math.random()),
        d = 0.07 + r * 2.2;
      p.pan.value = cl(pan + (Math.random() - 0.5) * 0.5, -1, 1);
      o.connect(g);
      g.connect(p);
      p.connect(G(0.55, bus));
      p.connect(G(0.5, rev));
      o.frequency.setValueAtTime(f * 0.72, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.5, t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05 + r * 0.9, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0004, t + d + 0.05);
      o.start(t);
      o.stop(t + d + 0.08);
    };
    let wl = null;
    const whirl = (x) => {
      if (!ready) return;
      if (!wl) {
        if (!x) return;
        const s = C.createBufferSource(),
          f = F("lowpass", 150, 1.1),
          g = G(0),
          l = C.createOscillator(),
          lg = G(38);
        s.buffer = nb;
        s.loop = true;
        l.frequency.value = 0.62;
        l.connect(lg);
        lg.connect(f.frequency);
        s.connect(f);
        f.connect(g);
        g.connect(G(0.9, bus));
        g.connect(G(0.4, rev));
        s.start();
        l.start();
        wl = { f, g };
      }
      wl.g.gain.setTargetAtTime(on ? 0.2 * x : 0, C.currentTime, 0.12);
      wl.f.frequency.setTargetAtTime(130 + 170 * x, C.currentTime, 0.2);
    };
    const still = (x) => {
      if (!ready) return;
      const t = C.currentTime;
      st.lp.frequency.cancelScheduledValues(t);
      st.lp.frequency.setTargetAtTime(x ? 240 : 19000, t, x ? 0.07 : 0.35);
    };
    const sink = (x) => {
      if (!ready) return;
      const t = C.currentTime;
      st.lp.frequency.cancelScheduledValues(t);
      st.lp.frequency.setTargetAtTime(x ? 760 : 19000, t, x ? 0.45 : 0.5);
    };
    let hum = null;
    const media = () => {
      const n = navigator;
      if (n.audioSession) {
        try {
          n.audioSession.type = on ? "playback" : "auto";
        } catch (e) {}
        return;
      }
      if (!(/iP(hone|ad|od)/.test(n.userAgent) || (n.platform === "MacIntel" && n.maxTouchPoints > 1))) return;
      if (!hum && on) {
        const N = 4000,
          b = new Uint8Array(44 + N),
          d = new DataView(b.buffer),
          w = (o, s) => [...s].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
        w(0, "RIFF");
        d.setUint32(4, 36 + N, true);
        w(8, "WAVEfmt ");
        d.setUint32(16, 16, true);
        d.setUint16(20, 1, true);
        d.setUint16(22, 1, true);
        d.setUint32(24, 8000, true);
        d.setUint32(28, 8000, true);
        d.setUint16(32, 1, true);
        d.setUint16(34, 8, true);
        w(36, "data");
        d.setUint32(40, N, true);
        b.fill(128, 44);
        hum = new Audio(URL.createObjectURL(new Blob([b], { type: "audio/wav" })));
        hum.loop = true;
        hum.setAttribute("playsinline", "");
      }
      if (hum) {
        if (on) {
          const q = hum.play();
          q && q.catch(() => {});
        } else hum.pause();
      }
    };
    let doze = false,
      ck = 0,
      cy = 0;
    const calls = (q) => {
        q && q.catch && q.catch(() => {});
      },
      drowsy = (x) => {
        if (x === doze) return;
        doze = x;
        Sonic.turned();
      };
    const rouse = (tries, again) => {
      if (!C || !on || document.hidden) return;
      if (navigator.audioSession)
        try {
          navigator.audioSession.type = "auto";
        } catch (e) {}
      media();
      if (again && C.state === "running") calls(C.suspend());
      calls(C.resume());
      const a = C.currentTime;
      clearTimeout(ck);
      ck = setTimeout(() => {
        if (!on || document.hidden) return;
        if (C.state === "running" && C.currentTime - a > 0.08) {
          drowsy(false);
          return;
        }
        if (tries > 0) rouse(tries - 1, true);
        else drowsy(true);
      }, 500);
    };
    const wake = () => {
      if (!C || !on || document.hidden) return;
      if (hum && hum.paused) media();
      if (doze) {
        const n = performance.now();
        if (n - cy > 350) {
          cy = n;
          rouse(0, true);
        } else calls(C.resume());
      } else if (C.state !== "running") rouse(1);
    };
    for (const e of ["touchend", "pointerup", "click", "keydown"])
      listen(window, e, wake, { capture: true, passive: true });
    listen(document, "visibilitychange", () => {
      if (!C || !on) return;
      if (document.hidden) {
        clearTimeout(ck);
        hum && hum.pause();
        calls(C.suspend());
      } else rouse(2);
    });
    listen(window, "pageshow", (e) => {
      if (e.persisted) rouse(2);
    });
    listen(window, "focus", () => {
      if (C && on && C.state !== "running") rouse(2);
    });
    return {
      bub,
      whirl,
      pre() {
        if (!C)
          try {
            init();
          } catch (e) {}
      },
      grow,
      hush,
      still,
      sink,
      air,
      toggle(x) {
        on = x === undefined ? !on : x;
        if (!on) {
          clearTimeout(ck);
          doze = false;
        }
        media();
        if (!C) init();
        const q = C.resume();
        q && q.catch && q.catch(() => {});
        set(out.gain, on ? 0.9 * vol : 0, 0.25);
        return on;
      },
      level(v) {
        vol = v;
        if (ready && on) set(out.gain, 0.9 * v, 0.06);
      },
      get vol() {
        return vol;
      },
      get an() {
        return an;
      },
      age,
      bell,
      pluck,
      thud,
      frame,
      get on() {
        return on;
      },
      get doze() {
        return doze;
      },
      SC,
      get C() {
        return C;
      },
    };
  })();
  const BUB =
    WIN.slice(0, WIN.indexOf("vec2 u_(float a)")) +
    `uniform vec4 uSk,uHq;uniform vec3 uBx;uniform float uPass,uW,uSd,uRl,uZg;
void main(){vec2 q=(uv*2.-1.)*uVw,d=q-uC.xy;float r=uC.z,t=uT+uSd*7.3;int w=int(uW+.5);
  {vec2 s=uSk.xy;float m=uSk.z;float p=dot(d,s);vec2 o=d-s*p;d=s*p/(1.+m)+o*(1.+m*.55);}
  float L=length(d),a=atan(d.y,d.x),l=L/r;if(l>1.75)discard;vec2 u=d/max(L,1e-4),u0=u;mat2 rl=R(uRl);u=rl*u;a=atan(u.y,u.x);
  float n1=N(vec3(u*.9,t*.16)).x-.5,n2=N(vec3(u*2.3,t*.26)).y-.5,R=1.;
  if(w==0)R=1.+.035*sin(t*1.1)+.05*n2;
  else if(w==1){vec2 e=mat2(cos(.3),sin(.3),-sin(.3),cos(.3))*u;R=1.03-.15*e.y*e.y+.02*n1;}
  else if(w==2)R=1.+.045*cos(2.*a-t*.55)+.018*cos(4.*a+t*.8);
  else if(w==3){float dv=.5-.5*cos(t*.42);dv*=dv*dv;R=1.+.13*n1+.075*n2+.16*dv*(abs(u.x)*1.5-.75);}
  else if(w==4)R=1.+.05*n1+.022*sin(a*3.+t*1.3)*(1.-u.y)*.6-.05*max(0.,u.y);
  else if(w==5)R=1.+.075*max(0.,u.y)*(N(vec3(u.x*1.9,t*.7,2.)).x-.25)+.03*n1;
  else if(w==6){float h=fract(t*.9);R=1.+.022*(exp(-pow((h-.10)*16.,2.))+.6*exp(-pow((h-.32)*16.,2.)));}
  else R=.95+.045*abs(n2)-.03*sin(t*.5);
  l/=R;float px=(l-1.)*r,so=.0030+uBx.x*.055,al=smoothstep(so,-so,px)*uC.w,ll=min(l,1.),z=sqrt(max(0.,1.-ll*ll));vec3 n=vec3(u0*ll,z);vec2 p=u*ll;u=u0;float hv=uHv;
  vec3 warm=vec3(1.,.70,.42);vec2 hd=uHq.xy-uC.xy;float hl=length(hd);vec2 hu=hd/max(hl,1e-3);
  if(uPass<.5){if(px>.02)discard;
    vec2 b=q-u*r*(pow(ll,3.)*.75)-d*.35;vec3 c=texture(uS,(b/uVw)*.5+.5).rgb*(.55-.25*ll);
    vec3 f=vec3(0.);
    if(w==0){vec4 m=N(vec3(p*1.6+n1,t*.07));f=mix(vec3(.55,.20,.62),vec3(1.,.62,.34),m.x)*pow(m.y*1.25,3.)*(.25+.55*z)*.55;}
    else if(w==1){vec2 e=mat2(cos(.3),sin(.3),-sin(.3),cos(.3))*p;f=warm*(exp(-e.y*e.y*22.)*.16+exp(-dot(e,e)*7.)*.20);}
    else if(w==2){float s=sin((p.x*.9+p.y*.5)*7.+t*.5+n1*4.);f=mix(vec3(.05,.24,.26),vec3(.16,.22,.42),.5+.5*s)*(.16+.20*z)*(.8+.4*s);}
    else if(w==3){vec4 m=N(vec3(p*1.2,t*.10));f=mix(vec3(.02,.22,.20),vec3(.10,.42,.30),m.x)*(.15+.45*m.y*m.y)*(.5+.5*z);}
    else if(w==4){float lv=.36+uSk.w*p.x*1.5+.030*sin(p.x*8.+t*1.7)+.018*sin(p.x*15.-t*2.3);float sf=mix(p.y-lv,length(p-.07*vec2(sin(t*.5),cos(t*.41)))-.66-.05*sin(a*2.+t*.9)-.035*sin(a*3.-t*1.3),uZg),in_=smoothstep(.012,-.012,sf);float ca=pow(1.-abs(N(vec3(p*vec2(2.1,1.5)+vec2(t*.04,0.),t*.16)).x-.5)*2.,9.);float ray=pow(.5+.5*sin(p.x*9.+p.y*3.+n1*3.+t*.3),4.)*smoothstep(-.9,.4,p.y);
      f=in_*(mix(vec3(.004,.035,.075),vec3(.03,.22,.30),smoothstep(-1.,.45,p.y))+vec3(.20,.55,.62)*(ca*.18+ray*.10)*smoothstep(-.8,.5,p.y))+vec3(.55,.95,1.)*exp(-pow(sf*46.,2.))*.42;c*=1.-.45*in_;}
    else if(w==5){float fl=.75+.35*N(vec3(t*.9,1.,2.)).x+.15*sin(t*7.)*n2;f=vec3(1.,.36,.10)*exp(-dot(p-vec2(0.,-.72),p-vec2(0.,-.72))*2.6)*.42*fl;}
    else if(w==6){f=mix(vec3(.10,.12,.34),vec3(.50,.26,.14),smoothstep(.3,-.9,p.y))*(.10+.32*smoothstep(.1,-1.,p.y));}
    else{float cr=ridge(p*1.3+uSd,t*.02);f=vec3(1.,.20,.05)*(cr*.34*(.6+.4*sin(t*.8+n1*6.))+.05*z);c*=.7;}
    c+=f*uBx.z;float A_=al*mix(.62,.90,pow(ll,4.));O=vec4(c*al,A_);return;}
  float fr=pow(1.-z,2.4),sp=.38;vec3 c=vec3(0.),tint=uLC;float thin=.35;
  if(w==0){float v=ridge(vec2(u*ll*1.5),t*.06);c+=mix(uLC,vec3(1.,.88,.7),.5)*v*(.10+.75*fr)*.75;thin=.55;}
  else if(w==1){vec2 e=mat2(cos(.3),sin(.3),-sin(.3),cos(.3))*p;float g=asin(clamp(e.y,-1.,1.));c+=uLC*pow(.5+.5*sin(g*26.+n1*5.+t*.2),6.)*(.03+.24*fr);}
  else if(w==2){for(int i=0;i<2;i++){float s=i==0?1.:-1.;float g=p.y-.86*sin(p.x*3.6/max(.25,sqrt(max(0.,1.-p.y*p.y)))*.5+t*.45*s+float(i)*3.14);c+=mix(uLC,vec3(.6,.8,1.),float(i))*exp(-g*g*900.)*(.05+.55*fr);}thin=.6;}
  else if(w==3){thin=.85;float m=N(vec3(p*3.,t*.12)).z;c+=uLC*smoothstep(.62,.80,m)*fr*.5;}
  else if(w==4){thin=.65;c+=vec3(.6,.95,1.)*pow(max(0.,dot(n,normalize(vec3(-.2,.8,.5)))),14.)*.22;
    for(int i=0;i<7;i++){float f=float(i),h=h1(f*4.7+1.),ph=fract(h+t*(.07+.05*h));vec2 e=p-vec2((h1(f*9.1)-.5)*1.1+.04*sin(t*2.+f*3.),mix(-.85,.34,ph));float s=.022+.030*h1(f*2.3),k=length(e)/s;c+=vec3(.5,.9,1.)*(smoothstep(1.25,1.,k)*smoothstep(.55,1.,k)*.55+exp(-dot(e-vec2(-.3,.3)*s,e-vec2(-.3,.3)*s)/(s*s)*9.)*.8)*smoothstep(0.,.1,ph)*smoothstep(1.,.92,ph);}}
  else if(w==5){c+=vec3(1.,.42,.14)*pow(max(0.,-n.y*.8+.1),2.)*fr*1.5*(.7+.5*N(vec3(t*.9,1.,2.)).x);
    for(int i=0;i<9;i++){float f=float(i),h=h1(f*3.7+2.),ph=fract(h+t*(.10+.09*h));vec2 e=p-vec2((h-.5)*1.2+.09*sin(t*1.6+f*2.)*ph,-.75+ph*1.75);c+=vec3(1.,.50,.16)*exp(-dot(e,e)*5200.)*1.6*(1.-ph)*smoothstep(0.,.08,ph);}}
  else if(w==6){float la=asin(clamp(p.y,-1.,1.)),lo=asin(clamp(p.x/max(.05,cos(la)),-1.,1.))+t*.06;vec2 g=vec2(lo*11.,la*13.),id=floor(g),f=fract(g)-.5;float h=h2(id);f-=(vec2(h1(h*91.),h1(h*57.))-.5)*.6;c+=mix(vec3(1.,.70,.34),vec3(.70,.85,1.2),step(.75,h))*step(.45,h)*exp(-dot(f,f)*60.)*(.4+.6*sin(t*(.4+h)+h*60.))*smoothstep(.35,-.7,p.y+.35*h)*smoothstep(1.,.8,ll)*.95;}
  else{c+=vec3(1.,.26,.08)*ridge(p*1.3+uSd,t*.02)*fr*1.4;thin=.1;}
  float irr=fr*.8+sin(a+t*.07)*.35+t*.04;c+=mix(tint,soap(irr),thin)*fr*(.46+.40*hv);
  float hi=max(0.,dot(u,hu));c+=warm*(pow(hi,3.)*fr*1.5+pow(max(0.,dot(n,normalize(vec3(hu*.9,.55)))),46.)*.55)*uHq.w;
  vec2 hh=uHp-uC.xy;c+=vec3(1.,.95,.88)*pow(max(0.,dot(n,normalize(vec3(hh/max(r,.05),1.1)))),60.)*.55*exp(-max(0.,length(hh)-r)*2.5);
  c+=vec3(1.,.97,.93)*pow(max(0.,dot(n,normalize(vec3(-.42,.60,.62)))),110.)*.75;
  float w_=30000./(1.+uBx.x*900.);vec3 ec=mix(tint,vec3(1.,.95,.88),.35)*(exp(-px*px*w_)*(.30+.85*pow(hi,2.)*uHq.w+.35*hv)/(1.+uBx.x*5.)+exp(-abs(px)*34.)*.075);
  int hk=w==0?1:w==1?4:w==2?5:w==3?2:w==4?2:w==5?0:w==6?7:-1;float s2=0.;vec3 ha=vec3(0.);if(hk>=0&&l>.96&&uBx.x<.5)ha=halo(hk,a,l,p/max(ll,1e-3)*l,s2)*smoothstep(1.,1.03,l)*(w==1?.75:w==5?.42:w==0?.40:w==2?.42:.60);
  O=vec4((c*al+ec*uC.w+ha*uC.w*(.45+.8*hv)*(1.-uBx.x))*uBx.z,0.);}`;
  const BK = { 5: 0, 7: 1, 16: 2, 8: 3, 9: 4, 11: 5, 0: 6, 3: 7 },
    BMASS = [0, 0.24, 0.18, 0.28, 0.24, 0.32, 0.8];
  const EYE =
    HD +
    `in vec2 uv;out vec4 O;uniform vec2 uVw;uniform mat3 uCam;uniform vec3 uCp,uOut;uniform float uA,uFo;
vec4 Ns(vec3 p){vec3 q=p*4.-.5,i=floor(q),f=q-i;f=f*f*f*(f*(f*6.-15.)+10.);return texture(uN,(i+f+.5)/64.);}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){vec2 q=(uv*2.-1.)*uVw;vec3 d=normalize(uCam*vec3(q,-uFo));float t=uT;vec3 c=vec3(.0025,.003,.006);
  vec3 w3=Ns(d*1.3+vec3(0.,t*.012,0.)).xyz-.5;float v=Ns(d*2.1+w3*2.6+t*.014).x;float f1_=pow(max(0.,1.-abs(v-.5)*2.2),14.);
  float b=asin(clamp(dot(d,normalize(vec3(.18,1.,.10))),-1.,1.));
  c+=mix(vec3(.30,.13,.05),vec3(.06,.13,.34),smoothstep(-.5,.5,b))*f1_*.20*(.35+Ns(d*1.7+4.).y);
  float n0=Ns(d*1.4+vec3(t*.02,0.,3.)).x-.5,g=b+n0*.34;vec3 gold=vec3(1.,.62,.30),blue=vec3(.42,.66,1.25),hue=mix(gold,blue,smoothstep(-.16,.20,g+.25*(Ns(d*.9+7.).z-.5)));
  float br=.35+1.5*pow(Ns(d*1.1+vec3(0.,0.,t*.03)).y,2.);
  c+=hue*(exp(-abs(g)*7.)*.085+exp(-g*g*260.)*.20)*br;{float th=pow(Ns(d*2.6+vec3(t*.03,5.,0.)).w,2.);c+=vec3(1.,.93,.84)*exp(-g*g/(1.2e-6+3.4e-5*th))*1.5*br*(.35+th);}
  for(int i=0;i<9;i++){float fi=float(i);vec4 m=Ns(d*(2.2+.25*fi)+vec3(fi*.73,t*.03,fi*.31));float gi=g+(m.x-.5)*.17+(m.y-.5)*.05;float on=pow(m.z*1.3,3.);c+=mix(vec3(1.,.78,.52),vec3(.72,.86,1.25),step(.5,fract(fi*.618)))*(exp(-gi*gi*(260000.-16000.*fi))*.85+exp(-abs(gi)*90.)*.05)*on;}
  for(int i=0;i<20;i++){float k=float(i)-9.5,s=sign(k)*pow(abs(k)/9.5,1.35);vec4 m=Ns(d*(1.1+.05*float(i))+vec3(t*.016,float(i)*.61,-t*.011));float gi=b+n0*.34*(1.-.05*abs(k))+s*.62*(.30+1.05*m.x)+(m.y-.5)*.16;float wd=.0016+.0022*abs(s);
    float on=pow(Ns(d*2.3+vec3(float(i)*1.7,t*.05,0.)).z*1.35,4.);c+=mix(gold,blue,smoothstep(-.5,.5,s))*(exp(-gi*gi/(wd*wd))*.62+exp(-abs(gi)*120.)*.07)*on*(1.15-.8*abs(s));}
  {vec3 p=d*34.;p.y*=1.9;vec3 id=floor(p),e=fract(p)-.5;float h=h3(id);e-=(vec3(h1(h*91.),h1(h*57.),h1(h*33.))-.5)*.5;c+=mix(vec3(1.,.82,.62),vec3(.70,.84,1.2),h1(h*7.))*step(.90,h)*exp(-dot(e,e)*230.)*1.1;}
  {float o=acos(clamp(dot(d,uOut),-1.,1.)),r=.20;vec3 in_=vec3(.05,.035,.03)+vec3(1.,.72,.46)*exp(-o*o*70.)*.55;vec3 p=d*120.;vec3 id=floor(p),e=fract(p)-.5;float h=h3(id+9.);in_+=vec3(1.,.93,.86)*step(.86,h)*exp(-dot(e,e)*26.)*1.3;c=mix(c,in_,smoothstep(r,r-.012,o));c+=vec3(1.,.86,.70)*(exp(-pow((o-r)*150.,2.))*1.3+exp(-abs(o-r)*22.)*.16);}
  for(int i=0;i<11;i++){float s=.45+float(i)*.42;vec3 p=uCp+d*s,id=floor(p*1.55);float h=h3(id);if(h<.42)continue;vec3 a=(id+.5+(vec3(h1(h*91.),h1(h*57.),h1(h*33.))-.5)*.62+.06*sin(t*.3+h*40.))/1.55-uCp;float z=dot(a,d);if(z<.12)continue;float L=length(a-d*z)/z,sz=.0016+.0016*h1(h*13.)/z+.012*smoothstep(1.1,.2,z);float I=exp(-L*L/(sz*sz))*min(1.,.0000085/(sz*sz)+.02);c+=mix(vec3(1.,.80,.56),vec3(.62,.80,1.2),h1(h*5.))*I*1.5*smoothstep(4.8,2.6,z);}
  O=vec4(c*uA,uA);}`;
  const PEYE = prog(FSV, EYE);
  const FOC = 2.0,
    ZK = 4.2 / FOC,
    E3 = {
      on: 0,
      c: [0, 0, 0],
      v: [0, 0, 0],
      r: [1, 0, 0],
      u: [0, 1, 0],
      b: [0, 0, 1],
      w: [0, 0, 0],
      o: [0, 0, 1],
      W: [],
      bt: 0,
      gd: 2,
      gl: 0,
    };
  const edge = () => 3.93 + RM - 0.15 - S.tz,
    near3 = () => 1 - ss(edge() - 4.6, edge() - 2.0, S.dz),
    inEye = () => S.ey > 0.5 && S.m3;
  const rot3 = (p, k, a) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      x = v3.cross(k, p),
      d = v3.dot(k, p) * (1 - c);
    return [p[0] * c + x[0] * s + k[0] * d, p[1] * c + x[1] * s + k[1] * d, p[2] * c + x[2] * s + k[2] * d];
  };
  const toCam = (p) => [v3.dot(p, E3.r), v3.dot(p, E3.u), v3.dot(p, E3.b)],
    toWorld = (q) => v3.add(v3.add(v3.mul(E3.r, q[0]), v3.mul(E3.u, q[1])), v3.mul(E3.b, q[2]));
  const eyeW = (i) => {
    const q = toCam(v3.sub(E3.W[i].p, E3.c));
    return [q[0], q[1], 4.2 + q[2] * ZK];
  };
  const eyeRoll = (i) => {
    const q = toCam(E3.W[i].up);
    return Math.atan2(-q[0], q[1]);
  };
  const hand3 = (z) => toWorld([(S.sx * VW * z) / FOC, (S.sy * VH * z) / FOC, -z]);
  function eyeIn() {
    E3.on = 1;
    E3.c = [0, 0, 0];
    E3.v = [0, 0, -1.5];
    E3.r = [1, 0, 0];
    E3.u = [0, 1, 0];
    E3.b = [0, 0, 1];
    E3.w = [0.05, -0.03, 0.1];
    E3.o = v3.nor([0.15, 0.1, 1]);
    E3.W = [null];
    for (let i = 1; i < NA; i++) {
      const j = (i * 5) % (NA - 1),
        y = 1 - (2 * (j + 0.5)) / (NA - 1),
        a = j * 2.39996 + 1.1,
        r = Math.sqrt(1 - y * y),
        R = 2.3 + 1.5 * ((i * 0.618) % 1);
      E3.W.push({
        p: [Math.cos(a) * r * R, y * R * 0.7, -1.7 + Math.sin(a) * r * R - 0.5],
        v: [Math.sin(i * 3.1) * 0.09, Math.cos(i * 5.3) * 0.07, Math.sin(i * 1.7) * 0.09],
        up: v3.nor([Math.sin(i * 2.7), Math.cos(i * 1.9) * 0.8 + 0.4, Math.sin(i * 4.1) * 0.4]),
        ax: v3.nor([Math.sin(i * 1.3) * 0.5, Math.cos(i * 2.1) * 0.4, 1]),
        sp: 0.1 + 0.1 * Math.sin(i * 2.2),
        wb: 0,
      });
    }
    S.hd.eye = 1;
    Snd.thud(1);
    Snd.sink(1);
    Snd.bell(Snd.SC[2] - 12, 0.1, -0.3, 0);
    Snd.bell(Snd.SC[5] - 12, 0.08, 0.4, 0);
  }
  function eyeOut() {
    E3.on = 0;
    S.hd.eout = 1;
    Snd.sink(0);
    Snd.air(120, 1500, 1.2, 0);
  }
  function eyeStep(dt) {
    if (S.m3) {
      const X = edge(),
        o = S.dzT - X;
      E3.wt = (E3.wt || 0) + dt;
      if (E3.wt > 0.1 && S.gr < 0) {
        if (E3.dir > 0 && o > -1.3 && o < 1.3) S.dzT += 2.2 * dt;
        else if (E3.dir < 0 && o > -1.7 && o < 0.9) S.dzT -= 2.6 * dt;
      }
      S.ey = ss(X - 0.1, X + 0.95, S.dz);
    } else {
      if (S.ey > 0.02) S.dz = 0;
      S.ey = Math.max(0, (S.ey || 0) - dt * 2.4);
    }
    if (S.ey > 0 && !E3.on && S.m3) eyeIn();
    if (E3.on && (S.ey <= 0 || (!S.m3 && !E3.lv))) {
      if (S.ey <= 0) {
        eyeOut();
        E3.lv = 0;
        return;
      }
      E3.lv = 1;
      Snd.sink(0);
    }
    if (!E3.on) return;
    if (S.m3) E3.lv = 0;
    const calm = CALM ? 0.35 : 1,
      T = S.t,
      run = inEye() && (S.sh || (S.dn && S.gr < 0 && moved <= 6 && S.t - S.dn > 0.25));
    if (run) S.run = 1;
    E3.gl = ez(E3.gl, run ? 1 : 0, run ? 1.4 : 0.8, dt);
    E3.v = v3.mul(
      v3.add(E3.v, v3.mul(E3.b, -E3.gl * (S.sh || S.lf ? 3.4 : 1.5) * dt)),
      Math.exp(-(run ? 0.5 : 0.34) * dt),
    );
    const sv = v3.len(E3.v);
    if (sv > 3) E3.v = v3.mul(E3.v, 3 / sv);
    E3.c = v3.add(E3.c, v3.mul(E3.v, dt));
    const m = S.touch && !S.fing && !S.drag && S.gr < 0 ? 1 : 0,
      w = E3.w;
    w[0] += (S.sy * 0.1 * m + 0.022 * Math.sin(T * 0.23) * calm) * dt;
    w[1] += (-S.sx * 0.13 * m + 0.026 * Math.sin(T * 0.17 + 2) * calm) * dt;
    w[2] += (0.02 * Math.sin(T * 0.11 + 1) + S.sx * 0.02 * m) * calm * dt;
    for (let i = 0; i < 3; i++) w[i] = cl(w[i] * Math.exp(-(i < 2 ? 0.62 : 0.3) * dt), -1.5, 1.5);
    for (const [k, a] of [
      [E3.r, w[0] * dt],
      [E3.u, w[1] * dt],
      [E3.b, w[2] * dt],
    ]) {
      E3.r = rot3(E3.r, k, a);
      E3.u = rot3(E3.u, k, a);
      E3.b = rot3(E3.b, k, a);
    }
    E3.b = v3.nor(E3.b);
    E3.r = v3.nor(v3.cross(E3.u, E3.b));
    E3.u = v3.cross(E3.b, E3.r);
    E3.bt -= dt;
    for (let i = 1; i < NA; i++) {
      const o = E3.W[i],
        M = DM[i],
        g = S.gr === i;
      M.h = ez(M.h, S.hm === i || g ? 1 : 0, 7, dt);
      M.gr = ez(M.gr, 1, 3, dt);
      const ov = o.v;
      if (g) {
        const q = v3.add(v3.add(E3.c, hand3(E3.gd)), E3.go),
          n = v3.mix(o.p, q, 1 - Math.exp(-7 * dt));
        o.v = v3.mix(o.v, v3.mul(v3.sub(n, o.p), 1 / dt), 1 - Math.exp(-12 * dt));
        o.p = n;
      } else {
        const d = v3.sub(o.p, E3.c),
          r = v3.len(d) || 0.01;
        if (r < 1.5) o.v = v3.add(o.v, v3.mul(d, (((1.5 - r) * 0.9) / r) * dt));
        const hx_ = v3.add(d, v3.mul(E3.b, 2.9)),
          hr = v3.len(hx_);
        if (hr > 1.75) o.v = v3.add(o.v, v3.mul(hx_, (-Math.min(0.5, (hr - 1.75) * 0.16) / hr) * dt));
        for (let j = 1; j < NA; j++) {
          if (j === i) continue;
          const e = v3.sub(o.p, E3.W[j].p),
            l = v3.len(e) || 0.01;
          if (l < 1.75) {
            const f = ((1.75 - l) * 0.22 * dt) / l;
            o.v = v3.add(o.v, v3.mul(e, f));
          }
          if (l < 0.98) {
            const n = v3.mul(e, 1 / l),
              rel = v3.dot(v3.sub(o.v, E3.W[j].v), n);
            if (rel < 0) {
              o.v = v3.sub(o.v, v3.mul(n, rel * 0.92));
              if (S.gr !== j) E3.W[j].v = v3.add(E3.W[j].v, v3.mul(n, rel * 0.92));
              const hit = Math.min(1, -rel);
              o.wb = E3.W[j].wb = Math.max(o.wb, 0.15 + hit * 0.6);
              if (E3.bt < 0 && -rel > 0.05) {
                E3.bt = 0.18;
                const s = toCam(d);
                Snd.bell(Snd.SC[i % 10] - 12, 0.03 + 0.09 * hit, cl(s[0] / 2, -1, 1), 0);
              }
            }
            o.p = v3.add(o.p, v3.mul(n, (0.98 - l) * 0.5));
          }
        }
        const s = v3.len(o.v);
        if (s > 2.6) o.v = v3.mul(o.v, 2.6 / s);
        o.v = v3.mul(o.v, Math.exp(-(s > 0.35 ? 0.3 : 0.02) * dt));
        o.p = v3.add(o.p, v3.mul(o.v, dt));
      }
      o.up = rot3(o.up, o.ax, o.sp * dt * (1 + 2 * o.wb));
      o.wb *= Math.exp(-1.1 * dt);
      const a = v3.mul(v3.sub(o.v, ov), 1 / dt),
        c = toCam(a),
        l = Math.min(1, Math.hypot(c[0], c[1]) * 0.02);
      const ph = T * (0.5 + 0.07 * i) + i;
      M.sx = Math.cos(ph * 0.31);
      M.sy = Math.sin(ph * 0.31);
      M.sm = ez(M.sm, 0.035 * Math.sin(ph) + 0.22 * o.wb * Math.sin(T * 9 + i) + 0.12 * l, 14, dt);
      M.sl = 0.12 * Math.sin(ph * 0.8);
      M.vx = M.vy = 0;
    }
  }
  function eyeDraw() {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(PEYE);
    tex("uN", base.NT, 7, gl.TEXTURE_3D);
    f1("uT", S.t);
    f2("uVw", [VW, VH]);
    m3("uCam", [...E3.r, ...E3.u, ...E3.b]);
    f3("uCp", E3.c);
    f3("uOut", E3.o);
    f1("uFo", FOC);
    f1("uA", S.ey);
    tri();
    gl.disable(gl.BLEND);
  }
  function eyeTurn(e) {
    const k = 2.6;
    E3.w[1] += ((e.clientX - S.gx) / innerWidth) * k;
    E3.w[0] += ((e.clientY - S.gy) / innerHeight) * k * 0.7;
    S.gx = e.clientX;
    S.gy = e.clientY;
    if (moved > 90) S.hd.eturn = 1;
  }
  function eyeGrab(g) {
    const q = v3.sub(E3.W[g].p, E3.c);
    E3.gd = Math.max(0.8, -toCam(q)[2]);
    E3.go = v3.sub(q, hand3(E3.gd));
  }
  function eyeThrow(g) {
    const o = E3.W[g],
      s = v3.len(o.v);
    if (s > 2.4) o.v = v3.mul(o.v, 2.4 / s);
    o.wb = Math.min(0.6, s * 0.3);
    E3.v = v3.sub(E3.v, v3.mul(o.v, 0.16));
    S.hd.ethrow = 1;
    Snd.bell(Snd.SC[g % 10] - 12, 0.08, S.sx, 0);
  }
  function eyePush(d) {
    if (d > 0) E3.v = v3.add(E3.v, v3.mul(E3.b, -d * 0.42));
  }
  const SGR = `
float gInc=0.,gRo=1.;
vec3 thc(float i){i=mod(i,6.);return i<1.?vec3(1.,.44,.14):i<2.?vec3(.26,.76,.38):i<3.?vec3(1.,.31,.11):i<4.?vec3(.17,.54,1.):i<5.?vec3(1.,.45,.25):vec3(.62,.40,1.);}
vec3 thread(vec2 h,vec2 dx,vec2 dy,float g,out float cov){float rr=max(.2,length(h)),lr=log(rr),a=atan(h.y,h.x);vec2 e=h/rr,et=vec2(-e.y,e.x);vec3 c=vec3(0.);cov=0.;
  float en=smoothstep(1.45,1.95,rr)*smoothstep(8.4,4.4,rr);if(en<.002)return c;float x=clamp(pow(2.35/rr,1.25)*(.55+.45*g),0.,1.4);
  for(int j=0;j<3;j++){float f=float(j),k=j==0?6.5:j==1?10.:19.,m=j==0?6.:j==1?12.:24.,wm=j==2?.7:1.;
    float ws=(.42*sin(a*3.+lr*2.2-uT*.33+f*2.1)+.30*sin(a*2.-lr*3.1+uT*.24+f*4.)+.20*sin(a*5.+lr*1.3+uT*.41-f*1.7))*wm*(1.+f*.5)*.72;
    float s=k*lr-m*a/TAU+ws+uT*(.16+.10*f),i=mod(floor(s),m),d=abs(fract(s)-.5);
    vec2 G=(e*k-et*m/TAU)/rr;float fw=.5*(abs(dot(G,dx))+abs(dot(G,dy))),w0=j==2?.036:.027+.012*h1(i+f*9.),w=max(w0,fw*1.05);
    float l=exp(-d*d/(w*w))*min(1.,pow(w0/w,.75)),ha=exp(-d*(j==2?7.:9.))*(j==2?.05:.085);
    float pu=pow(.5+.5*cos(a+uT*(.45+.35*h1(i*3.1+f))+h1(i*1.7+f*5.)*TAU+lr*1.5),10.);
    vec3 q=thc(i+f*2.);q=mix(q,vec3(.30,.36,1.)*.8,smoothstep(3.6,7.,rr)*.45);q=mix(q,vec3(1.,.52,.22)*dot(q,vec3(.6,.6,.35)),.34);vec3 hot=mix(vec3(1.,.55,.21),vec3(1.,.86,.64),smoothstep(.70,1.20,x));q=mix(q,hot,smoothstep(.34,.80,x)*.95);
    float b=(j==2?.42:1.)*(.55+.75*h1(i*7.7+f)+1.7*pu);c+=q*(l+ha)*b;cov+=l*(j==2?.2:.45);}
  float I=en*pow(2.6/rr,1.45)*pow(g,2.3);cov=min(.9,cov*en);return c*I*1.55;}
vec3 sgr(vec2 q,float pw,vec3 el){q=R(-.20*gRo)*q;vec3 ro=vec3(0.,0.,14.5),rd=normalize(vec3(q*.62,-2.6*.62*1.0));float inc=gInc>0.?-gInc:-(.150+.03*sin(uT*.13)),cz=cos(inc),sz=sin(inc);mat3 B=mat3(1.,0.,0.,0.,cz,sz,0.,-sz,cz);ro=B*ro;rd=B*rd;
  vec3 p=ro,v=rd,c=vec3(0.);vec3 hv=cross(p,v);float h2=dot(hv,hv);p+=v*max(0.,dot(-p,v)-8.6);float T=1.,ne=0.,gl=0.;bool dead=false;vec3 X0=vec3(0.),X1=X0,X2=X0;int n=0;
  for(int i=0;i<110;i++){float r=length(p);if(r<1.02){dead=true;break;}if(r>9.2&&dot(p,v)>0.)break;float dt=clamp(.115*(r-.80),.035,.50);vec3 o=p;v+=-1.5*h2*p/pow(r,5.)*dt;p+=v*dt;
    {float rr=length(p.xz),y=p.y/(.10+.07*rr);gl+=exp(-y*y)*smoothstep(1.5,2.4,rr)*exp(-rr*.55)*dt;}
    if(o.y*p.y<0.&&n<3){vec3 h=mix(o,p,o.y/(o.y-p.y));float rr=length(h.xz);if(rr>1.4&&rr<8.5){vec3 tv=normalize(vec3(h.z,0.,-h.x));float dop=1./(1.-.46*dot(tv,-normalize(v))/pow(rr/2.,.5)),g=sqrt(max(.02,1.-1./rr))*dop;vec3 X=vec3(h.xz,g);if(n==0)X0=X;else if(n==1)X1=X;else X2=X;n++;}}}
  vec2 a0=dFdx(X0.xy),b0=dFdy(X0.xy),a1=dFdx(X1.xy),b1=dFdy(X1.xy),a2=dFdx(X2.xy),b2=dFdy(X2.xy);float cv;
  if(n>0){c+=thread(X0.xy,a0,b0,X0.z,cv);T*=1.-cv;}if(n>1){c+=T*thread(X1.xy,a1,b1,X1.z,cv);T*=1.-cv;}if(n>2){c+=T*thread(X2.xy,a2,b2,X2.z,cv);T*=1.-cv;}
  c=c*pw+vec3(1.,.34,.10)*gl*.10*pw;
  if(!dead){vec3 d=normalize(v);vec2 s=d.xy/(abs(d.z)+.4)*2.;float st_=0.;for(int j=0;j<2;j++){vec2 g=s*(9.+8.*float(j))+3.3*float(j),i=floor(g),f=fract(g)-.5;float h=h1(i.x*1.7+i.y*37.1);vec2 o=(vec2(h1(h*91.),h1(h*57.))-.5)*.7;st_+=step(.86,h)*smoothstep(.10,0.,length(f-o))*h1(h*13.);}c+=T*vec3(.80,.85,1.)*st_*.55;}
  float r0=length(q);c+=vec3(1.,.30,.08)*(.014*exp(-pow((r0-.66)*2.2,2.)))*pw;return c;}
`;
  let BGX;
  {
    const i = BGSRC.indexOf("float su(float a,float b)");
    BGX =
      BGSRC.slice(0, i).replace("float gSt;", "float gSt;uniform float uPw;") +
      SGR.replace("if(r<1.02)", "if(r<1.02*(1.-uHg))").replace(
        "v+=-1.5*h2*p/pow(r,5.)*dt",
        "v+=-1.5*(1.-uHg)*h2*p/pow(max(r,.3),5.)*dt",
      ) +
      BGSRC.slice(i)
        .replace("c=hole(q*.92,.95,1.25,1.);", "c=sgr(q,uPw,uEl);")
        .replace("c+=mm*hole(e,uTilt,.95,1.)*.85;", "gInc=uTilt;gRo=1.-smoothstep(.55,1.4,uTilt);c+=mm*sgr(e,uPw,uEl);")
        .replace("c+=mm*vec3(.40,.24,.16)*exp(-dot(q-uCt.xy,q-uCt.xy)*1.6)*.10;", "");
  }
  const HYP =
    HD +
    `in vec2 uv;out vec4 O;uniform vec2 uVo;uniform vec2 uVw,uC,uPt;uniform float uZ,uRo,uFo,uBr,uMb,uDim,uSg,uSp,uTk;uniform float uBt;uniform vec3 uEl,uEt,uEc;uniform vec2 uPm;uniform int uW;uniform mat3 uLk;uniform vec3 uTi;uniform sampler2D uPv;
` +
    SGR +
    `
#define SS smoothstep
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
const float LZ=40.;
vec2 way(float z){return vec2(sin(z*.052)*2.2+sin(z*.021+1.)*1.7,cos(z*.043)*1.7+sin(z*.071)*.7);}
vec3 rb(float x){return .5+.5*cos(TAU*(x+vec3(0.,.33,.67)));}
vec3 tw(vec3 q,float a,float f,float t){for(int j=0;j<4;j++){q+=a*(1.+.9*uEl.x)*sin(q.yzx*f+t*vec3(1.,1.3,.8)+float(j)*1.7)/f;f*=1.85;}return q;}
int zone(float z){int w=int(floor(z/LZ));return uW==13?3:uW>=0?uW:w<0?0:w>7?7:w;}
vec3 LT(float k){float a=floor(h1(k*.71+2.)*4.);return a<1.?vec3(1.,.42,.22):a<2.?vec3(.30,.66,1.2):a<3.?vec3(1.,.78,.34):vec3(.34,1.,.72);}
float fab(int w,vec3 p,out vec3 c){float l=length(p.xy),a=atan(p.y,p.x),t=uT;vec3 q;float d;
  if(w==0){q=tw(p*vec3(1.,1.,.55),1.25,.75,t);d=abs(length(q.xy)-2.7+sin(q.z*.7)*.7);float e=abs(dot(sin(q*.9),cos(q.yzx*1.1)))*.9;d=min(d,e+max(0.,1.5-l));c=mix(vec3(1.,.74,.42),mix(vec3(1.,.28,.08),vec3(.30,.42,1.2),.5+.5*sin(q.z*.6+a)),SS(.05,1.2,d+l*.16))*.42;return d*.36+.012;}
  if(w==1){c=vec3(.10,.12,.34)*.5;q=tw(p*vec3(1.,1.,.5),1.1,.6,t*.4);d=abs(length(q.xy)-4.2)+.3;return d*.6+.03;}
  if(w==2){q=tw(p*vec3(1.,1.,.38)+vec3(0.,0.,t*.6),1.5,.95,t*1.4);d=abs(length(q.xy)-2.35);float e=abs(sin(q.x*1.7)*sin(q.y*1.7+q.z))*.8+max(0.,1.35-l)*1.2;d=min(d,e);c=mix(vec3(1.,.44,.10),vec3(1.,.055,.0),SS(.01,.30,d))*(.15+.22*exp(-d*22.));return d*.33+.009;}
  if(w==3){ 
    float b=9.,sz=1.;c=vec3(.3,.9,.8);if(uW==13){ 
      float z0=p.z;p.xy=R(z0*.10+t*.05)*p.xy;float n=5.,sg=TAU/n,an=atan(p.y,p.x);float id=floor(an/sg+.5);an-=id*sg;float rr=length(p.xy);p.xy=rr*vec2(cos(an),sin(an))-vec2(2.35+.35*sin(z0*.21+id*1.7),0.);sz=.42;p/=sz;p.z+=id*3.1;}
    q=p;q.xy=R(-p.z*.55)*q.xy;float P=.46,i=floor(p.z/P+.5),z=p.z-i*P;float op=uW==13?SS(-.25,.55,sin(p.z*.11+1.)):SS(9.,2.,p.z-uZ);
    for(int s=0;s<2;s++){vec2 u=s==0?vec2(1.,0.):vec2(-.80,.60);vec2 e=vec2(dot(q.xy,u),dot(q.xy,vec2(-u.y,u.x)));vec2 f=R(p.z*1.9+float(s))*(e-vec2(1.9,0.));float an=atan(f.y,f.x),sg=TAU/6.;an=mod(an+sg*.5,sg)-sg*.5;float fr=length(f);vec2 g=fr*vec2(cos(an),sin(an))-vec2(.21+.05*sin(p.z*1.3),0.);float th=length(g)*(1.+.6*pow(abs(sin(p.z*21.)),4.));if(th<b){b=th;c=mix(vec3(.36,.62,1.25),uTi*1.15,.72)*(1.+1.4*pow(.5+.5*sin(p.z*1.1-t*5.+float(s)*2.),12.));}
      float x0=mix(.06,1.15,op);float x=clamp(e.x,x0,1.72);vec3 r=vec3(e.x-x,e.y+.035*sin(e.x*26.+t*5.),z);float rg=length(r);float at=length(vec3(fract((e.x)/.27)-.5,0.,0.))*.27;rg=min(rg+.018,length(vec3(at,e.y,z))+max(0.,x0-e.x)*2.+max(0.,e.x-1.72)*2.-.01);if(rg<b){b=rg;c=LT(i*2.+float(s))*(.55+1.5*pow(.5+.5*sin(i*.9-t*4.),6.));}}
    if(uW!=13){vec2 id=vec2(sign(p.x),sign(p.y))*vec2(5.6,4.4);vec2 o=p.xy-id;o=R(-p.z*.55-id.x)*o;for(int s=0;s<2;s++){vec2 u=s==0?vec2(1.,0.):vec2(-.8,.6);float th=length(o-u*1.5)+.05;if(th<b){b=th;c=mix(vec3(.12,.20,.55),uTi*.5,.6)*1.6;}}}
    b=max(b,0.)*sz;c*=1.9;return b*.60+.0035;}
  if(w==4){q=tw(p*vec3(1.,1.,.45),1.1,1.15,t*1.8);float e=abs(sin(q.x*1.25+q.z)+sin(q.y*1.35-q.z*.6))*.42;d=max(e,.9-l)+max(0.,l-4.8)*.5;c=mix(vec3(.42,.85,1.1),vec3(.01,.16,.80),SS(.01,.42,d))*.22;return d*.42+.011;}
  if(w==5){vec3 k=p;k.xy=R(p.z*.05)*k.xy;float s=1.,m=9.;k*=.42;for(int j=0;j<5;j++){k=abs(fract(k*.5)*2.-1.);float r2=max(dot(k,k),.16);k=k*1.35/r2-.72;s*=1.35/r2;m=min(m,abs(min(length(k.xy),length(k.yz)))/s);}d=max(m*2.6,.9-l);float pu=pow(.5+.5*sin(p.z*.9-t*4.+a*2.),8.);c=mix(vec3(.72,1.,.34),vec3(.02,.55,.22),SS(.0,.22,m))*(.14+.8*pu);return d*.55+.011;}
  if(w==6){c=vec3(.10,.16,.46)*.5;d=abs(l-6.5)+.4;return d*.6+.03;}
  if(w==7){q=tw(p*vec3(1.,1.,.28),1.5,.62,t*.5);d=abs(length(q.xy)-2.9)+.06+max(0.,.35*sin(q.z*.8+a));c=mix(vec3(1.,.34,.14),vec3(.55,.02,.01),SS(.05,.8,d))*1.25;return d*.48+.014;}
  if(w==8){ 
    q=tw(p,.55,.8,t*.8);vec3 P=vec3(3.6),i=floor(q/P),k=q-(i+.5)*P;float h=h1(dot(i,vec3(1.,57.,113.)));float b=abs(length(k)-(1.05+.45*h));b=min(b,abs(length(k-vec3(.2,.1,0.))-.38)*1.3);d=max(b,.95-l);c=mix(uTi,rb(dot(k,vec3(.13))+h+.1),.5)*.25;return d*.42+.011;}
  if(w==9){ 
    q=tw(p,.9,.55,t*.3);vec3 P=vec3(3.4),i=floor(q/P),k=q-(i+.5)*P;vec3 n=abs(k);float e=min(min(length(k.xy+.35*sin(q.z*1.3)),length(k.yz+.35*sin(q.x*1.1))),length(k.zx+.35*cos(q.y*1.2)));float no=length(k)-.05;d=max(min(e,no),.85-l);float pu=pow(.5+.5*sin(dot(q,vec3(1.1,.9,1.3))-t*5.),18.);c=mix(vec3(.16,.26,.85),uTi,.35+.65*pu)*(.45+3.6*pu)+vec3(1.,.8,.6)*exp(-no*no*9.)*1.2;return d*.50+.007;}
  q=tw(p*vec3(1.,1.,.22)+vec3(0.,0.,-t*.7),1.3,1.05,t);d=abs(sin(q.x*2.1)+cos(q.y*2.2+q.z))*.30;d=max(d,.9-l)+max(0.,l-4.2)*.4;float ce=pow(.5+.5*sin(q.x*7.+q.y*9.+p.z*3.-t*9.),16.);c=(mix(vec3(1.,.36,.22),vec3(.60,.015,.03),SS(.0,.34,d))*.105+vec3(1.,.55,.40)*ce*.5)*mix(vec3(1.),uTi*1.2,.3);return d*.40+.011;}
vec4 disc(vec3 ro,vec3 rd,float i,float P){float z0=(i+.5)*P;vec2 o=way(z0)+(vec2(h1(i+.3),h1(i+5.1))-.5)*vec2(5.6,4.4);float s1=sin(i*2.1)*.75,s2=cos(i*1.7)*.6;vec3 n=normalize(vec3(s1,s2,1.)),ce=vec3(o,z0);float dn=dot(rd,n);float t=dot(ce-ro,n)/dn;if(t<.05||t>46.)return vec4(0.);vec3 h=ro+rd*t-ce;vec3 U=normalize(cross(vec3(0.,1.,0.),n)),V=cross(n,U);vec2 g=vec2(dot(h,U),dot(h,V));g=R(uT*.25+i*2.)*g;float r=length(g);float Rg=3.4+1.6*h1(i+9.);if(r>Rg*1.5)return vec4(0.);float an=atan(g.y,g.x);float ph=2.*(an-2.9*log(r+.10));vec3 nn=N(vec3(g*1.6,i)).xyz,n2=N(vec3(g*5.5,i+3.)).xyz,n3=N(vec3(g*15.,i+7.)).xyz;float ar=pow(.5+.5*cos(ph+(nn.x-.5)*2.6),1.8);float du=SS(.42,.66,nn.y*.5+n2.y*.5)*SS(.25,.9,r);float fa=exp(-r/Rg*2.6)*SS(Rg*1.5,Rg*.6,r);
  vec3 c=mix(vec3(.24,.40,1.15),vec3(.80,.86,1.1),ar*n2.x)*ar*(.35+1.5*n3.x*n2.x)*fa*1.9;c+=vec3(1.,.22,.42)*pow(ar,2.)*SS(.62,.80,n2.z)*fa*2.6;c*=1.-.72*du*(1.-ar*.4);vec2 sg=g*7.,si=floor(sg);float sh=h2(si+i);c+=vec3(.9,.95,1.2)*step(.80,sh)*exp(-dot(fract(sg)-.5-(vec2(h1(sh*91.),h1(sh*57.))-.5)*.7,fract(sg)-.5-(vec2(h1(sh*91.),h1(sh*57.))-.5)*.7)*60.)*fa*(ar+.15)*4.;c+=vec3(1.,.72,.40)*(exp(-r*r*5.)*1.7+exp(-r*2.2)*.34);return vec4(c*SS(46.,20.,t)*SS(.05,1.6,t)*SS(.02,.28,abs(dn)),t);}
vec3 city(vec3 ro,vec3 rd,float Rr,float k){float A=dot(rd.xy,rd.xy);vec2 o=ro.xy;float B=dot(o,rd.xy),C=dot(o,o)-Rr*Rr;float t=(-B+sqrt(max(0.,B*B-A*C)))/max(1e-5,A);if(t>70.)return vec3(0.);vec3 h=ro+rd*t;float a=atan(h.y,h.x)/TAU,fw=t*.0035;vec3 c=vec3(0.);
  for(int j=0;j<3;j++){float f=float(j),m=floor(Rr*(9.+f*13.));vec2 g=vec2(a*m,h.z*(1.5+f*1.1)+f*3.7+k);vec2 i=floor(g),e=fract(g)-.5;float hh=h2(vec2(mod(i.x,m),i.y)+k*7.);float den=N(vec3(cos(a*TAU)*1.3,sin(a*TAU)*1.3+k,h.z*.16)).x;float on=step(1.-.55*SS(.38,.70,den),hh);vec2 of=(vec2(h1(hh*51.),h1(hh*87.))-.5)*.5;vec2 s=(e-of)*vec2(1.,1.);float bl=exp(-dot(s,s)*vec2(34.,0.).x);c+=on*bl*(hh>.9?vec3(.70,.85,1.3):h1(hh*31.)>.86?vec3(1.,.24,.30):vec3(1.,.62,.27))*(1.8-.4*f);}
  float m=floor(Rr*2.);float x=abs(fract(a*m)-.5)*TAU*Rr/m;float ri=floor(a*m);float ln=exp(-x*x*260.);float fl=pow(.5+.5*sin(h.z*(2.2+h1(ri))+uT*(h1(ri*3.)>.5?16.:-13.)+ri*4.),7.);c+=ln*(.12+2.4*fl)*(h1(ri*3.)>.5?vec3(1.,.90,.74):vec3(1.,.13,.08))*step(.35,h1(ri*1.9));float y=abs(fract(h.z*.16)-.5)/.16;c+=exp(-y*y*60.)*vec3(1.,.52,.18)*.35;
  return c*exp(-t*.045)*SS(.3,2.,t);}
vec3 sky(vec2 b,float z,float mu){vec3 c=vec3(0.);
  for(int j=0;j<5;j++){float F=float(j)*.2+z*.011,f=fract(F),id=floor(F)*7.+float(j)*31.;float k=mix(11.,1.6,f);vec2 g=b*k+id*3.7,i=floor(g),e=fract(g)-.5;for(int n=0;n<1;n++){float h=h2(i+id);vec2 o=(vec2(h1(h*91.),h1(h*57.))-.5)*.62;float d2=dot(e-o,e-o),br=pow(h1(h*23.),7.)*2.4+.10;vec3 co=h1(h*71.)>.62?vec3(1.,.66,.40):vec3(.62,.78,1.3);c+=co*step(.42,h)*br*(.00045/(d2+.00030))*sin(f*3.14159);}}
  vec4 n=N(vec3(b*.38,z*.006+3.)),m=N(vec3(b*1.5+n.xy,z*.010)),w=N(vec3(b*4.6+m.xy*1.4,z*.02));float ba=exp(-pow(dot(b,vec2(.42,.91))*.62+(n.x-.5)*1.5,2.)*2.2);float du=SS(.38,.64,m.y*.6+w.x*.4);
  c+=(mix(vec3(.10,.07,.20),vec3(.95,.52,.26),m.z*w.y*1.7)*.42*w.z*(1.-.88*du)+vec3(.02,.03,.07)*n.y)*ba;return c*mu;}
vec3 deep(vec2 s,float z){float l=length(s)+1e-4,a=atan(s.y,s.x);float br=.5+.5*sin(uT*.23);float tE=mix(.74,.40,uSp*uSp)*min(1.,uVw.x/uVw.y*1.2)*(1.+.02*br)*(1.+.010*sin(a*3.+uT*.3));s=R(.03*uT)*s;s=mix(s,R(1.6*uPm.x*exp(-l))*s,step(2.5,uPm.y)*step(uPm.y,3.5));
  float r2=tE*tE/(l*l);vec2 b=s*(1.-r2);float mu=1./max(.16,abs(1.-r2*r2));vec3 c=sky(b*1.35,z,min(3.4,mu))*(l<tE?SS(.70,1.,l/tE)*.8:1.);
  float R1=tE*.745,y=(l-R1)/tE;float th=N(vec3(cos(a)*1.7,sin(a)*1.7,uT*.07)).x,do_=.35+.65*pow(.5+.5*sin(a+1.1+uT*.05),2.);
  c+=vec3(1.,.70,.44)*(.0030/(abs(y)+.0034))*do_*(.35+1.1*th)*SS(-.02,.0,y)*exp(-max(0.,y)*20.);c+=vec3(1.,.86,.70)*.0011/(abs(y+.034)+.0013)*do_*.55*SS(-.05,-.034,y);
  for(int j=0;j<3;j++){float f=float(j),lr=log(l/R1+.02),an=a-lr*(2.2+f*.6)+uT*.05+f*2.1;vec3 k=vec3(cos(an)*(2.3+f*1.5),sin(an)*(2.3+f*1.5),lr*.8-z*(.030+.012*f)+f*4.);vec4 n=N(k),m=N(k*vec3(2.7,2.7,.9)+n.xyz);float e=abs(n.x-.5+(m.y-.5)*.30);float cl_=SS(.46,.78,m.w*.5+n.w*.5);c+=mix(vec3(.50,.20,.08),vec3(1.,.72,.46),m.z)*(exp(-e*150.)*.62+exp(-e*24.)*.05)*cl_*SS(.0,.10,y)*SS(2.4,.5,y)*(.8-.18*f);}
  {vec4 n=N(vec3(s*1.7,uT*.05)),m=N(vec3(s*4.2+n.xy,uT*.08));c+=vec3(.030,.026,.055)*pow(SS(.45,.9,n.x*.6+m.x*.4),2.)*SS(.0,-.2,y);}
  return c*1.15;}
vec2 shp(vec2 p,float z){float e=uPm.x;if(e<.002)return p;int m=int(uPm.y+.5);if(m==1)return p/(1.+1.1*e);if(m==2)return p*(1.+1.3*e);if(m==3)return R(e*z*.42)*p;if(m==4)return p+e*.9*sin(p.yx*2.3+z*.8+uT*.5);if(m==5)return vec2(p.x+e*.7*sin(floor(p.y*2.+.5)*2.1+uT*.6),p.y);float a=atan(p.y,p.x),n=TAU/(2.+floor(e*3.5));float b=abs(mod(a,n)-n*.5);return mix(p,length(p)*vec2(cos(b),sin(b)),min(1.,e*2.));}
const float CL=15.;
vec3 soap(float x){return .5+.5*cos(TAU*(x*vec3(1.,1.13,1.31)+vec3(.02,.36,.66)));}
float skinR(vec3 k){float u=k.z/CL;float w=.5+.5*cos(u*TAU);return mix(4.1,.95,pow(w,5.))+(N(vec3(k.xy*.34,k.z*.22)+uT*.05).x-.5)*.75+(N(k*.8-uT*.09).y-.5)*.16;}
vec3 cyto(vec3 ro,vec3 rd,float ji){vec3 c=vec3(0.),fog=vec3(.010,.060,.066);float t=.06+.14*ji;float T=1.,ls=.12;
  for(int i=0;i<74;i++){vec3 p=ro+rd*t;vec3 k=vec3(p.xy-way(p.z),p.z);k.xy=shp(k.xy,p.z-uZ);float l=length(k.xy);float wl=skinR(k)-l;
    if(wl<.012){vec2 e=vec2(.05,0.);
      #define SW(P) (skinR(P)-length((P).xy))
      vec3 n=normalize(vec3(SW(k+e.xyy),SW(k+e.yxy),SW(k+e.yyx))-wl);float nv=abs(dot(n,rd)),f=pow(1.-nv,2.4),ws=pow(.5+.5*cos(k.z/CL*TAU),1.6);vec3 r=reflect(rd,n);
      vec3 in_=mix(vec3(.008,.085,.098),vec3(.070,.040,.150),SS(.35,.65,N(k*.5+uT*.03).x));vec3 s=in_*(.35+.6*nv)+mix(vec3(.05,.30,.31),mix(vec3(.20,.62,.66),soap(f*1.15+n.y*.32+k.z*.05+uT*.03),.62),.25+.75*ws)*f*(.22+.72*ws)+soap(nv*2.2+N(k*1.6+uT*.06).x*1.4)*.045*(1.-f);
      s+=vec3(.85,1.,.95)*pow(max(0.,dot(r,normalize(vec3(-.45,.75,.48)))),60.)*.8+vec3(1.,.6,.45)*pow(max(0.,dot(r,normalize(vec3(.6,-.5,.5)))),24.)*.16;
      c+=T*s*exp(-t*.050);T=0.;break;}
    float d=wl*.72;
    {float ci=floor(k.z/CL),z=k.z-(ci+.5)*CL,sd=h1(ci*3.7+1.);float g=clamp(z,-3.3,3.3);vec2 ax=vec2(1.15*sin(g*.55+sd*6.+uT*.10),1.0*cos(g*.47+sd*4.+uT*.08)*.85);vec2 q=k.xy-ax;float tw_=g*2.1+uT*.22;q=R(-tw_)*q;float cap=max(0.,abs(z)-3.3);
      float a1=length(vec3(q-vec2(.50,0.),cap)),a2=length(vec3(q+vec2(.50,0.),cap));float a=min(a1,a2)-.004;float zi=floor(g/.20+.5)*.20;float ru=length(vec3(max(0.,abs(q.x)-.48),q.y,k.z-(ci+.5)*CL-zi))-.004;
      float x=.0072/max(.0045+.0016*t,a);c+=T*vec3(1.,.86,.70)*x*sqrt(x)*1.25*exp(-t*.05);float y=.0040/max(.004+.001*t,ru);float hh=h1(zi*7.3+ci);c+=T*(q.x*(hh-.5)>0.?vec3(1.,.45,.36):vec3(.36,.66,1.2))*y*sqrt(y)*1.1*exp(-t*.07);d=min(d,max(.022+.006*t,min(a,ru)*.7));}
    {vec3 P=vec3(3.1,3.1,3.75),i_=floor(k/P),g=k-(i_+.5)*P;float h=h1(dot(i_,vec3(1.,57.,113.))+.7);if(h>.45){g-=(vec3(h1(h*91.),h1(h*57.),h1(h*33.))-.5)*1.7+.16*sin(uT*.3*(1.+h)+h*vec3(40.,60.,20.));float R_=.13+.42*h1(h*17.);float sd=length(g)-R_;float sh=exp(-abs(sd)*46.);c+=T*mix(vec3(.25,.75,.72),soap(h*3.+g.y*1.3+uT*.05),.6)*sh*min(1.5,ls*14.)*.075*exp(-t*.07)*SS(.25,.9,t);d=min(d,max(.03+.004*t,abs(sd)*.75));}else d=min(d,.55);}
    for(int j=0;j<1;j++){float s_=2.1;vec3 g=k*s_+vec3(0.,0.,float(j)*5.)+.35*sin(k.yzx*.9+uT*.22);vec3 i_=floor(g),f=fract(g)-.5;float h=h1(dot(i_,vec3(1.,57.,113.))+float(j)*9.);vec3 o=(vec3(h1(h*91.),h1(h*57.),h1(h*33.))-.5)*.66;float dd=length(f-o)/s_;float de=SS(.40,.62,N(k*.33+3.).z);float x=.0085/(dd+.0058+.0012*t);c+=T*(h<.4?vec3(.36,1.,.82):h<.72?vec3(1.,.56,.42):vec3(.92,.96,1.))*x*x*min(1.6,ls*13.)*1.5*(.12+de)*exp(-t*.09)*step(.25,h1(h*7.))*SS(.15,.6,t);d=min(d,max(.07+.01*t,dd*.8));}
    c+=T*fog*d*.26*(.6+.8*N(k*.4+uT*.02).x);ls=d*(.94+.10*ji);t+=ls;if(t>46.)break;}
  c+=T*vec3(.012,.075,.085)*exp(-t*.02);
  return c;}
vec3 abyss(vec3 ro,vec3 rd,float ji){vec3 c=vec3(0.);float t=.15+.3*ji,ls=.1;
  for(int i=0;i<66;i++){vec3 p=ro+rd*t;vec3 k=vec3(p.xy-way(p.z),p.z);k.xy=shp(k.xy,p.z-uZ);vec3 P=vec3(5.6,5.2,6.5);float iz=floor(k.z/P.z);k.xy=R(iz*1.31)*k.xy+vec2(h1(iz*3.1+.2)-.5,h1(iz*5.7+.6)-.5)*vec2(2.2,2.0);k.x+=floor(k.y/P.y)*2.3;vec3 i_=floor(k/P),g=k-(i_+.5)*P;float h=h1(dot(i_,vec3(1.,57.,113.))+1.3),h2_=h1(h*91.),h3_=h1(h*37.);vec3 bd=P*.5-abs(g);float d=.9,fo=exp(-t*.080)*min(1.4,ls*7.)*SS(.2,1.4,t)*SS(0.,.55,min(bd.x,min(bd.y,bd.z)));
    g-=(vec3(h2_,h3_,h1(h*57.))-.5)*vec3(1.1,1.0,1.8)+.25*sin(uT*.25*(1.+h)+h*vec3(40.,60.,20.));g.xy=R((h2_-.5)*1.7+.15*sin(uT*.4+h*9.))*g.xy;g.yz=R((h3_-.5)*1.5)*g.yz;
    if(h<.60){float ph=uT*1.5+h*40.,pu=pow(.5+.5*sin(ph),2.),Rr=(.62+.42*h2_)*(1.-.18*pu);g.y-=.75;float r=length(g.xz),a=atan(g.z,g.x);vec3 tc=h<.2?vec3(1.,.42,.26):h<.4?vec3(.20,.62,1.):vec3(.70,.34,1.);
      float el=length(g/vec3(1.,.80+.25*pu,1.))-Rr;float bell=g.y>0.?abs(el)*.8:length(vec2(r-Rr,g.y));float ed=pow(.5+.5*cos(a*16.),6.);float x=.0075/(bell+.0055+.0012*t);c+=tc*x*(g.y>-.02?1.:.8)*(.20+.45*ed+.75*exp(-abs(g.y)*13.))*fo;d=min(d,max(.035+.006*t,bell*.75));
      float dn=-g.y;if(dn>-.1){float lg=2.0+.8*h3_;float n=TAU/14.,ia=floor(a/n+.5),wv=.10*dn*sin(dn*3.-ph*.8+ia*1.3);float af=(a-ia*n-wv*.6)*r;float rr=Rr*(1.-.16*dn)+wv;float th=length(vec2(r-rr,af));float cut=max(0.,dn-lg*(.6+.4*h1(ia+h*7.)))+max(0.,-dn);th=length(vec2(th,cut));float y=.0046/(th+.0032+.0010*t);float run=pow(.5+.5*sin(dn*5.-ph*1.6+ia),8.);c+=tc*mix(vec3(1.),vec3(1.2,1.1,.8),run)*y*(.75+2.6*run)*exp(-dn*.55)*fo;d=min(d,max(.018+.006*t,th*.62));
        float am=length(vec2(r-.10-.05*sin(dn*9.-ph),max(0.,dn-1.6)));c+=tc.brg*.0045/(am+.012+.002*t)*1.1*fo*exp(-dn);d=min(d,max(.05,am*.7));}
    }else if(h<.88){vec3 e=vec3(.62,1.,.62);float Rr=.62+.25*h2_;float sd=(length(g/e)-Rr)*.62;float a=atan(g.z,g.x),n=TAU/8.,af=abs(mod(a+n*.5,n)-n*.5)*length(g.xz);float ro_=length(vec2(af,sd));float yy=g.y/Rr;float oar=pow(.5+.5*sin(yy*42.-uT*6.),3.);vec3 rr_=rb(yy*.8-uT*.22+h);float x=.012/(ro_+.010+.002*t);c+=mix(vec3(.7),rr_,.8)*x*(.08+.85*oar)*SS(1.,.86,abs(yy))*fo;float y=.008/(abs(sd)+.010+.002*t);c+=vec3(.16,.34,.42)*y*.24*fo;d=min(d,max(.03+.006*t,min(abs(sd)*.9+.01,ro_)*.8));
    }else{float r=length(g.xy),a=atan(g.y,g.x);float q=r*1.25;float tn=(a+uT*.12)/TAU-q;float f=abs(fract(tn)-.5);float ds=length(vec2((.5-f)*max(.25,r)*1.4,g.z+.2*sin(r*3.+uT*.3)));ds=max(ds,r-1.9);float run=pow(.5+.5*sin(r*9.-uT*1.8),6.);c+=mix(vec3(.24,.42,1.),vec3(.60,.95,1.),run)*.011/(ds+.012+.002*t)*(.16+.75*run)*fo;d=min(d,max(.03+.006*t,ds*.55));}
    {float s_=1.15;vec3 u=k*s_+.4*sin(k.yzx*.7+uT*.2);vec3 j=floor(u),f=fract(u)-.5;float hh=h1(dot(j,vec3(1.,57.,113.))+.4);vec3 o=(vec3(h1(hh*91.),h1(hh*57.),h1(hh*33.))-.5)*.7;float dd=length(f-o)/s_;float x=.011/(dd+.007+.0014*t);float wake=exp(-pow(t-3.,2.)*.05);c+=mix(vec3(.12,.85,.80),vec3(.25,.5,1.),hh)*x*x*(.12+1.1*wake)*step(.35,hh)*min(1.6,ls*9.)*exp(-t*.10)*SS(.2,.8,t);d=min(d,max(.10+.012*t,dd*.85));}
    ls=d*(.92+.14*ji);t+=ls;if(t>30.)break;}
  vec4 n=N(vec3(rd.xy*2.4,uZ*.012+uT*.02));c+=vec3(.0015,.007,.017)+vec3(.006,.030,.055)*pow(SS(.4,.8,n.x*.6+n.y*.4),2.)+vec3(.01,.06,.09)*SS(.1,1.1,rd.y)*n.z;
  return c*1.25;}
void main(){vec2 q=(uv*2.-1.)*uVw;if(uSg>0.){q=R(uRo)*q;O=vec4(sgr(q/uSg,uBr,vec3(0.))*uDim,1.);return;}
  q=R(uRo)*(q-uPt);vec2 s=q/uVw.y;float l2=length(s);if(uVo.x>.003)s=R(-uVo.x*1.5*exp(-l2*l2*2.2))*s;vec3 rd=normalize(vec3(s*uFo*(1.+.16*min(4.,l2*l2)*uSp),1.));float ji=h2(gl_FragCoord.xy+fract(uT*7.)*61.);
  vec2 w0=way(uZ),w1=way(uZ+9.);rd.xy+=(w1-w0)/9.*rd.z*max(0.,uLk[2][2]);rd=normalize(uLk*rd);vec3 ro=vec3(w0+uC,uZ),c=vec3(0.);float t=.10+.35*ji;
  if(uW==11){c=deep(s,uZ);}else if(uW==12){c=cyto(ro,rd,ji);}else if(uW==14){c=abyss(ro,rd,ji);if(uVo.x>.003){float lr=log(l2+.03),b=atan(s.y,s.x)+lr*1.9-uVo.y;vec2 u=vec2(cos(b),sin(b));vec4 n1=N(vec3(u*.75,lr*.55+uVo.y*.10)),n2=N(vec3(u*1.9+n1.xy*.35,lr*1.1+uVo.y*.17+3.));float f=exp(-abs(n1.x-.5)*34.)*.6+exp(-abs(n2.y-.5)*26.)*.5;c+=mix(vec3(.05,.30,.46),vec3(.45,.95,1.),SS(.8,.05,l2))*f*SS(.03,.22,l2)*exp(-l2*l2*1.1)*.42*uVo.x;}}else for(int i=0;i<64;i++){vec3 p=ro+rd*t;vec3 k=vec3(p.xy-way(p.z),p.z);k.xy=shp(k.xy,p.z-uZ);int w=zone(k.z+(N(vec3(k.xy*.8,k.z*.25)).x-.5)*9.);vec3 e;float d=fab(w,k,e);d=max(d,.004+.006*t);float fo=exp(-t*.075);float x=.0135/d;c+=e*fo*x*sqrt(x)*2.1*min(1.,t*.8);t+=d*(1.05+.12*ji)+.012*t;if(t>34.)break;}
  if(uW<11||uW==13){c*=.5;c=c*c/(c+.34);c/=1.+.36*max(c.r,max(c.g,c.b));}
  if(uW<0||uW==1){float P=uW==1?5.5:8.,i0=floor(ro.z/P);for(int j=4;j>=(uLk[2][2]<.75?-4:0);j--){float i=i0+float(j);if(zone((i+.5)*P)!=1)continue;c+=disc(ro,rd,i,P).rgb;}}
  if(uW<0||uW==6){float k=uW==6?1.:SS(LZ*5.6,LZ*6.02,uZ+3.)*SS(LZ*7.05,LZ*6.9,uZ);if(k>0.){vec3 r2=vec3(uC,uZ),d2=normalize(uLk*vec3(q/uVw.y*uFo,1.));c+=k*(city(r2,d2,2.3,0.)+city(r2,d2,4.4,5.)*.8);}}
  if((uW!=12&&uW!=14)||uSp>.4){float a=atan(s.y,s.x);for(int j=0;j<3;j++){float n=90.+70.*float(j),i=floor(a/TAU*n),h=h1(i*1.31+float(j)*17.),f=abs(fract(a/TAU*n)-.5);float z=fract(h*7.+uZ*(.010+.012*h));float r=.05/(1.02-z);float L=.10+.55*uSp;float x=(l2-r)/(r*L+.02);float br=step(.70,h)*SS(0.,.10,x+.02)*SS(1.,.2,x)*SS(.36,.02,f)*SS(.0,.25,z);c+=(uW==11?SS(.36,.62,l2):1.)*mix(vec3(.55,.75,1.35),vec3(1.2,.82,.55),h1(i+3.))*br*(.10+.9*uSp)*uTk;}}
  if(uEl.y>.002){float lu=dot(c,vec3(.36,.46,.18));c=mix(c,uEt*lu*2.3,min(.92,uEl.y*.75))*(1.+.35*uEl.y);}
  if(uEl.z>.002)for(int j=0;j<4;j++){float f=fract(float(j)*.25+uZ*.035+uT*.05);vec2 g=s*mix(9.,1.1,f)+float(j)*7.3,i=floor(g),e=fract(g)-.5;float h=h2(i+float(j)*13.);vec2 o=(vec2(h1(h*91.),h1(h*57.))-.5)*.6;o+=.12*sin(uT*(1.+h)+h*40.);float d2=dot(e-o,e-o);c+=uEc*step(1.-.42*min(1.,uEl.z),h)*(.0016/(d2+.0016))*sin(f*3.14159)*1.3*min(1.5,uEl.z);}
  if(uBt>.002){float lu=dot(c,vec3(.36,.44,.20));c=mix(c,mix(vec3(.62,.82,1.5),vec3(1.4,.50,.24),SS(.25,1.5,l2))*lu*1.35,uBt*.45);}
  c*=uBr;
  if(uMb>.01){vec3 h=vec3(0.);vec2 ce=.5+uPt/uVw*.5,q0=uv-ce;for(int i=0;i<7;i++){float k=(float(i)+ji)/7.;h+=texture(uPv,ce+q0*(1.-k*(.045+.085*uSp))).rgb;}c=mix(c,h/7.,uMb);}
  O=vec4(min(c,vec3(9.)),1.);}`;
  const hyU = (o) => {
    const d = {
      uT: S.t,
      uZ: 0,
      uC: [0, 0],
      uPt: null,
      uRo: 0,
      uFo: VH > 1.6 ? 1.15 : 0.95,
      uBr: 1,
      uMb: 0,
      uDim: 1,
      uSg: 0,
      uSp: 0,
      uTk: 1,
      uW: -1,
      uTi: [1, 1, 1],
      uBt: 0,
      uEl: [0, 0, 0],
      uPm: [0, 0],
      uLk: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      uVo: o.uW === 14 && S.iid === 9 ? [SW.w * S.F, SW.a] : [0, 0],
      ...o,
    };
    for (const k in d) {
      const v = d[k];
      if (v == null) continue;
      k === "uW"
        ? base.U.uW && gl.uniform1i(base.U.uW, v)
        : Array.isArray(v)
          ? v.length === 9
            ? m3(k, v)
            : (v.length === 2 ? f2 : f3)(k, v)
          : f1(k, v);
    }
  };
  const WAY = 7.6;
  const CROWD = (() => {
    const n = PHONE ? 40 : 84,
      C = [
        [0.95, 0.5, 0.28],
        [0.35, 0.55, 1],
        [0.92, 0.88, 0.8],
        [0.95, 0.3, 0.34],
        [0.3, 0.8, 0.72],
        [0.98, 0.76, 0.36],
        [0.62, 0.46, 1],
        [0.7, 0.74, 0.82],
      ],
      SK = [
        [1, 0.74, 0.56],
        [0.8, 0.52, 0.36],
        [0.56, 0.34, 0.23],
        [0.94, 0.66, 0.48],
        [0.42, 0.26, 0.18],
      ],
      o = [];
    let r = 11;
    const q = () => {
      r = (r * 16807) % 2147483647;
      return r / 2147483647;
    };
    for (let i = 0; i < n; i++) {
      const x = i % 5 === 4,
        k = [0, 1, 2, 4, 1, 0, 2, 3][(q() * 8) | 0];
      let lx = (q() * 2 - 1) * (WAY - 1.2);
      if (Math.abs(lx) < 0.75) lx = (lx < 0 ? -1 : 1) * (0.75 + q() * 0.8);
      o.push({
        k,
        x: lx,
        z: (i * 0.618) % 1,
        cross: x,
        dir: q() < 0.5 ? -1 : 1,
        v: 0.86 + 0.34 * q(),
        ph: q(),
        h: 0.94 + 0.12 * q(),
        a: C[(q() * 8) | 0],
        b: C[(q() * 8) | 0].map((v) => v * 0.42),
        s: SK[(q() * 5) | 0],
        tel: q() < 0.3,
        w: q() * TAU,
      });
    }
    return o;
  })();
  const PLAN = 48,
    LOT = 15,
    CMAP = new Float32Array(PLAN * PLAN * 4);
  {
    let r = 77;
    const q = () => {
      r = (r * 16807) % 2147483647;
      return r / 2147483647;
    };
    const D = {};
    for (let j = 0; j < PLAN; j++)
      for (let i = 0; i < PLAN; i++) {
        const o = (j * PLAN + i) * 4,
          a = q(),
          b = q(),
          c = q(),
          st = i % 4 === 0 || j % 4 === 0;
        const k = (i >> 2) + "," + (j >> 2);
        if (!D[k]) D[k] = [q(), q()];
        const d = D[k][0];
        let h = 0,
          t = 0;
        if (!st) {
          const mid = i % 4 === 2 && j % 4 === 2;
          if (d < 0.1) {
            t = 4;
            h = 0;
          } else if (a < (d < 0.42 ? 0.72 : 0.26) && !mid) {
            t = 1;
            h = 6.5 + 4.5 * b;
          } else if (a < (d < 0.42 ? 0.94 : 0.56) && !mid) {
            t = 2;
            h = 17 + 18 * b;
          } else {
            t = 3;
            h = (d > 0.7 ? 85 : 52) + (d > 0.7 ? 120 : 60) * b * b;
          }
        }
        CMAP[o] = h;
        CMAP[o + 1] = t;
        CMAP[o + 2] = c;
        CMAP[o + 3] = st ? 1 : 0;
      }
  }
  const CMT = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, CMT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PLAN, PLAN, 0, gl.RGBA, gl.FLOAT, CMAP);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  const ROUND = 300,
    BEND = 9,
    HOP = [
      [0, 0, 0, 0, 1, -1, 0],
      [120, 0, 120, 1, 0, 0, 1],
      [180, 60, 120, 0, 1, 1, 0],
      [240, 60, 180, -1, 0, 0, 1],
    ];
  function wayAt(s) {
    const lap = Math.floor(s / ROUND),
      u = s - lap * ROUND;
    let k = 3;
    while (k > 0 && u < HOP[k][0]) k--;
    const L = HOP[k],
      Z = lap * 180,
      N = k < 3 ? HOP[k + 1] : [300, 0, 180, 0, 1, -1, 0];
    let c = null,
      e = 0;
    if (u - L[0] < BEND) {
      c = L;
      e = u - L[0];
    } else if (N[0] - u < BEND) {
      c = N;
      e = u - N[0];
    }
    if (c) {
      const w = e + BEND,
        A = 2 * BEND - w,
        q = 4 * BEND,
        dx = c[5] * A + c[3] * w,
        dz = c[6] * A + c[4] * w,
        l = Math.hypot(dx, dz);
      return [
        c[1] - (c[5] * A * A) / q + (c[3] * w * w) / q,
        Z + c[2] - (c[6] * A * A) / q + (c[4] * w * w) / q,
        dx / l,
        dz / l,
      ];
    }
    return [L[1] + L[3] * (u - L[0]), Z + L[2] + L[4] * (u - L[0]), L[3], L[4]];
  }
  const upAt = (s) => {
    const u = mod(s, ROUND);
    return 1.52 + 37 * ss(66, 114, u) * (1 - ss(130, 184, u));
  };
  const lotAt = (x, z) => {
    const i = mod(Math.floor(x / LOT + 0.5), PLAN),
      j = mod(Math.floor(z / LOT + 0.5), PLAN);
    return CMAP[(j * PLAN + i) * 4];
  };
  function inSight(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.2);
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (lotAt(mix(a[0], b[0], k), mix(a[2], b[2], k)) > mix(a[1], b[1], k)) return 0;
    }
    return 1;
  }
  const CITY =
    HD.replace("uniform float uJx;", "") +
    `in vec2 uv;out vec4 O;uniform vec2 uVw,uPt;uniform vec3 uRo;uniform mat3 uCam;uniform float uFov,uBt,uMb;uniform sampler2D uPv,uMap;uniform vec3 uLC,uEl;
#define SS smoothstep
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
const float C=15.;const vec3 DUSK=vec3(.50,.21,.15);
vec3 neon(float r){return r<.22?vec3(1.,.36,.20):r<.42?vec3(1.,.22,.46):r<.62?vec3(.22,.72,1.15):r<.80?vec3(1.,.78,.42):vec3(.30,1.,.72);}
vec3 face(float u,float y,float hh,float ty,float sd,float fc,float t,float lit){
  vec3 base=mix(vec3(.030,.034,.060),vec3(.050,.040,.060),sd)*(.55+.45*fc)+vec3(.30,.13,.07)*exp(-y*.16)*.16+vec3(.05,.07,.15)*SS(20.,120.,y)*.5;vec3 col=base;float px=max(fwidth(u),fwidth(y));
  if(y<4.3&&lit>.5){float n=u/5.,b=floor(n),f=fract(n)*5.,r=h2(vec2(b+sd*31.,fc*7.+sd));vec3 sc=neon(r);float gls=SS(.30,.38,f)*SS(4.70,4.62,f)*SS(.55,.62,y)*SS(2.75,2.68,y);
    float door=step(3.5,f);float mu=1.-.8*SS(.06,.03,abs(f-3.5))-.6*SS(.05,.02,abs(f-1.9));vec2 g=vec2(f*2.6,y*2.3),gi=floor(g);float it=h2(gi+b*7.+sd*13.);float sh=SS(.45,.30,abs(fract(g.x)-.5))*SS(.5,.25,abs(fract(g.y)-.42));vec3 in_=mix(vec3(1.,.74,.44),sc,.35);
    vec3 w=in_*(.42+.30*SS(2.7,1.2,y))*mu;w=mix(w,mix(neon(it),vec3(1.,.9,.7),.5)*(.25+.95*it),sh*(1.-door)*.75*SS(.10,.03,px));col=mix(col,w,gls);
    float aw=SS(2.80,2.86,y)*SS(3.38,3.32,y)*SS(.15,.2,f)*SS(4.85,4.8,f);float str=step(.5,fract(f*1.6));col=mix(col,r<.5?mix(sc*.65,vec3(.55,.48,.42),str):sc*.10,aw);
    float sg=SS(3.48,3.54,y)*SS(4.12,4.06,y);float le=step(.30,h2(vec2(floor(f*3.4),b+sd*9.)))*SS(.5,.32,abs(fract(f*3.4)-.5))*SS(.22,.16,abs(y-3.80));col+=sc*sg*le*SS(.8,1.,f)*SS(4.2,4.,f)*1.9+sc*exp(-abs(y-3.8)*2.6)*.10;return col;}
  if(ty<1.5){float n=u/5.,b=floor(n),f=fract(n)*5.;vec3 br=mix(vec3(.16,.075,.055),mix(vec3(.10,.10,.13),vec3(.17,.13,.085),h2(vec2(b,sd+2.))),h2(vec2(b+3.,sd)));col=br*(.25+.95*exp(-(y-4.)*.30))*(.8+.2*step(.12,fract(y*4.)));vec2 g=vec2((f-.55)/1.35,(y-4.75)/2.7),i=floor(g),q=fract(g);float in_=step(0.,g.x)*step(g.x,3.)*SS(.14,.18,q.x)*SS(.86,.82,q.x)*SS(.10,.14,q.y)*SS(.70,.66,q.y);float on=step(.42,h2(i+b*5.+sd*17.));vec3 w=mix(vec3(1.,.60,.28),vec3(1.,.80,.55),h2(i+b))*(.45+.4*SS(.1,.7,q.y))*(1.-.7*SS(.05,.02,abs(q.x-.5)));col=mix(col,on*w+vec3(.015,.02,.04),in_);col+=vec3(.6,.5,.42)*.12*SS(.1,.0,abs(q.y-.74))*step(0.,g.x)*step(g.x,3.);return col;}
  if(ty<2.5){vec2 g=vec2(u/2.5,(y-4.3)/3.1),i=floor(g),q=fract(g);float in_=SS(.18,.21,q.x)*SS(.82,.79,q.x)*SS(.20,.24,q.y)*SS(.82,.78,q.y);float r=h2(i+sd*41.),on=step(.50,r);float cu=.55+.45*SS(.0,.35,abs(q.x-.2-.6*h2(i+9.)));vec3 w=mix(vec3(1.,.56,.25),vec3(1.,.82,.58),h2(i+3.));if(r>.94)w=vec3(.45,.65,1.3)*(.6+.4*sin(uT*7.+r*90.)*sin(uT*3.1));
    vec3 a=mix(vec3(.11,.085,.085),vec3(.075,.085,.12),step(.5,sd))*(.30+.7*exp(-(y-4.)*.10));a=mix(a,on*w*cu*.72+vec3(.010,.016,.035),in_);float ba=step(.45,h2(vec2(i.x,sd*7.)));a+=ba*vec3(.50,.34,.24)*(.10+.30*on)*SS(.05,.0,abs(q.y-.16))+ba*vec3(.35,.28,.25)*.16*step(q.y,.16)*step(.5,fract(u*4.))*SS(.15,.05,px);
    col=mix(a,vec3(.34,.22,.14)*.32*(.3+.7*exp(-y*.05)),SS(.35,1.6,px));}
  else{float k=fract(sd*7.);vec2 g=vec2(u/(k<.4?1.5:k<.7?3.:1.05),(y-4.3)/3.7),i=floor(g),q=fract(g);float fl=h2(vec2(i.y,sd*53.)),run=h2(vec2(floor(i.x/4.+fl*3.),i.y+sd*19.));float on=max(step(.90,fl),step(.66,run))*(.22+.78*h2(i+sd)*h2(i.yx+sd));vec3 w=mix(vec3(1.,.70,.38),vec3(.50,.72,1.15),step(.62,k*.6+.5*h2(vec2(i.y,sd))));
    float in_=k<.4?SS(.06,.10,q.x)*SS(.16,.22,q.y):k<.7?SS(.10,.24,q.y)*SS(.92,.80,q.y):SS(.28,.34,q.x)*SS(.05,.09,q.y);float gz=.5+.5*sin(u*.35+y*.022+sd*30.);vec3 a=mix(vec3(.020,.030,.062),vec3(.13,.095,.13),gz*gz*SS(4.,90.,y)*.8)*(.5+.5*fc);a+=vec3(.16,.19,.32)*.35*(1.-in_)*(k<.4?SS(.10,.04,q.x):.6*SS(.16,.05,q.y));
    vec3 far=a+w*.16*(.4+1.2*step(.80,fl));col=mix(a+w*on*in_*(.55+.25*q.y)*SS(4.3,5.,y),far,SS(.5,2.4,px));
    float top=hh-y;col+=(k<.33?vec3(1.,.55,.26):k<.66?vec3(.35,.62,1.2):vec3(1.,.86,.66))*(exp(-top*.33)*.42+1.1*SS(.35,.1,abs(top-.5)));}
  return col;}
vec2 box(vec3 ro,vec3 ir,vec3 c,vec3 h,out vec3 n){vec3 a=(c-ro)*ir,k=abs(ir)*h,t1=a-k,t2=a+k;float tn=max(max(t1.x,t1.y),t1.z),tf=min(min(t2.x,t2.y),t2.z);n=-sign(ir)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz);return tn>tf||tf<0.?vec2(1e5):vec2(tn,tf);}
vec3 sky(vec3 rd){float el=max(rd.y,0.);vec4 n=N(vec3(rd.xz*3./(el+.35),uT*.02));vec3 c=mix(DUSK,vec3(.018,.026,.080),SS(-.02,.46,el));c+=vec3(1.,.46,.26)*exp(-el*9.)*.22*(.6+.8*n.x);c=mix(c,c*1.7+vec3(.03,.01,.02),SS(.50,.78,n.y)*exp(-el*3.)*.7);vec2 st=rd.xz/max(.08,el)*40.;return c+vec3(.7,.8,1.)*step(.9988,h2(floor(st)))*SS(.25,.6,el)*.6;}
float pl(vec3 ro,vec3 rd,vec3 p){vec3 v=p-ro;float b=max(0.,dot(v,rd));return length(v-rd*b);}
vec3 scene(vec3 ro,vec3 rd,int nS,float mir,out float tO){vec3 ir=1./(rd+vec3(1e-5)*(step(vec3(0.),rd)*2.-1.)),glo=vec3(0.),c=vec3(0.);vec2 id=floor(ro.xz/C+.5),st=sign(ir.xz);vec2 dt=abs(ir.xz)*C,tx=((id+st*.5)*C-ro.xz)*ir.xz;float t=0.;tO=1e4;bool hit=false;
  for(int s=0;s<nS;s++){vec4 m=texelFetch(uMap,ivec2(mod(id,${PLAN}.)),0);float te=min(tx.x,tx.y);vec2 ce=id*C;float fo=exp(-t*.0065);
    if(m.w<.5){float hh=m.x,sd=m.z;vec3 n;
      if(m.y>3.5){for(int k=0;k<2;k++){vec2 o=(vec2(h1(sd*91.+float(k)*7.),h1(sd*37.+float(k)*3.))-.5)*8.;float R_=3.2+1.4*sd;vec3 p=vec3(ce.x+o.x,5.6,ce.y+o.y),v=ro-p;float b=dot(v,rd),q=b*b-dot(v,v)+R_*R_;if(q>0.&&-b>0.){float a=-b-sqrt(q);for(int e=0;e<3;e++){vec3 h=ro+rd*(a+sqrt(q)*float(e)*.62)-p;vec3 g=h*(1.9-.3*float(e)),i=floor(g+.6*N(h*1.3).xyz);float r=h2(i.xy+i.z*7.3);float l=length(fract(g+.6*N(h*1.3).xyz)-.5);glo+=(r>.80?vec3(1.,.72,.36)*1.0:vec3(.07,.26,.15)*(.35+.65*SS(-3.,3.,-h.y+2.)))*SS(.45,.10,l)*step(.25,r)*fo*.75;}}float tr=length(cross(vec3(rd.x,0.,rd.z),vec3(p.x-ro.x,0.,p.z-ro.z)))/length(rd.xz);}
      }else{float tl=m.y>2.5?1.:0.,in_=m.y<1.5?0.:.25+.8*sd;vec2 a=box(ro,ir,vec3(ce.x,tl>.5?hh*.29:hh*.5,ce.y),vec3(C*.5-in_,tl>.5?hh*.29:hh*.5,C*.5-in_),n);vec3 nn=n;float top=tl>.5?hh*.58:hh;if(tl>.5){vec3 n2;vec2 b=box(ro,ir,vec3(ce.x,hh*.5,ce.y),vec3(C*.5-2.2-1.6*sd,hh*.5,C*.5-2.2-1.6*sd),n2);if(b.x<a.x){a=b;nn=n2;top=hh;}}
        if(a.x<9e4&&a.x>0.){vec3 p=ro+rd*a.x;float u=abs(nn.x)>.5?p.z-ce.y+C*.5:p.x-ce.x+C*.5;bool ok=true;if(m.y<1.5&&nn.y<.5){float su=h2(vec2(floor(u/5.)+3.,sd*11.));float hs=hh*(.70+.30*su);if(su>.6)hs-=abs(fract(u/5.)-.5)*3.4;ok=p.y<hs;}
          if(ok){float f=a.x;c=nn.y>.5?vec3(.020,.022,.040)+vec3(.40,.24,.15)*.16*SS(.8,.0,C*.5-max(abs(p.x-ce.x),abs(p.z-ce.y))-in_):face(u,p.y,top,m.y,sd,abs(nn.x)>.5?1.:.35,f,1.);tO=f;hit=true;break;}}
        if(tl>.5&&sd>.45){vec3 p=vec3(ce.x,hh+5.,ce.y);float d=pl(ro,rd,p);glo+=vec3(1.,.10,.06)*.05/(d*d*.35+.03+t*.0004)*pow(max(0.,1.-d/7.),2.)*(.35+.65*SS(.2,.9,sin(uT*2.+sd*40.)))*fo*.35;}}
    }else{bool xs=mod(id.x,4.)>.5,cr=!xs&&mod(id.y,4.)<.5;vec3 o=xs?ro.zyx:ro,r=xs?rd.zyx:rd;vec2 e=xs?ce.yx:ce;float sd=h1(dot(id,vec2(3.1,7.7))+.3);
      if(!cr){for(int k=0;k<2;k++){float sx=k==0?-5.2:5.2;vec3 p=vec3(e.x+sx,5.4,e.y+(k==0?-3.:4.));float d=pl(o,r,p);glo+=vec3(1.,.64,.32)*(.018/(d*d+.010+t*.0003)+.05)*pow(max(0.,1.-d/2.3),2.)*fo;}
        float tp=(e.y-o.z)/r.z;if(tp>.2&&tp<te+.5&&tp>t-.5){vec3 p=o+r*tp;float la=p.x-e.x,sx=sign(la),al=abs(la),rs=h1(sd*77.+sx*3.);
          if(rs>.42&&al>5.7&&al<7.3){float hs=2.2+4.6*h1(rs*31.),y=p.y-4.9;if(y>0.&&y<hs){vec3 sc=neon(h1(rs*57.));vec2 g=vec2((al-5.7)/1.6,y);float ed=min(min(g.x,1.-g.x)*1.6,min(y,hs-y));vec2 ch=vec2(g.x*5.,fract(y/1.1)*5.);float k=step(.42,h2(floor(ch)+floor(y/1.1)*9.+rs*50.))*step(1.,ch.x)*step(ch.x,4.)*step(.7,ch.y);float fk=rs>.93?step(.2,fract(sin(floor(uT*9.))*43.)):1.;c=sc*(.10+.85*k*fk+1.2*SS(.10,.03,ed)*fk);tO=tp;hit=true;break;}
}
          if(sd>.40&&al<7.3){float y=6.9+sd*1.6-1.5*(1.-la*la/54.);float l=length(vec2(fract(la/.62)-.5,(p.y-y)/.62))*.62;vec3 sc=sd>.75?neon(h1(floor(la/.62)+sd)):vec3(1.,.72,.40);glo+=sc*.0045/(l*l+.0022+tp*.00006)*fo*.55;}}}
      if(xs&&mod(id.y,12.)>3.5&&mod(id.y,12.)<4.5||cr&&mod(id.y,12.)>3.5&&mod(id.y,12.)<4.5){float zf=ce.y-sign(rd.z)*1.5,tp=(zf-ro.z)*ir.z;if(tp>.1&&tp>t-.5&&tp<te+.5){vec3 p=ro+rd*tp;if(p.y>7.3&&p.y<8.15){c=vec3(.05,.045,.06)+vec3(.5,.3,.18)*.25*SS(.12,.0,abs(p.y-7.45));tO=tp;hit=true;break;}
          float q=mod(p.x-uT*24.,190.);if(q<92.&&p.y<11.3&&p.y>8.15){float f=fract(q/2.3),y=p.y;c=vec3(.075,.08,.11)+vec3(1.,.86,.62)*1.05*SS(.12,.16,f)*SS(.88,.84,f)*SS(9.3,9.4,y)*SS(10.7,10.6,y)*step(.045,fract(q/23.))+vec3(1.,.25,.12)*.8*SS(.1,.03,abs(y-8.8));tO=tp;hit=true;break;}
          if(q<92.){}}}}
    if(tx.x<tx.y){t=tx.x;tx.x+=dt.x;id.x+=st.x;}else{t=tx.y;tx.y+=dt.y;id.y+=st.y;}
    if(rd.y>0.&&ro.y+rd.y*t>215.||rd.y<0.&&ro.y+rd.y*t<-.5)break;}
  vec3 sk=sky(rd);float t_=hit?tO:1e4;c=hit?mix(sk*vec3(.62,.60,.80),c,exp(-t_*(.0050+.004*mir))):sk;return c+glo;}
void main(){vec2 q=(uv*2.-1.)*uVw-uPt;vec3 rd=normalize(uCam*vec3(q*uFov/uVw.y,1.));if(uBt>.001){float b=uBt*.5;vec3 fw=uCam[2];float ct=dot(rd,fw),c2=(ct-b)/(1.-b*ct);vec3 sd=normalize(rd-fw*ct+1e-6);rd=normalize(fw*c2+sd*sqrt(max(0.,1.-c2*c2)));}
  float t0,tg=rd.y<0.?-uRo.y/rd.y:1e5;vec3 c=scene(uRo,rd,${PHONE ? 22 : 34},0.,t0);
  if(tg<t0){float t=tg;vec3 p=uRo+rd*t;vec2 id=floor(p.xz/C+.5),f=p.xz-id*C;bool zx=mod(id.x,4.)<.5,xx=mod(id.y,4.)<.5;float la=zx?f.x:f.y,lo=zx?p.z:p.x;float al=zx&&xx?0.:zx||xx?abs(la):9.;float road=SS(4.75,4.65,al);
    vec4 n=N(vec3(p.xz*.42,1.)),n2=N(vec3(p.xz*2.6,3.));float wet=SS(.36,.62,n.x)*(.45+.55*road);vec3 r=normalize(vec3(rd.x+(n2.x-.5)*.10*(1.3-wet),-rd.y+.015+(n2.y-.5)*.05,rd.z)+0.);vec3 rf=vec3(0.);for(int i=0;i<2;i++){float tt;rf+=scene(vec3(p.x,.02,p.z),normalize(r+vec3((float(i)-.5)*.03,h2(gl_FragCoord.xy+float(i)*7.)*.14*(1.25-wet),0.)),${PHONE ? 7 : 11},1.,tt);}rf*=.5;
    float fr=.08+.92*pow(1.-abs(rd.y),4.);float px=t*.0016/max(.05,-rd.y);vec3 g=mix(vec3(.050,.044,.052)*(.75+.5*n2.z)*(1.-.35*SS(.10,.03,min(abs(fract(lo/1.2)-.5),abs(fract(la/1.2)-.5)))*SS(.3,.05,px)),vec3(.020,.021,.032)*(.7+.6*n2.w),road);
    g+=vec3(1.,.60,.32)*exp(-(7.5-min(al,7.5))*.62)*.13*step(.1,al)+vec3(1.,.62,.34)*.035;g+=vec3(.30,.27,.25)*SS(.10,.03,abs(al-4.8));
    float zb=(zx!=xx)?step(5.6,abs(zx?f.y:f.x))*0.:0.;float ed=zx&&!xx?mod(id.y,4.):mod(id.x,4.);float en=zx&&!xx?f.y:f.x;if(zx!=xx&&(ed<1.5&&en<-4.2&&en>-7.0||ed>2.5&&en>4.2&&en<7.0))zb=step(.5,fract(la/1.15))*road;g=mix(g,vec3(.34,.31,.29),zb*(.45+.4*n2.x));if(zx!=xx)g+=vec3(.42,.36,.26)*.5*road*SS(.09,.05,abs(la))*step(.45,fract(lo/5.))*(1.-zb);
    vec3 e=g*1.25+rf*fr*(.18+.80*wet);c=mix(sky(vec3(rd.x,0.,rd.z))*vec3(.62,.60,.80),e,exp(-t*.0055));}
  c*=1.08;if(uEl.y>.0)c=mix(c,uLC*dot(c,vec3(.4,.45,.2))*1.6,uEl.y*.6);
  c=min(c,vec3(5.));if(uMb>.01){vec2 pc=.5+.5*uPt/uVw,q0=uv-pc;vec3 h=vec3(0.);float j=h2(gl_FragCoord.xy+fract(uT*7.));for(int i=0;i<5;i++)h+=texture(uPv,pc+q0*(1.-(float(i)+j)/5.*(.03+.10*uBt))).rgb;c=mix(c,h/5.,uMb);}O=vec4(c,1.);}`;
  const CPV =
    HD +
    `uniform sampler2DArray uW,uNm;uniform sampler2D uRg;uniform float uFr,uSt,uOc,uH,uGa,uTel,uFov,uSp,uHh;uniform vec2 uVw,uPt,uDr;uniform vec3 uRo,uAt,uCa,uCb,uCs;uniform mat3 uCam;out vec3 vC;out float vS;
void main(){int id=gl_VertexID;ivec2 a=ivec2(id&511,id>>9);float f=mod(uFr*30.,30.);int i=int(f);float k=f-float(i);vec3 b=mix(texelFetch(uW,ivec3(a,i),0).xyz,texelFetch(uW,ivec3(a,(i+1)%30),0).xyz,k)*uHh,n=normalize(texelFetch(uNm,ivec3(a,i),0).xyz+1e-4);vec4 g=texelFetch(uRg,a,0);
  mat2 r=mat2(uDr.y,-uDr.x,uDr.x,uDr.y);b.xz=r*b.xz;n.xz=r*n.xz;vec3 p=uAt+b;
  float s0=g.z;if(uSp>.01)p.xz+=uDr*uSp*s0*s0*2.6;
  vec3 q=(p-uRo)*uCam;float d=q.z;if(d<.28){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
  gl_Position=vec4((q.xy/(d*uFov/uVw.y)+uPt)/uVw,0.,1.);float px=uH/(2.*d*uFov);vec3 V=normalize(uRo-p);float nv=dot(n,V);
  if(uOc>.5){vC=vec3(nv>-.35?.80:0.);gl_PointSize=vS=clamp(px*.050,2.5,uH*.05);return;}
  int R_=int(g.x*5.1+.2);vec3 c=R_==1?mix(vec3(.34,.22,.17),vec3(.62,.44,.28),step(.6,fract(uAt.y+uHh*37.))):R_==2?uCa:R_==3?uCb:R_==4?vec3(.5):uCs;
  float sl=max(0.,n.x),sr=max(0.,-n.x),rim=pow(clamp(1.-abs(nv),0.,1.),2.2);vec3 l=vec3(1.,.60,.34)*sl*.75+vec3(.40,.62,1.15)*sr*.75+vec3(1.,.55,.32)*rim*1.25*(.6+.4*max(0.,n.y+.3))+vec3(.10,.11,.17)*(.5+.5*n.y);
  l+=vec3(.75,.52,.38)*smoothstep(3.,20.,uRo.y)*(.5+.5*nv);c*=l*(nv>-.05?1.:0.)*(.55+.9*g.z);
  if(uTel>.5){vec3 hd=vec3(0.);if(g.y>.5&&s0<.5)c+=vec3(.7,.88,1.3)*1.5;if(g.w>.5)c+=vec3(.42,.60,1.05)*max(0.,.5-n.y*.6)*.42*max(0.,nv);}
  float fo=exp(-d*.035)*smoothstep(.28,1.0,d);c=mix(c,c*vec3(1.05,.80,.72),1.-exp(-d*.04));vC=c*uGa*fo;float s=px*.0125*(.75+.7*g.z);if(s<1.3){vC*=s*s/1.69;s=1.3;}gl_PointSize=vS=min(s,uH*.012);}`;
  const CPF =
    HD +
    `in vec3 vC;in float vS;out vec4 O;uniform float uOc;void main(){float r=length(gl_PointCoord*2.-1.);float a=vS<2.2?1.:smoothstep(1.,.55,r);if(a<=0.)discard;O=vec4(vC*a,uOc>.5?vC.x*a:0.);}`;
  const PCP = prog(CPV, CPF);
  function cityDraw(v, w, h) {
    const lens = (VH > 1.6 ? 0.98 : 0.7) * (v.lens || 1),
      s = (v.z * ROUND * 10) / 1800,
      t = v.t,
      W = wayAt(s),
      A = wayAt(s + 5),
      B0 = wayAt(s - 4),
      up = upAt(s),
      hi = cl((up - 1.52) / 37),
      turn = A[0] * 0 + (B0[2] * A[3] - B0[3] * A[2]);
    const ro0 = (v.roll || 0) - turn * 0.13,
      cr = Math.cos(ro0),
      sr = Math.sin(ro0),
      hd = Math.atan2(A[2] + W[2], A[3] + W[3]),
      ya = hd + (v.oy || 0) * 0.6 + 0.07 * Math.sin(t * 0.13) + (v.pt?.[0] || 0) * 0.1,
      cl_ = (upAt(s + 3) - upAt(s - 3)) / 6,
      pi = 0.085 - 0.34 * hi + cl_ * 0.16 + (v.op || 0) * 0.5 + (v.pt?.[1] || 0) * 0.05,
      cy = Math.cos(ya),
      sy = Math.sin(ya),
      cp = Math.cos(pi),
      sp = Math.sin(pi);
    const Z = [sy * cp, sp, cy * cp],
      X0 = [cy, 0, -sy],
      Y0 = [-sy * sp, cp, -cy * sp],
      X = X0.map((a, i) => a * cr + Y0[i] * sr),
      Y = X0.map((a, i) => -a * sr + Y0[i] * cr),
      cam = [...X, ...Y, ...Z],
      off = cl(v.x * 0.7 + 0.6 * Math.sin(s * 0.05), -3.6, 3.6),
      ro = [
        W[0] + W[3] * off,
        up + 0.022 * Math.sin(s * 4.2) * (1 - (v.bt || 0)) * (1 - hi) + Math.max(-0.6, v.y * 0.5),
        W[1] - W[2] * off,
      ],
      pt = v.pt || [0, 0],
      el = v.el || [0, 0, 0];
    const Zb = Math.floor(ro[2] / 720) * 720;
    ro[2] -= Zb;
    const put = () => {
      f3("uRo", ro);
      m3("uCam", cam);
      f1("uFov", lens);
      f2("uPt", pt);
      f2("uVw", [VW, VH]);
    };
    put();
    f3("uEl", el);
    tex("uMap", CMT, 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!CB[0]) return;
    gl.enable(gl.BLEND);
    use(PCP);
    put();
    f1("uH", h);
    f1("uSp", v.bt || 0);
    const L = 62,
      list = [],
      dtm = cl(t - (cityDraw.t || t), 0, 0.1);
    cityDraw.t = t;
    for (const c of CROWD) {
      const B = CB[c.k];
      if (!B) continue;
      let p, dx, dz;
      const go = c.v * (t + 20) * 1.15;
      if (c.cross) {
        const k = Math.floor(s / 60) + (c.z < 0.5 ? 1 : c.z < 0.8 ? 0 : 2),
          N_ = wayAt(k * 60 - BEND - 0.1),
          a = mod(c.x * 9 + c.w * 9 + c.dir * go, 50) - 25,
          q = c.x * 0.8,
          n = [N_[0] + N_[2] * (BEND + 0.1), N_[1] + N_[3] * (BEND + 0.1)];
        p = [n[0] + N_[3] * a + N_[2] * q, 0, n[1] - N_[2] * a + N_[3] * q];
        dx = N_[3] * c.dir;
        dz = -N_[2] * c.dir;
      } else {
        const zz = mod(c.z * L + c.dir * go - s + 8, L) - 8,
          P = wayAt(s + zz);
        let x = cl(c.x, -6.2, 6.2) + 0.25 * Math.sin(t * 0.21 + c.w);
        const near = Math.exp(-zz * zz * 0.12) * (1 - hi);
        if (Math.abs(x - off) < 0.9) x = off + (x < off ? -1 : 1) * mix(Math.abs(x - off), 0.95, near);
        p = [P[0] + P[3] * x, 0, P[1] - P[2] * x];
        dx = P[2] * c.dir;
        dz = P[3] * c.dir;
        c.far = 1 - ss(L - 18, L - 9, zz);
      }
      p[2] -= Zb;
      const q = [p[0] - ro[0], p[1] + 1 - ro[1], p[2] - ro[2]],
        d = q[0] * Z[0] + q[1] * Z[1] + q[2] * Z[2],
        D = Math.hypot(...q);
      const see = d > -0.5 && D < 75 ? inSight(ro, [p[0], 1.2, p[2]]) : 0;
      c.on = c.on === undefined ? see : cl(c.on + (see ? 1 : -1) * dtm * 7);
      if (c.on <= 0 || d < -0.5) continue;
      list.push({ c, B, p, D, dx, dz, go, g: c.on * (c.cross ? 1 - ss(60, 74, D) : c.far) });
    }
    list.sort((a, b) => b.D - a.D);
    for (const q of list) {
      const { c, B } = q,
        l = Math.hypot(q.dx, q.dz),
        n = Math.max(500, Math.min(B.m, ((B.m * 7.5) / q.D) | 0));
      tex("uW", B.t, 4, gl.TEXTURE_2D_ARRAY);
      tex("uNm", B.n, 5, gl.TEXTURE_2D_ARRAY);
      tex("uRg", B.c, 6);
      f1("uFr", q.go / (B.step[0] * c.h) + c.ph);
      f3("uAt", q.p);
      f2("uDr", [q.dx / l, q.dz / l]);
      f1("uHh", c.h);
      f3("uCa", c.a);
      f3("uCb", c.b);
      f3("uCs", c.s);
      f1("uTel", c.tel ? 1 : 0);
      if (!(v.bt > 0.6) && q.g > 0.5 && q.D < 24) {
        f1("uOc", 1);
        gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.drawArrays(gl.POINTS, 0, Math.min(n, 2600));
      }
      f1("uOc", 0);
      f1("uGa", 1.5 * q.g * Math.pow(B.m / n, 0.55) * (PHONE ? 1.7 : 1));
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.POINTS, 0, n);
    }
    gl.disable(gl.BLEND);
  }
  const INH =
    HD.replace("uniform float uJx;", "") +
    `
in vec2 uv;out vec4 O;uniform vec2 uVw,uCr,uPt;uniform vec3 uLC,uSd;uniform mat3 uCam;uniform float uZ,uFov,uBt,uGo,uV;uniform vec2 uOf;uniform vec3 uHl;uniform sampler2D uPv;uniform float uMb;
#define S(a,b,x) smoothstep(a,b,x)
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 h3(float n){return vec3(h1(n+.13),h1(n*1.7+3.1),h1(n*2.3+7.7));}
vec2 path(float z){return vec2(sin(z*.11)*1.3+sin(z*.047+1.)*1.1,cos(z*.083)*1.0+sin(z*.137)*.5);}
vec3 gGl;float gM;vec3 gQ;
vec3 room(vec3 r){float a=atan(r.y,r.x);vec3 c=mix(vec3(.010,.012,.03),uLC*.10,S(-.6,1.,-r.z));
  c+=vec3(.42,.55,1.25)*S(.80,.97,sin(a*1.+.9+r.z*1.3))*S(.95,.2,abs(r.z));c+=vec3(1.5,.62,.28)*S(.90,.99,sin(a*1.-2.0-r.z*.8))*S(.9,.3,abs(r.z+.1))*.9;c+=vec3(.75,.35,1.1)*S(.93,.99,sin(a*3.+r.z*2.))*.35;
  c+=uLC*pow(max(0.,-r.z),6.)*1.1;return c;}
vec3 film(float x){return .5+.5*cos(TAU*(x*vec3(1.,1.13,1.31)+vec3(.02,.36,.66)));}
`;
  const INT = `
vec3 nor(vec3 p,float e){vec2 k=vec2(1.,-1.);return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}
#ifndef STEPS
#define STEPS 72
#endif
#ifndef FAR
#define FAR 26.
#endif
#ifndef LIP
#define LIP .8
#endif
void main(){vec2 q=(uv*2.-1.)*uVw-uPt;float l2=length(q/uVw.y);
  vec3 rd=normalize(vec3(q*uFov/uVw.y,-1.));
  if(uBt>.001){float b=uBt*.55,ct=-rd.z;float c2=(ct-b)/(1.-b*ct);float s=sqrt(max(0.,1.-c2*c2))/max(1e-3,length(rd.xy));rd=normalize(vec3(rd.xy*s,-c2));}
  rd=uCam*rd;rd.z=-rd.z;vec3 ro=vec3(path(uZ)+uOf,uZ);gGl=vec3(0.);float t=.02+.06*h2(gl_FragCoord.xy+fract(uT)*61.),d=0.;bool hit=false;
  for(int i=0;i<STEPS;i++){vec3 p=ro+rd*t;d=map(p);
#ifdef GLOW
    glow(p,d,t);
#endif
    if(d<.0012*t+.0006){hit=true;break;}t+=max(d*LIP*(.92+.08*fract(float(i)*.618+h2(gl_FragCoord.xy))),.004);if(t>FAR)break;}
  vec3 bg=back(rd),c=bg;
  if(hit){vec3 p=ro+rd*t;map(p);float m=gM;vec3 qq=gQ;vec3 n=nor(p,.0015+.0012*t);float nv=max(0.,-dot(n,rd));vec3 r=reflect(rd,n);r.z=-r.z;
    float ao=clamp(.35+.65*map(p+n*.22)/.22,0.,1.)*clamp(.45+.55*map(p+n*.6)/.6,0.,1.);
    vec3 L=uHl+vec3(ro.xy,ro.z)-p;float ld=length(L);L/=ld;float di=max(0.,dot(n,L)),at=1.6/(1.+ld*ld*.16),sp=pow(max(0.,dot(reflect(rd,n),L)),38.);
    float fr=pow(1.-nv,4.);c=skin(p,qq,m,n,rd,nv,fr,room(r),di*at,sp*at,ao);c=mix(bg,c,exp(-pow(t/(FAR*.52),2.2)));}
  c+=gGl;
  if(uBt>.001){float lu=dot(c,vec3(.36,.44,.20));c=mix(c,mix(vec3(.66,.82,1.45),vec3(1.4,.50,.24),S(.25,1.35,l2))*lu*1.35,uBt*.62);}
  c=min(c,vec3(6.));if(uMb>.01){vec3 h=vec3(0.);float ws=0.;vec2 pc=.5+.5*uPt/uVw,q0=uv-pc;float j=h2(gl_FragCoord.xy+fract(uT*7.));for(int i=0;i<6;i++){float k=(float(i)+j)/6.;vec2 u=pc+q0*(1.-k*(.05+.10*uBt));h+=texture(uPv,u).rgb;ws+=1.;}c=mix(c,h/ws,uMb);}
  O=vec4(c,1.);}`;
  const FAB = {
    light: `
float gy(vec3 p){return dot(sin(p),cos(p.yzx));}
float map(vec3 p){vec3 o=p;o.xy-=path(p.z);vec3 w=p*.62+vec3(0.,0.,uT*.06);w+=.55*sin(p.yzx*.37+uT*.21);float g=gy(w)/.62*.5;float f=(abs(g+.12*gy(p*1.9+uT*.2))-.03)*.72;gQ=w;gM=1.;return smax(f,(.70-length(o.xy)+.22*sin(p.z*1.1+atan(o.y,o.x)*2.))*.7,.55);}
#define GLOW
#define STEPS 78
#define FAR 20.
#define LIP .7
void glow(vec3 p,float d,float t){float k=gQ.z*.35+gQ.x*.22+uT*.05;vec3 c=mix(vec3(1.,.50,.18),mix(vec3(1.,.22,.42),vec3(.45,.50,1.),S(.3,.9,.5+.5*sin(k*2.1+1.))),S(.35,.75,.5+.5*sin(k*1.3)));float n_=N(p*.9).x;gGl+=c*.0011/(.012+abs(d))*exp(-t*.15)*(.2+1.6*n_*n_);}
vec3 back(vec3 r){return mix(vec3(.03,.006,.015),vec3(.95,.52,.24),pow(max(0.,r.z),26.))+vec3(1.2,.9,.6)*pow(max(0.,r.z),240.);}
vec3 skin(vec3 p,vec3 q,float m,vec3 n,vec3 rd,float nv,float fr,vec3 rm,float di,float sp,float ao){vec3 ir=film(nv*1.1+q.z*.25+q.x*.2);vec3 b=mix(vec3(1.,.42,.14),ir*vec3(1.1,.7,.9),.45);float sw=pow(.5+.5*sin(q.z*3.+q.x*2.3+q.y*1.7-uT*1.1),3.);return b*(.015+.75*pow(1.-nv,2.6)+.16*di+.30*sw*nv)+rm*(.30+1.3*fr)*mix(vec3(1.),ir*1.5,.6)+sp*vec3(1.8,1.3,.9);}`,
    dust: `
uniform float uK;
float map(vec3 p){vec3 c=floor(p/3.4),q=p-(c+.5)*3.4;float k=dot(c,vec3(1.,57.,113.));vec3 o=(h3(k)-.5)*2.3;float r=.015+.055*pow(h1(k*.7),6.);vec2 a=(c.xy+.5)*3.4+o.xy-path((c.z+.5)*3.4+o.z);gM=1.;gQ=vec3(k);float s=length(a)<.9?9.:length(q-o)-r;return min(s,1.1);}
#define GLOW
#define STEPS 64
#define FAR 24.
#define LIP .55
void glow(vec3 p,float d,float t){float k=gQ.x,hh=h1(k*.31);vec3 sc=hh<.3?vec3(1.,.55,.32):hh<.6?vec3(1.,.9,.8):vec3(.5,.68,1.4);if(d<1.05)gGl+=sc*.0030/(.003+d*d)*exp(-t*.10)*(.3+h1(k*.7));
  vec3 w=p*.42;float n=N(w+vec3(0.,0.,uT*.02)).x*.6+N(w*2.7).y*.28+N(w*6.3).z*.14;vec2 o=p.xy-path(p.z);float cl=S(.50,.72,n+.06*S(.5,3.,length(o)));float rg=1.-abs(N(w*1.6+3.).w*2.-1.);rg=pow(rg,7.);
  vec3 c=uK<.5?mix(vec3(.16,.28,1.),vec3(1.,.28,.52),S(.35,.65,N(w*.5+7.).z)):mix(vec3(.10,.85,.80),vec3(1.,.24,.16),S(.38,.62,N(w*.7+7.).z));float sh=S(.02,-.10,n-(N((p+vec3(.5,.7,.9))*.42+vec3(0.,0.,uT*.02)).x*.6+N((p+vec3(.5,.7,.9))*1.13).y*.28+.07));gGl+=c*(cl*.030+rg*cl*.16)*(.25+1.6*sh)*exp(-t*.12)*min(1.,t*.6)+vec3(1.,.75,.5)*rg*cl*sh*.05*exp(-t*.14);}
vec3 back(vec3 r){return uLC*.05+vec3(.4,.35,.6)*.12*pow(max(0.,r.z),6.);}
vec3 skin(vec3 p,vec3 q,float m,vec3 n,vec3 rd,float nv,float fr,vec3 rm,float di,float sp,float ao){return vec3(2.6,2.4,2.2);}`,
  };
  const INS = {
    4: ["hy", 11, 1, TXT.insides[4], 1],
    5: ["light", 0, 0.85, TXT.insides[5], 1],
    2: ["hy", 9, 1, TXT.insides[2], 1, "#8f7bff"],
    6: ["dust", 0, 1, TXT.insides[6], 1],
    17: ["dust", 1, 1, TXT.insides[17], 1],
    7: ["hy", 2, 0.9, TXT.insides[7], 0.75],
    14: ["hy", 8, 1, TXT.insides[14], 0.8, "#d8e06a"],
    15: ["hy", 3, 1, TXT.insides[15], 0.9, "#ff9d8a"],
    16: ["hy", 13, 1, TXT.insides[16], 0.9, "#8fe0a8"],
    8: ["hy", 12, 1, TXT.insides[8], 0.8, "#6fd8ff"],
    18: ["hy", 5, 1, TXT.insides[18], 0.7],
    9: ["hy", 14, 1, TXT.insides[9], 0.55, "#7fd0ff"],
    10: ["hy", 5, 1, TXT.insides[10], 0.7],
    19: ["hy", 10, 1, TXT.insides[19], 1, "#ff7a4a"],
    20: ["hy", 2, 0.9, TXT.insides[20], 0.75],
    21: ["hy", 10, 1, TXT.insides[21], 1, "#ff5a6a"],
    11: ["hy", 10, 1, TXT.insides[11], 1, "#ff6a3a"],
    12: ["hy", 9, 1, TXT.insides[12], 1, "#ffb070"],
    13: ["hy", 6, 1, TXT.insides[13], 1.3],
    0: ["city", 0, 1, TXT.insides[0], 1],
    1: ["hy", 1, 1.1, TXT.insides[1], 1.5],
    3: ["hy", 7, 1.1, TXT.insides[3], 1],
  };
  const MOOD = {
    4: "s",
    17: "s",
    6: "s",
    14: "s",
    10: "s",
    20: "s",
    0: "c",
    3: "s",
    5: "t",
    7: "t",
    15: "t",
    12: "t",
    13: "t",
    2: "w",
    16: "w",
    18: "w",
    21: "w",
    1: "w",
    8: "c",
    9: "p",
    19: "p",
    11: "p",
  };
  const LENS = { c: 1.12, s: 1.06, t: 0.7, w: 1.5, p: 0.92 };
  const IP = {};
  const inP = (k) => {
    const n = k[0] === "hy" ? "hy" + k[1] : k[0];
    return (
      IP[n] ||
      (IP[n] = prog(
        FSV,
        k[0] === "city"
          ? CITY
          : k[0] === "hy"
            ? HYP.replace("uniform int uW;", "const int uW=" + k[1] + ";")
            : INH + FAB[k[0]] + INT,
      ))
    );
  };
  const JOIN =
    HD.replace("uniform float uJx;", "") +
    `in vec2 uv;out vec4 O;uniform sampler2D uS;uniform vec2 uVw,uC,uPx;uniform float uR,uG,uSf,uR2;uniform vec2 uC2;uniform vec3 uLC;uniform vec4 uMd,uMe;uniform vec2 uMo;
vec3 motes(vec2 s){vec3 c=vec3(0.);for(int j=0;j<7;j++){float z=.55+.62*float(j)*(1.+.12*float(j));float ra=float(j)*2.4+.7;mat2 rm=mat2(cos(ra),sin(ra),-sin(ra),cos(ra));vec2 g=rm*(s*uMe.w*z+uMo+vec2(uMe.z*z,0.))*1.55+vec2(3.7,8.3)*float(j),i=floor(g),f=fract(g)-.5;float h=fract(sin(dot(i+float(j)*7.,vec2(127.1,311.7)))*43758.5);vec2 o=(vec2(fract(h*91.7),fract(h*57.3))-.5)*.86;float d=length(f-o)/(1.55*z*uMe.w);float R=.0016+.011*pow(abs(1./z-.42),1.6)*(1.+fract(h*13.));float k=smoothstep(R,R*.62,d)*(.55+.45*smoothstep(R*.4,R,d));c+=mix(vec3(1.,.93,.84),uLC,.55)*k*step(.58,h)*min(1.6,.0000105/(R*R)+.10)*(.4+.6*fract(h*31.));}return c;}
void main(){vec2 p=(uv*2.-1.)*uVw;vec2 d=p-uC;float l=length(d),a=atan(d.y,d.x);float w=(N(vec3(cos(a)*2.2,sin(a)*2.2,uT*.9)).x-.5)*.34*min(1.,uR*1.4)*uSf;w*=1.-.6*uMd.w;float r=uR+w*uR;float m=smoothstep(r,r-.03-.10*min(uR,.6)*uSf,l);float ed=exp(-pow((l-r)/(.03+.05*min(uR,.5)),2.))*min(1.,2.2/(1.+uR))*step(.002,uR);
  vec2 u=uv-d/max(l,1e-3)/uVw*ed*.05;vec2 sm=(p-uMe.xy)/uVw.y;float sl=length(sm);{float wv=exp(-pow((sl-uMd.z*1.7)/.10,2.))*uMd.x*exp(-uMd.z*.9);u-=sm/max(sl,1e-3)*vec2(uVw.y/uVw.x,1.)*wv*.05;}vec2 e=.75/vec2(textureSize(uS,0));vec3 W3=vec3(.3,.5,.2);
#define TM(X) (X/(1.+dot(X,W3)))
#define SP(a,b) TM(texture(uS,u+vec2(a,b)*e).rgb)
  vec3 c0=SP(0.,0.),n1=SP(-1.,-1.),n2=SP(1.,-1.),n3=SP(-1.,1.),n4=SP(1.,1.);float a1=dot(n1,W3),a2=dot(n2,W3),a3=dot(n3,W3),a4=dot(n4,W3),a0=dot(c0,W3);vec2 g=vec2(-(a1+a2)+(a3+a4),(a1+a3)-(a2+a4));float mn=min(a0,min(min(a1,a2),min(a3,a4))),mxx=max(a0,max(max(a1,a2),max(a3,a4)));vec3 c=c0;if(mxx-mn>.04){g=clamp(g/(min(abs(g.x),abs(g.y))+.02),-5.,5.)*1.;vec3 A=.5*(SP(g.x*.166,g.y*.166)+SP(-g.x*.166,-g.y*.166)),B=.5*A+.25*(SP(g.x*.5,g.y*.5)+SP(-g.x*.5,-g.y*.5));float b_=dot(B,W3);c=b_<mn||b_>mxx?A:B;}c=c/max(.03,1.-dot(c,W3));c=max(c,0.);
  float fb=uMd.y*smoothstep(.14,.85,sl);if(fb>.01){vec3 b=vec3(0.);float ws=0.,j0=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)*TAU;for(int i=0;i<16;i++){float r_=sqrt((float(i)+.5)/16.),a_=float(i)*2.39996+j0;vec3 k=texture(uS,u+vec2(cos(a_)*uVw.y/uVw.x,sin(a_))*r_*.036*fb).rgb;float w_=.25+dot(k,W3)*1.6;b+=k*w_;ws+=w_;}c=mix(c,b/ws,min(1.,fb*3.))*(1.-.25*fb);}
  if(uMd.x>.01){float g_=dot(c,vec3(.36,.46,.18));c=mix(c,vec3(g_),.20*uMd.x);c+=motes(sm)*uMd.x;c+=uLC*exp(-pow((sl-uMd.z*1.7)/.05,2.))*uMd.x*exp(-uMd.z*1.6)*.35;}
  if(uR2>.001){vec2 d2=p-uC2;float l3=length(d2),a2=atan(d2.y,d2.x);float r2=uR2*(1.+(N(vec3(cos(a2)*2.2,sin(a2)*2.2,uT*.9+5.)).x-.5)*.34);float k=smoothstep(r2-.02,r2+.03+.10*uR2,l3);m*=k;c*=1.;float e2=exp(-pow((l3-r2)/(.03+.05*min(uR2,.5)),2.))*min(1.,2.2/(1.+uR2));O=vec4((c*m+uLC*(ed*.55*k+e2*.55))*uG,m*uG);return;}O=vec4((c*m+mix(uLC*.55,(.5+.5*cos(TAU*((l-r)*7.+sin(a)*.5+vec3(.02,.36,.66))))*1.25,uMd.w)*ed)*uG,m*uG);}`;
  let TG = 1;
  const IQ = { k: PHONE ? 0.78 : 1, a: 16, n: 0 };
  const ipace = (ms) => {
    if (Q.lock || document.hidden) return;
    IQ.a = mix(IQ.a, Math.min(ms, 90), 0.1);
    if (++IQ.n < 18) return;
    if (IQ.a > 26 * TG && IQ.k <= 0.42 && coarser()) {
      IQ.n = 0;
      IQ.a = 17;
    } else if (IQ.a > 22 * TG && IQ.k > 0.42) {
      IQ.k = Math.max(0.42, IQ.k * (IQ.a > 34 ? 0.72 : 0.85));
      IQ.n = 0;
      IQ.a = 17;
    } else if (IQ.a < 11 && IQ.k < 1.15 && IQ.n > 120) {
      IQ.k = Math.min(1.15, IQ.k * 1.1);
      IQ.n = 0;
    }
  };
  const WARM = [5, 6, 7, 8, 9, 11, 13, 4, 2, 0, 3, 18, 14, 16];
  let wi = 0,
    wt = 0,
    wh = 0;
  function warm() {
    if (!wh) {
      wh = 1;
      return false;
    }
    if (SOFT) return true;
    if (wi >= WARM.length) return true;
    const id = WARM[wi],
      P = inP(INS[id]);
    if (wt < WARM.length && PAR) while (wt < WARM.length) inP(INS[WARM[wt++]]);
    if (!P.u && PAR && !gl.getProgramParameter(P.p, PAR.COMPLETION_STATUS_KHR)) return wi >= 8;
    if (OP.m !== 1 && !(S.F > 0)) {
      gl.bindVertexArray(ev);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, 4, 4);
      inside(id, { z: 20, x: 0, y: 0, yaw: 0, pit: 0, t: 0, cut: 1 });
      gl.disable(gl.SCISSOR_TEST);
      wi++;
    }
    return wi >= 8;
  }
  const PJ = prog(FSV, JOIN);
  let RIN,
    RIP,
    rid = -1;
  function inside(id, v) {
    const k = INS[id];
    if (!k) return 0;
    const P = inP(k);
    if (!P.u && PAR && !CAP && !gl.getProgramParameter(P.p, PAR.COMPLETION_STATUS_KHR)) return 0;
    const hq = IQ.k * (k[0] === "city" ? (IQ.k > 0.7 ? 1.45 : 1.15) : k[1] === 14 && IQ.k > 0.9 ? 1.3 : 1),
      w = Math.max(8, (RBG.w * hq) | 0),
      h = Math.max(8, (RBG.h * hq) | 0);
    if (!RIN || RIN.w !== w || RIN.h !== h) {
      kill(RIN);
      kill(RIP);
      RIN = target(w, h);
      RIP = target(w, h);
      rid = -1;
    }
    [RIN, RIP] = [RIP, RIN];
    const mb = rid === id && !v.cut ? Math.min(0.86, (v.v || 0) * 0.045) : 0;
    rid = id;
    gl.disable(gl.BLEND);
    into(RIN);
    use(P);
    tex("uN", base.NT, 7, gl.TEXTURE_3D);
    f1("uT", v.t);
    f2("uVw", [VW, VH]);
    {
      const el = v.el || [0, 0, 0],
        q = ELS[id];
      f3("uLC", v3.mix(WD[id].rgb, v3.mul(hx(q[1][1]), 1.5), el[1] * 0.85));
    }
    tex("uPv", RIP.t, 0);
    f1("uMb", mb);
    f1("uK", k[1]);
    f1("uZ", v.z);
    f2("uOf", [v.x, v.y]);
    f1("uBt", v.bt || 0);
    f1("uFov", (VH > 1.6 ? 1.05 : 0.78) * (v.lens || 1));
    const cy = Math.cos(v.yaw),
      sy = Math.sin(v.yaw),
      cp = Math.cos(v.pit),
      sp = Math.sin(v.pit),
      cr = Math.cos(v.roll || 0),
      sr = Math.sin(v.roll || 0);
    const X = [cy, 0, sy],
      Y = [sp * sy, cp, -sp * cy],
      Z = [-cp * sy, sp, cp * cy];
    const c0 = [0, 1, 2].map((i) => X[i] * cr + Y[i] * sr),
      c1 = [0, 1, 2].map((i) => -X[i] * sr + Y[i] * cr);
    m3("uCam", [...c0, ...c1, ...Z]);
    const hx_ = v.hx ?? 0,
      hy = v.hy ?? 0.3;
    f3("uHl", [hx_ * 1.5, hy * 1.2, 1.6]);
    f2("uPt", v.pt || [0, 0]);
    if (k[0] === "hy") {
      hyU({
        uZ: v.z,
        uC: [v.x * 0.6, v.y * 0.6],
        uRo: v.roll || 0,
        uSp: Math.max(v.bt || 0, Math.min(0.35, (v.v || 0) * 0.04)),
        uBr: 1,
        uMb: Math.min(0.72, mb),
        uFo: (VH > 1.6 ? 1.15 : 0.95) * (v.lens || 1),
        uLk: look(v.oy || 0, v.op || 0),
        uTk: 0.5 + 0.5 * (v.bt || 0),
        uTi: k[5] ? hx(k[5]) : WD[id].rgb,
        uBt: v.bt || 0,
        uT: v.t,
      });
      const el = v.el || [0, 0, 0, 0, 0],
        q = ELS[id];
      f3("uEl", el);
      f3("uEt", hx(q[1][1]));
      f3("uEc", hx(q[2][2]));
      f2("uPm", [el[3] || 0, q[3][1]]);
    }
    if (k[0] === "city") {
      cityDraw(v, w, h);
      return k[2];
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return k[2];
  }
  const joinIn = (id, c, r, g, sf = 1, r2 = 0, c2 = [0, 0]) => {
    into(RS);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    use(PJ);
    tex("uN", base.NT, 7, gl.TEXTURE_3D);
    f1("uT", S.t);
    tex("uS", RIN.t, 0);
    f2("uVw", [VW, VH]);
    f2("uC", c);
    f1("uR", r);
    f1("uR2", r2);
    f2("uC2", c2);
    f1("uG", g);
    f1("uSf", sf);
    f3("uLC", WD[id].rgb);
    f4("uMd", [S.st || 0, S.fcs || 0, S.stt || 0, id === 8 ? 1 : 0]);
    f4("uMe", [S.ptx, S.pty, S.oy || 0, S.lens || 1]);
    f2("uMo", [S.CX + S.ox_, S.CY + S.oy_]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendFunc(gl.ONE, gl.ONE);
  };
  const pathAt = (z) => [
    Math.sin(z * 0.11) * 1.3 + Math.sin(z * 0.047 + 1) * 1.1,
    Math.cos(z * 0.083) + Math.sin(z * 0.137) * 0.5,
  ];
  const lean = (z) => {
    const a = pathAt(z),
      b = pathAt(z + 2.2);
    return [Math.atan2(b[0] - a[0], 2.2), Math.atan2(b[1] - a[1], 2.2)];
  };
  const DUST = `#version 300 es
precision highp float;precision highp int;
uniform vec4 uMs[10];uniform vec3 uMc[10];uniform vec4 uWv[4];uniform vec4 uHo;uniform vec4 uPl;uniform vec2 uVw;uniform vec4 uTm;uniform vec4 uAm;uniform int uKd;uniform float uPz,uTz;uniform vec4 uMl[8],uTr[14];uniform vec4 uTc,uNv;
out vec3 vC;out float vB;
#define ss smoothstep
float h(float n){uint x=floatBitsToUint(n+1.5);x=(x^(x>>16))*0x7feb352du;x=(x^(x>>15))*0x846ca68bu;x^=x>>16;return float(x>>8)/16777216.;}
const vec3 HOT=vec3(1.,.74,.42),EMB=vec3(1.,.30,.075);
float well(vec2 p,out vec3 tc,out float tk,out float lit){float d=0.;tc=vec3(0.);tk=0.;lit=1.;float R=length(p);
  for(int i=0;i<9;i++){vec2 a=p-uMs[i].xy;float q=dot(a,a);d+=uMs[i].z/(q+(i==8?.32:.75));float g=exp(-q*(i==8?3.2:1.9))*uMs[i].w;tc+=uMc[i]*g;tk+=g;
    if(i<8&&uMs[i].w>.01){float D=length(uMs[i].xy);vec2 u=uMs[i].xy/max(D,.01);float al=dot(p,u)-D,ac=abs(p.x*u.y-p.y*u.x),wd=.36+.10*max(al,0.);lit*=1.-.97*uMs[i].w*ss(0.,.35,al)*ss(wd,wd*.6,ac)*exp(-max(al,0.)*.16);}}
  d+=1.5/(R*R+.32);return min(1.5,d*.42)+.42;}
uniform vec4 uBk[3],uBs,uBd;uniform vec3 uBc[3],uBw;uniform mat3 uBm;
vec3 dirn(float i){float z=h(i*3.+uBs.x)*2.-1.,a=h(i*3.+1.+uBs.x)*6.2832;return vec3(vec2(cos(a),sin(a))*sqrt(1.-z*z),z).xzy;}
void burst(float n,out vec2 p,out float up,out float sz,out float br,out vec3 col){
  float a=h(n+uBs.x),b=h(n+uBs.x+.37),c=h(n+uBs.x+.71),e=h(n+uBs.x+.13),g=h(n+uBs.x+.93);int L=int(mod(n,6.));L=L<3?0:L<5?1:2;vec4 K=uBk[L];float T=uBs.y-uBw[L];
  p=vec2(0.);up=0.;sz=1.;br=0.;col=vec3(1.);if(T<=0.)return;int kd=int(K.x+.5);float m=K.y,E=1.-exp(-T*K.z),tw=K.w,k=a,f=1.;vec3 v;
  if(kd==0){float s=e<.5+.5*uBd.w?1.:-1.,w=k*tw*9.-T*3.2+floor(c*m)/m*6.2832+(g-.5)*.5,r=(.03+.42*k*abs(tw)*.5)*(1.+.3*(b-.5));v=vec3(sin(w)*r,s*(.2+6.4*k)*E,cos(w)*r);f=2.1*pow(1.-k,.7);}
  else if(kd==1){float q=floor(a*m),A=c*6.2832,R=E*6.2*(1.-.15*q)*(1.+.09*sin(A*floor(2.+tw*2.)+q*2.+T));v=vec3(sin(A)*R,(b-.5)*.08*R+.13*R*sin(A*floor(1.+m)+T*1.4+q)*tw,cos(A)*R);f=1.2/(1.+q*.5);}
  else if(kd==2){float z=b*2.-1.,A=c*6.2832,q=sqrt(1.-z*z),o=pow(abs(cos(A*m*.5+z*tw*1.6)),.7)*q+.35*abs(z);float R=E*5.*(.22+.78*o)*mix(.55,1.,pow(a,.22));A+=R*tw*.16;v=vec3(sin(A)*q*R,z*R*.8,cos(A)*q*R);f=.9+.5*o;}
  else if(kd==3){float A=floor(c*m)/m*6.2832+k*tw*3.4+T*.35+(b-.5)*(b-.5)*sign(b-.5)*1.6,R=E*6.6*(.06+.94*k);v=vec3(sin(A)*R,(e-.5)*.12*R,cos(A)*R);f=1.4*(1.-.6*k);}
  else if(kd==4){float i=floor(c*m*5.);vec3 d=dirn(i),u=normalize(cross(d,vec3(.3,.8,.5))),w=cross(d,u);float R=E*5.6*k*(.35+.8*h(i+uBs.x*2.)),y=ss(.45,1.,k)*(step(.5,e)*2.-1.)*.5;v=d*(R+.35*E)+(u*(sin(k*9.+i)*.16+sin(k*23.+i*2.)*.05+y)+w*(cos(k*7.+i*1.7)*.16+y*.4*tw))*R*.42;f=2.4*pow(1.-k,.6)*(.5+1.4*step(.5,fract(k*3.-T*1.3+h(i))));}
  else if(kd==5){float t0=a*.7,t=max(0.,T-t0),A=floor(c*m*2.)/m*3.1416+(b-.5)*.35,V=2.6+3.2*e;float y=(V*t-2.1*t*t)*(g<.5?1.:-1.),R=t*(.55+.75*h(floor(c*m*2.)+uBs.x))*(1.+abs(tw)*.4);v=vec3(sin(A)*R,y,cos(A)*R);f=T<t0?0.:1.3*ss(V/2.1+.15,V/2.1-.35,t);}
  else if(kd==6){float i=floor(c*m*3.);vec3 d=dirn(i);float r=(.10+.34*h(i+uBs.x*3.))*ss(0.,1.2,T)*(1.+.10*sin(T*4.+i)),z=a*2.-1.,A=b*6.2832;v=d*E*(1.6+3.6*h(i+uBs.x*4.))+vec3(vec2(cos(A),sin(A))*sqrt(1.-z*z),z)*r*(1.+.12*sin(A*3.+T*3.));f=1.1;}
  else{float z=b*2.-1.,A=c*6.2832,q=sqrt(1.-z*z),x=ss(0.,1.,T*.95-.25*a);if(T<1.3){float R=mix(5.6,.1,x*x);A+=x*x*3.*tw;v=vec3(sin(A)*q,z,cos(A)*q)*R;f=.55*ss(0.,.3,x)*(1.+2.*x)*(1.-step(.999,x));}else{float U=1.-exp(-(T-1.3)*1.5),R=U*7.6*pow(a,.28);v=vec3(sin(A)*R,(e-.5)*.03*R,cos(A)*R);f=1.8;}}
  v=uBm*v;float R=length(v);v.xz+=uBd.xy*uBd.z*R*(.4+.6*b);p=v.xz;up=v.y;
  float lf=ss(0.,.10,T)*(1.-ss(uBs.w*(.35+.45*g),uBs.w,T));sz=.7+1.6*b*b;br=uBs.z*lf*f*(.25+1.5*g*g);vec3 ca=uBc[L],cb=uBc[(L+1)%3];col=mix(vec3(1.,.94,.86),mix(ca,cb,step(.80,h(n+.77))),ss(0.,.8,R+.5*T));}
void main(){float n=float(gl_VertexID),a=h(n),b=h(n+.37),c=h(n+.71),e=h(n+.13);vec3 tc;float tk,lit;vec2 p;float up=0.,sz=1.,br=1.;vec3 col;float t=uTm.x;gl_Position=vec4(9.);vC=vec3(0.);vB=0.;
  if(uKd==0){
    float fa=fract(a-t*(.006+.010*b)),R=mix(.80,6.9,pow(fa,.72)),life=ss(0.,.05,fa)*ss(1.,.90,fa);float arm=floor(c*3.)*2.0944,sc=(e-.5)*(e-.5)*sign(e-.5)*7.5*(.55+.45*b);
    float A=arm+sc-log(R)*2.15+t*(.045+.16*pow(R,-1.5))+uTm.y;float th=step(e,.74),j=floor(c*18.);if(th>.5){float L=log(R);sc=(b-.5)*.05;A=j*.34907-L*4.6+t*.075+.17*sin(j*2.4+L*3.-t*.2)+.10*sin(j*1.3+L*7.+t*.16)+sc+uTm.y;}p=vec2(sin(A),cos(A))*R;up=(h(n+.91)-.5)*(.10+.22*b*b)*ss(.8,3.,R)*(1.-.75*th);
    sz=(.50+1.4*pow(h(n+.55),9.))*(1.+.35*ss(2.5,5.,R));br=life*(.42+1.0*pow(b,3.))*(.45+.55*exp(-abs(sc)*1.3));}
  else if(uKd==1){
    float fa=fract(a-t*(.05+.05*b)),R=mix(.50,2.5,pow(fa,1.25)),A=c*6.2832+t*(1.15*pow(R,-1.5))+uTm.y;p=vec2(sin(A),cos(A))*R;up=(e-.5)*.05*R;sz=.6+.8*b*b;br=(.5+1.3*b*b)*ss(0.,.08,fa)*ss(1.,.5,fa);}
  else if(uKd==2){
    int i=int(mod(n,${NA - 1}.));float fa=fract(a+t*(.030+.012*c)),k=pow(fa,1.35);vec2 m=uMs[i].xy;float D=length(m),A0=atan(m.x,m.y),R=mix(D,.62,k),A=A0+k*k*3.1+.25*k;float j=(b-.5)*(.05+.30*k*(1.-k));A+=j;R+=(e-.5)*(.04+.34*k*(1.-k));p=vec2(sin(A),cos(A))*R;
    up=mix(uMl[i].w,0.,ss(0.,.55,k))+(c-.5)*.06;sz=.55+.6*b;br=uMs[i].w*2.3*ss(0.,.05,fa)*ss(1.,.93,fa)*(.35+1.1*pow(h(n+.5),4.))*(.55+.8*exp(-pow((fract(fa*3.-t*.11+h(float(i)))-.5)*5.,2.)));col=mix(uMc[i],HOT,ss(.25,.95,k));}
  else if(uKd==3){
    vec3 q=vec3(a*15.-7.5,b*9.-4.5,c*15.-11.5)+vec3(sin(t*.09+n),cos(t*.07+n*1.3),sin(t*.05+n*.7))*.35;q.x=mod(q.x+uTm.y*2.+7.5,15.)-7.5;float zz=q.z;if(zz>3.7||(uAm.w>.5)!=(zz>.6))return;float K=4.2/(4.2-zz);gl_Position=vec4(q.xy*K/uVw,0.,1.);float bl=ss(.8,3.2,zz);gl_PointSize=uPz*(.7+.8*e)*K*(1.+2.6*bl);vec2 hh=q.xy*K-uHo.xy;float hd=length(hh)/uHo.z;vC=mix(vec3(.62,.70,1.),HOT,exp(-hd*.35))*uAm.x*(.10+.5*pow(e,5.))/(1.+7.*bl)*(zz<uHo.w&&hd<1.?0.:1.);vB=bl;return;}
  else{
    if(uKd==4){float k=a*a*12.99;int j=int(k);vec4 T=mix(uTr[j],uTr[j+1],fract(k));k/=13.;p=T.xy+(vec2(b,c)-.5)*(.34+.5*k);up=T.z+(e-.5)*(.34+.4*k)+.02;sz=.6+1.3*b*b*(1.-k);br=uTc.w*pow(1.-k,1.6)*(.3+1.6*c*c);col=mix(vec3(1.,.95,.88),uTc.rgb,ss(0.,.25,k));}
    else{burst(n,p,up,sz,br,col);if(br<=0.)return;}}
  float nk=0.;if(uNv.x>0.&&uKd<3){float f=h(n+.29)*.5;nk=ss(f,f+.5,uNv.x);float r0=length(p),A=atan(p.x,p.y)-nk*nk*(3.+5./(.5+r0*.5));p=vec2(sin(A),cos(A))*r0*(1.-pow(nk,2.2)*.985);up*=1.-nk;br*=(1.+1.2*nk)*(1.-.95*ss(.72,1.,nk));}
  float dep=well(p,tc,tk,lit);float R=length(p);
  if(uKd<2){for(int i=0;i<9;i++){vec2 q=p-uMs[i].xy;float l=dot(q,q),g=uMs[i].w*exp(-l*2.2);if(g<.01)continue;float A=g*(i==8?1.5*uAm.z:uKd==0&&e<.74?.55:1.1);p=uMs[i].xy+mat2(cos(A),-sin(A),sin(A),cos(A))*q*(1.-(i==8?.38:.10)*g);}}
  float cr=0.;for(int i=0;i<4;i++){float w=uTm.z-uWv[i].z;if(uWv[i].w<=0.||w<0.||w>4.)continue;vec2 q=p-uWv[i].xy;float l=length(q)+.001,x=l-w*2.6,f=uWv[i].w*exp(-x*x*7.-w*.75);dep-=.34*f*cos(x*5.);p+=q/l*f*.16;cr+=f;}
  dep=uKd==0?dep*ss(.75,2.9,R)-up:-up;
  float st=uPl.x,ct=uPl.y;vec3 q=vec3(p.x,p.y*st+uPl.z-dep*ct,uPl.w-p.y*ct-dep*st);
  float nv=0.;if(uNv.z>0.&&uKd<3){float f=h(n+.61)*.5;nv=ss(f,f+.5,uNv.z);float cz=h(n+.17)*2.-1.,aa=h(n+.47)*6.2832,rr=pow(h(n+.83),.45)*9.*(1.-exp(-uNv.y*(.5+1.5*h(n+.05))));vec3 dv=vec3(vec2(cos(aa),sin(aa))*sqrt(1.-cz*cz),cz)*rr+vec3(sin(t*.10+n),cos(t*.08+n*1.7),sin(t*.06+n*.6))*.18;q=mix(q,vec3(0.,uPl.z,uPl.w)+dv,nv);br*=mix(1.,.45+2.6*pow(h(n+.33),12.),nv);}
  float ro=-.20*exp(-R*R*.16)*uTm.w;q.xy=vec2(0.,uPl.z)+mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*(q.xy-vec2(0.,uPl.z));
  if(q.z>3.3)return;float K=4.2/(4.2-q.z);vec2 s=q.xy*K;
  vec2 hh=s-uHo.xy;float hd=length(hh)/uHo.z,bh=ss(uHo.w-.05,uHo.w-.9,q.z);if(bh>0.){float nd=(hd+sqrt(hd*hd+5.2))*.5;s=uHo.xy+hh*mix(1.,nd/max(hd,.02),bh);br*=mix(1.,ss(0.,.7,hd)*1.0+.25,bh);}
  gl_Position=vec4(s/uVw,0.,1.);float nr=ss(1.2,3.2,q.z);
  float I=2.4*exp(-R*.62)+1.45*ss(7.,4.4,R);float side=1.+.55*dot(normalize(vec2(-1.,.15)),p/max(R,.1))*exp(-R*.35);
  if(uKd==0){vec3 base=mix(vec3(.50,.60,1.),mix(EMB,HOT,exp(-R*.55)),ss(5.6,1.2,R));if(e<.74&&c<1.){float cj=mod(floor(c*18.),6.);vec3 wc=cj<1.?vec3(1.,.62,.34):cj<2.?vec3(.50,.86,.62):cj<3.?vec3(1.,.50,.28):cj<4.?vec3(.40,.70,1.):cj<5.?vec3(1.,.62,.48):vec3(.66,.52,1.);base=mix(base,wc,.55*ss(1.6,3.4,R))*1.12;}col=base*I*lit*side;col=mix(col,tc/max(tk,.001)*1.35,min(.88,tk*1.15));}
  else if(uKd==1)col=mix(EMB,vec3(1.,.86,.62),ss(1.7,.6,R+.35*b))*2.1*side*side;
  float far=clamp((1./(1./K+uTz/4.2)-.26)/.6,0.,1.);
  if(nv>0.)col=mix(col,mix(vec3(.55,.68,1.),mix(HOT,uMc[int(mod(n,6.))],.6),step(.55,h(n+.39)))*.9,nv);
  vC=col*(1.+cr*4.)*br*uAm.x*(uKd==1?uAm.y:1.)*mix(.30,1.,far)/(1.+5.*nr);vB=nr;gl_PointSize=uPz*sz*K*(1.+2.2*nr)*(1.+.5*cr);}`;
  const DUSTF = `#version 300 es
precision highp float;in vec3 vC;in float vB;out vec4 O;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;O=vec4(vC*mix(exp(-r*2.6)*1.25,1.-r*.5,vB),0.);}`;
  const DU = {
    p: prog(DUST, DUSTF),
    tr: Array.from({ length: 14 }, () => [0, 0, 0]),
    tk: 0,
    ti: 0,
    ta: 0,
    j: 0,
    bu: [],
    t: 0,
    w: [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    i: 0,
    nx: 3,
    fl: 0,
    n: PHONE ? [36000, 10000, 7000, 500, 15000] : [135000, 28000, 20000, 1100, 42000],
  };
  function wave(x, v, a) {
    S.wv = DU.w[(DU.i = (DU.i + 1) % 4)] = [x, v, S.t, a];
    for (let i = 1; i < NA; i++) {
      const m = DM[i];
      if (!m.w) m.w = [];
      m.w.push([x, v, S.t, a]);
    }
  }
  function onSheet() {
    const st = Math.sin(S.tl),
      ct = Math.cos(S.tl),
      lift = lift3() * S.me,
      z0 = mid3(),
      X = (S.sx * VW) / S.vz + S.vx,
      Y = (S.sy * VH) / S.vz + S.vy,
      o = [0, lift - 0.42 * ct, z0 - 0.42 * st],
      k = (ct * o[1] + st * (o[2] - 4.2)) / (ct * Y - st * 4.2);
    if (!(k > 0.15 && k < 3.4)) return null;
    const y = Y * k,
      z = 4.2 - 4.2 * k;
    return [X * k, (y - o[1]) * st - (z - o[2]) * ct];
  }
  function over(i) {
    const q = world3(i),
      st = Math.sin(S.tl),
      ct = Math.cos(S.tl),
      y = q[1] - lift3() * S.me,
      z = q[2] - mid3();
    return [q[0], y * st - z * ct, y * ct + z * st];
  }
  const HEFT = [0, 0.3, 0.0, 0.6, 0.18, 0.45, 1],
    OUTW = [0, 2, 0, 6, 4, 1, 7];
  function feed(i = 6, dx = 0, dy = 1) {
    const M = HEFT[i],
      R = Math.random,
      rnd = (a, b) => a + (b - a) * R(),
      pick = () => {
        let k;
        do k = (R() * 7) | 0;
        while (k === OUTW[i]);
        return k;
      },
      k1 = pick();
    let k2 = pick();
    if (k2 === k1) k2 = (k1 + 3) % 7;
    const oth = AGES[1 + ((R() * (NA - 1)) | 0)].rgb,
      own = AGES[i].rgb,
      hue = (c) => {
        const s = rnd(-0.35, 0.35),
          r = [0, 1, 2].map((q) => mix(c[q], c[(q + 1) % 3], Math.abs(s)));
        return r;
      },
      ax = rnd(-1, 1) * (R() < 0.3 ? 1.3 : 0.5),
      ay = rnd(0, TAU),
      az = rnd(-1, 1) * 0.5,
      X = rot3([1, 0, 0], [0, 1, 0], ay),
      q = (v) => rot3(rot3(rot3(v, [0, 1, 0], ay), [1, 0, 0], ax), [0, 0, 1], az),
      l = Math.hypot(dx, dy) || 1,
      one = (k, main) => [
        k,
        k === 0 ? 1 + ((R() * 3) | 0) : 2 + ((R() * (k === 2 ? 7 : 6)) | 0),
        rnd(0.55, 1.35) * (main ? 1.05 : 0.9),
        rnd(0.35, 1.5) * (R() < 0.5 ? -1 : 1),
      ];
    const now = DU.bu.some((b) => b.t < 0.9);
    DU.bu.push({
      t: 0,
      s: R() * 97,
      d: mix(3.2, 5.4, M) * rnd(0.85, 1.2),
      p: mix(2.6, 4.0, M) * rnd(0.85, 1.15),
      k: [...one(OUTW[i], 1), ...one(k1), ...one(k2)],
      w: [0, rnd(0.05, 0.8), rnd(0.2, 1.5)],
      m: [...q([1, 0, 0]), ...q([0, 1, 0]), ...q([0, 0, 1])],
      a: [dx / l, dy / l, rnd(0.0, 0.45), R() < 0.22 ? 1 : 0],
      c: [...own, ...hue(own), ...(R() < 0.6 ? hue(oth) : [0.55, 0.7, 1.2])].map((x) => Math.pow(x, 1.7) * 1.5),
    });
    if (DU.bu.length > 2) DU.bu.shift();
    DU.fl = Math.max(DU.fl, now ? 0.6 : mix(1.1, 2.3, M));
    wave(0, 0, mix(0.8, 2.1, M));
    if (M > 0.5) setTimeout(() => S.map > 0.5 && wave(0, 0, 0.7 * M), 520);
    Snd.thud(mix(0.45, 1.1, M));
    Snd.air(mix(240, 60, M) * rnd(0.8, 1.3), mix(2400, 900, M) * rnd(0.7, 1.3), mix(1.4, 3, M), 0);
    const n = Snd.SC[(i * 2 + ((R() * 3) | 0)) % 10];
    Snd.pluck(n - 24, 0.2, 0, 0.6);
    setTimeout(() => Snd.bell(n + (R() < 0.5 ? 0 : -5), 0.08, rnd(-0.5, 0.5), 0), 140 + R() * 260);
  }
  function goDown(i, m, dt, c3) {
    const M = HEFT[i],
      q = at3(ANG(i), GROW[i]),
      b = m.b;
    if (!m.fd) {
      const l = (b[0] - c3[0]) * (m.vz || 0) - (b[2] - c3[2]) * (m.vx || 0);
      m.fd = {
        T: mix(2.9, 0.8, Math.pow(M, 0.7)) * (0.88 + 0.26 * Math.random()),
        A:
          mix(11, 1.0, Math.pow(M, 0.55)) *
          (0.85 + 0.3 * Math.random()) *
          (l > 0.02 ? -1 : l < -0.02 ? 1 : Math.random() < 0.5 ? -1 : 1),
        h: 0.5 + Math.random() * 0.5,
      };
      if (M > 0.5) wave(0, 0, 0.5 * M);
    }
    const F = m.fd;
    m.fa += dt / F.T;
    const k = Math.min(1, m.fa),
      s = Math.pow(k, mix(1.7, 3.2, M)),
      A = F.A * Math.pow(k, mix(1.25, 2, M)),
      st = Math.sin(S.tl),
      ct = Math.cos(S.tl);
    const d = [b[0] - c3[0], b[1] - c3[1], b[2] - c3[2]],
      px = d[0],
      py = d[1] * st - d[2] * ct,
      pn = d[1] * ct + d[2] * st,
      ca = Math.cos(A),
      sa = Math.sin(A),
      R = (1 - s) * (1 + (1 - M) * 0.22 * Math.sin(k * Math.PI) * F.h),
      x = (px * ca - py * sa) * R,
      y = (px * sa + py * ca) * R,
      n = pn * (1 - s);
    const ox = q[0] + m.x,
      oy = q[1] + m.y,
      oz = q[2] + m.z;
    m.x = c3[0] + x - q[0];
    m.y = c3[1] + y * st + n * ct - q[1];
    m.z = c3[2] - y * ct + n * st - q[2];
    const D = Math.max(dt, 0.001);
    m.vx = (q[0] + m.x - ox) / D;
    m.vy = (q[1] + m.y - oy) / D;
    m.vz = (q[2] + m.z - oz) / D;
    m.gr = Math.max(0.001, M > 0.5 ? 1 - Math.pow(k, mix(3, 6, M)) : 1 - ss(0.3, 0.96, k));
    const hx = c3[0] - q[0] - m.x,
      hy = c3[1] - q[1] - m.y,
      tx = mix(m.vx, hx, 0.35 + 0.65 * M),
      ty = mix(m.vy, hy, 0.35 + 0.65 * M),
      l = Math.hypot(tx, ty) || 1;
    m.sx = tx / l;
    m.sy = ty / l;
    m.sm = ez(m.sm, mix(1.25, 0.5, M) * ss(0.05, 0.8, k), 8, dt);
    if (m.fa >= 1) {
      const vx = m.vx,
        vy = m.vy * st - m.vz * ct;
      m.fa = 0;
      m.fd = null;
      m.gr = 0.001;
      m.x = m.y = m.z = m.vx = m.vy = m.vz = 0;
      m.L = null;
      m.wt = 0.7 + M * 0.5;
      if (DU.ti === i) {
        DU.ti = 0;
        DU.ta = 0;
      }
      feed(i, vx, vy);
    }
  }
  function flyOn(i, m, dt, c) {
    const q = world3(i),
      d = [c[0] - q[0], c[1] - q[1], c[2] - q[2]],
      r = Math.hypot(...d),
      g = Math.min(16, 6.5 / (r * r + 0.25)) / r,
      out = r > 5.2 ? ((r - 5.2) * 5) / r : 0;
    m.vx += d[0] * (g + out) * dt;
    m.vy += d[1] * (g + out) * dt;
    m.vz += d[2] * (g + out) * dt;
    {
      const X = (q[0] * 4.2) / (4.2 - Math.min(3, q[2])) / VW,
        x = Math.abs(X) - 0.84;
      if (x > 0) m.vx -= Math.sign(X) * Math.min(1, x) * 60 * dt;
    }
    const o = over(i),
      n = [0, Math.cos(S.tl), Math.sin(S.tl)],
      vn = m.vy * n[1] + m.vz * n[2],
      a = -o[2] * 9 - vn * 3;
    m.vy += n[1] * a * dt;
    m.vz += n[2] * a * dt;
    const f = Math.exp(-0.42 * dt);
    m.vx *= f;
    m.vy *= f;
    m.vz *= f;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.z += m.vz * dt;
    m.ft += dt;
    for (let j = 1; j < NA; j++) {
      const k = DM[j];
      if (j === i || k.fa > 0) continue;
      const p = world3(j),
        e = [p[0] - q[0], p[1] - q[1], p[2] - q[2]],
        l = Math.hypot(...e) || 0.01;
      if (l > 0.92) continue;
      const u = e.map((x) => x / l),
        v = (m.vx - k.vx) * u[0] + (m.vy - k.vy) * u[1] + (m.vz - k.vz) * u[2];
      if (v <= 0.05) continue;
      m.vx -= u[0] * v * 0.95;
      m.vy -= u[1] * v * 0.95;
      m.vz -= u[2] * v * 0.95;
      k.vx += u[0] * v * 0.95;
      k.vy += u[1] * v * 0.95;
      k.vz += u[2] * v * 0.95;
      m.fl = k.fl = 1;
      if (v > 1.4) {
        k.fly = 1;
        k.ft = 0;
        const w = over(j);
        wave((o[0] + w[0]) / 2, (o[1] + w[1]) / 2, Math.min(1.1, v * 0.22));
        Snd.thud(Math.min(0.7, v * 0.12));
        Snd.bell(Snd.SC[j % 10] - 12, 0.1, cl(q[0] / VW, -1, 1), 0);
      }
    }
    if (r < 0.98) {
      m.fly = 0;
      m.b = q;
      m.fa = 0.001;
      Snd.air(1800, 70, 1.4, 0);
      return;
    }
    if ((Math.hypot(m.vx, m.vy, m.vz) < 0.8 && r > 1.5) || m.ft > 7) {
      m.fly = 0;
      m.L = toRing(m);
    }
  }
  function rock(i, m, dt) {
    m.fl = ez(m.fl || 0, 0, 1.8, dt);
    if (!m.w || !m.w.length) return;
    const o = over(i);
    m.w = m.w.filter((w) => {
      const x = o[0] - w[0],
        v = o[1] - w[1],
        l = Math.hypot(x, v),
        t = S.t - w[2];
      if (t * 2.6 < l) return t < 4;
      if (l < 0.45 || m.fa > 0 || S.gr === i) return false;
      const a = w[3] * Math.exp(-t * 0.55),
        s = Math.sin(S.tl),
        c = Math.cos(S.tl),
        p = (2.3 * a) / l;
      m.vx += x * p;
      m.vy += v * p * s + c * 2.6 * a;
      m.vz += -v * p * c + s * 2.6 * a;
      m.fl = Math.min(1, a * 1.3);
      if (w[3] > 0.65) Snd.bell(Snd.SC[i % 10] - 24, 0.05 * Math.min(1.4, a), cl(o[0] / 3, -1, 1), 0);
      return false;
    });
  }
  function spaceStep(dt) {
    if (!(S.map > 0.02)) {
      S.wv = null;
      DU.bu.length = 0;
      return;
    }
    for (const b of DU.bu) b.t += dt * (CALM ? 0.6 : 1);
    while (DU.bu.length && DU.bu[0].t > DU.bu[0].d) DU.bu.shift();
    {
      let b = 0,
        bv = 1.3;
      if (!E3.on)
        for (let i = 1; i < NA; i++) {
          const m = DM[i],
            v = m.fa > 0 ? 2.2 + 2 * (1 - HEFT[i]) : Math.hypot(m.vx || 0, m.vy || 0, m.vz || 0);
          if ((S.gr === i || m.fly || m.fa > 0) && v > bv) {
            b = i;
            bv = v;
          }
        }
      if (b && b !== DU.ti && (DU.ta < 0.05 || !DU.ti)) {
        DU.ti = b;
        const o = over(b);
        DU.tr = DU.tr.map(() => o);
      }
      DU.ta = ez(DU.ta, b && b === DU.ti ? Math.min(1, (bv - 1) * 0.4) : 0, b ? 6 : 1.8, dt);
      if (DU.ti) {
        DU.tk += dt;
        const o = over(DU.ti);
        DU.tr[0] = o;
        if (DU.tk > 0.05) {
          DU.tk = 0;
          DU.tr.pop();
          DU.tr.unshift(o);
        }
      }
      if (DU.ta < 0.01) DU.ti = 0;
    }
    DU.t += dt * (NV.u && NV.rev ? -1 : 1) * (CALM ? 0.35 : 1) * (1 + S.spinV * 1.6);
    DU.fl = ez(DU.fl, 0, 1.1, dt);
    DU.sg = ez(DU.sg || 0, S.spinV > 0.1 ? 1 : 0, 2, dt);
    if (S.map > 0.98 && !E3.on && !NV.u) {
      DU.nx -= dt;
      if (DU.nx < 0) {
        DU.nx = 8.5;
        wave(0, 0, CALM ? 0.25 : 0.62);
        DU.fl = Math.max(DU.fl, 0.28);
        Snd.thud(0.12);
      }
    }
  }
  function spaceDraw(front) {
    const e = ss(0.35, 1, S.map) * (1 - S.ey);
    if (e < 0.01) return;
    use(DU.p);
    const c = cen3(),
      k = 4.2 / (4.2 - c[2]),
      st = Math.sin(S.tl),
      ct = Math.cos(S.tl),
      ms = [],
      mc = [],
      ml = [];
    for (let i = 1; i < NA; i++) {
      const o = over(i),
        m = DM[i],
        hi = 1 / (1 + o[2] * o[2] * 1.2);
      ms.push(o[0], o[1], BMASS[i] * (1 + 0.6 * m.h) * m.gr * hi, m.gr * hi * S.me);
      mc.push(...AGES[i].rgb);
      ml.push(0, 0, 0, o[2]);
    }
    for (let i = NA; i < 9; i++) {
      ms.push(99, 99, 0, 0);
      mc.push(0, 0, 0);
      ml.push(0, 0, 0, 0);
    }
    const hd = S.touch && !E3.on ? onSheet() : null;
    S.ho = ez(S.ho || 0, hd && S.gr < 0 ? 1 : 0, 5, 1 / 60);
    if (hd) S.hp = hd;
    ms.push(...(S.hp || [0, 0]), 0.42 * S.ho, 0.9 * S.ho, 0, 0, 0, 0);
    mc.push(1, 0.86, 0.66, 0, 0, 0);
    gl.uniform4fv(base.U["uMs[0]"], ms);
    gl.uniform3fv(base.U["uMc[0]"], mc);
    base.U["uMl[0]"] && gl.uniform4fv(base.U["uMl[0]"], ml);
    gl.uniform4fv(base.U["uWv[0]"], DU.w.flat());
    f4("uHo", [c[0] * k, c[1] * k, ((0.47 * k) / HSC) * Math.max(0.02, NV.hs), c[2]]);
    f4("uNv", nvDust());
    f4("uPl", [st, ct, lift3() * S.me, c[2]]);
    f2("uVw", [VW, VH]);
    f4("uTm", [DU.t, spin(S.me), S.t, 1 - top3()]);
    f1("uTz", S.tz);
    f1("uPz", H * (PHONE ? 0.003 : 0.00265) * (VH > 1.6 ? 1.1 : 1));
    const g = 0.62 * e;
    gl.blendFunc(gl.ONE, gl.ONE);
    for (const [kd, n, bu] of front
      ? [[3, DU.n[3]]]
      : [
          [3, DU.n[3]],
          [0, DU.n[0]],
          [2, DU.n[2]],
          [1, DU.n[1]],
          ...(DU.ta > 0.02 ? [[4, DU.n[2] >> 2]] : []),
          ...DU.bu.map((b) => [5, DU.n[4], b]),
        ]) {
      gl.uniform1i(base.U.uKd, kd);
      if (kd === 4) {
        gl.uniform4fv(
          base.U["uTr[0]"],
          DU.tr.flatMap((o) => [o[0], o[1], o[2], 0]),
        );
        f4("uTc", [...AGES[DU.ti].rgb, DU.ta * 2.6]);
      }
      if (kd === 5) {
        gl.uniform4fv(base.U["uBk[0]"], bu.k);
        f4("uBs", [bu.s, bu.t, bu.p, bu.d]);
        f4("uBd", bu.a);
        gl.uniform3fv(base.U["uBc[0]"], bu.c);
        gl.uniform3fv(base.U.uBw, bu.w);
        gl.uniformMatrix3fv(base.U.uBm, false, bu.m);
      }
      f4("uAm", [
        g * (PHONE ? 1.35 : 1) * (kd === 2 ? 1.25 : 1),
        1 + DU.fl * 1.6,
        1 + 1.5 * Math.min(1, S.fs || 0),
        front ? 1 : 0,
      ]);
      gl.drawArrays(gl.POINTS, 0, n);
    }
  }
  const HSC = 0.8;
  const STR = (() => {
    const NS = PHONE ? 28 : 36,
      NK = 44,
      LC = [
        [1, 0.74, 0.4],
        [1, 0.42, 0.24],
        [0.36, 1, 0.7],
        [0.4, 0.72, 1.35],
        [1, 0.52, 0.7],
        [0.72, 0.56, 1.4],
        [1, 0.9, 0.72],
      ];
    const u = new Float32Array(NS * NK),
      v = new Float32Array(NS * NK),
      px = new Float32Array(NS * NK * 2),
      nr = new Float32Array(NS * NK * 2),
      rn = new Float32Array(NS * NK),
      hot = new Float32Array(NS),
      cool = new Float32Array(NS),
      held = new Float32Array(NS),
      side = new Float32Array(NS),
      L = [];
    const MAXV = PHONE ? 14000 : 26000,
      buf = new Float32Array(MAXV * 7),
      gb = gl.createBuffer(),
      va = gl.createVertexArray();
    gl.bindVertexArray(va);
    gl.bindBuffer(gl.ARRAY_BUFFER, gb);
    gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    [
      [2, 0],
      [1, 8],
      [4, 12],
    ].forEach(([n, o], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o);
    });
    gl.bindVertexArray(null);
    const P = prog(
      `#version 300 es
layout(location=0)in vec2 p;layout(location=1)in float s;layout(location=2)in vec4 c;uniform vec2 uVw;out float vS;out vec4 vC;void main(){vS=s;vC=c;gl_Position=vec4(p/uVw,0.,1.);}`,
      `#version 300 es
precision highp float;in float vS;in vec4 vC;out vec4 O;uniform float uG;void main(){float d=abs(vS);float l=exp(-d*d*vC.a)*1.+exp(-d*4.2)*.16*smoothstep(1.,.6,d);O=vec4(vC.rgb*l*uG,0.);}`,
    );
    let n = 0,
      lx = 0,
      ly = 0,
      A = 0,
      mode = 0,
      o = null,
      plucked = 0,
      lastU = 0,
      at0 = [0, 0, 0],
      au = null,
      arr = 0,
      rest_ = 0,
      sung = 0;
    const vert = (x, y, s, c, e, a) => {
      const i = n * 7;
      buf[i] = x;
      buf[i + 1] = y;
      buf[i + 2] = s;
      buf[i + 3] = c[0] * e;
      buf[i + 4] = c[1] * e;
      buf[i + 5] = c[2] * e;
      buf[i + 6] = a;
      n++;
    };
    const rib = (k, get, c, w) => {
      if (n + k * 2 + 2 > MAXV) return;
      for (let i = 0; i < k; i++) {
        const q = get(i),
          W = w * (q[5] || 1),
          a = 30;
        if (i === 0) {
          vert(q[0] - q[2] * W, q[1] - q[3] * W, -1, c, 0, a);
        }
        vert(q[0] - q[2] * W, q[1] - q[3] * W, -1, q[6] || c, q[4], a);
        vert(q[0] + q[2] * W, q[1] + q[3] * W, 1, q[6] || c, q[4], a);
        if (i === k - 1) vert(q[0] + q[2] * W, q[1] + q[3] * W, 1, c, 0, a);
      }
    };
    const lay = () => {
      if (mode === 0) {
        const R0 = o.R,
          R1 = Math.hypot(VW, VH) * 1.25;
        for (let j = 0; j < NS; j++)
          for (let k = 0; k < NK; k++) {
            const i = j * NK + k,
              f = k / (NK - 1),
              r = R0 * Math.pow(R1 / R0, f),
              lr = Math.log(r / R0),
              a = (j / NS) * TAU + 0.07 * Math.sin(j * 5.1) + lr * 1.15 + S.t * 0.022,
              ca = Math.cos(a),
              sa = Math.sin(a);
            const t = Math.atan(1 / 1.15),
              nx = -Math.sin(a + Math.atan2(1.15, 1)),
              ny = Math.cos(a + Math.atan2(1.15, 1));
            rn[i] = r;
            const d = u[i] * (0.35 + r * 0.55);
            nr[i * 2] = nx;
            nr[i * 2 + 1] = ny;
            px[i * 2] = o.x + ca * r + nx * d;
            px[i * 2 + 1] = o.y + sa * r + ny * d;
          }
      } else
        for (let j = 0; j < NS; j++) {
          const s = L[j];
          for (let k = 0; k < NK; k++) {
            const i = j * NK + k,
              f = (k / (NK - 1) - 0.5) * 2,
              z = f * 15,
              w = s.a + z * s.w,
              q = [Math.cos(w) * s.r, Math.sin(w) * s.r, z];
            const g = v3.add(at0, v3.add(v3.mul(s.X, q[0]), v3.add(v3.mul(s.Y, q[1]), v3.mul(s.Z, q[2])))),
              c = toCam(v3.sub(g, E3.c)),
              D = -c[2];
            rn[i] = D;
            if (D < 0.25) {
              px[i * 2] = NaN;
              continue;
            }
            px[i * 2] = (c[0] * FOC) / D;
            px[i * 2 + 1] = (c[1] * FOC) / D;
          }
          for (let k = 0; k < NK; k++) {
            const i = j * NK + k,
              a = Math.max(0, k - 1) + j * NK,
              b = Math.min(NK - 1, k + 1) + j * NK;
            let x = px[b * 2] - px[a * 2],
              y = px[b * 2 + 1] - px[a * 2 + 1];
            const l = Math.hypot(x, y) || 1;
            nr[i * 2] = -y / l;
            nr[i * 2 + 1] = x / l;
          }
          for (let k = 0; k < NK; k++) {
            const i = j * NK + k,
              d = (u[i] * 1.6) / Math.max(0.5, rn[i]);
            px[i * 2] += nr[i * 2] * d;
            px[i * 2 + 1] += nr[i * 2 + 1] * d;
          }
        }
    };
    const ways = [];
    const part = (j, a) => {
      if (cool[j] > 0 || ways.length > 5) return;
      cool[j] = 1.1;
      const i = j * NK,
        an = Math.atan2(px[i * 2 + 1] - o.y, px[i * 2] - o.x),
        b = [];
      const m = 5 + ((Math.random() * 4) | 0);
      for (let q = 0; q < m; q++)
        b.push({
          s: (q / (m - 1) - 0.5) * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.4,
          e: 0.12 + 0.62 * Math.random(),
          w: 1.5 + 4 * Math.random(),
          h: Math.random() * TAU,
          c: LC[(Math.random() * 7) | 0],
          d: Math.random() * 0.35,
          k: 0.6 + 0.8 * Math.random(),
        });
      ways.push({ an, a: Math.min(1, a), t: 0, b });
      Snd.air(500, 90, 1.6, Math.cos(an) * 0.6);
    };
    function step(dt) {
      const on0 = S.iid === 4 && S.F > 0.72 && S.map < 0.05 && !NV.u,
        on1 = E3.on && S.ey > 0.6;
      const on = on0 || on1;
      A = ez(A, on ? 1 : 0, on ? 1.5 : 7, dt);
      if (!on && A < 0.01) {
        A = 0;
        arr = 0;
        au = null;
        return;
      }
      if (on) {
        const m = on1 ? 1 : 0;
        if (m !== mode) {
          mode = m;
          u.fill(0);
          v.fill(0);
          ways.length = 0;
          at0 = E3.c.slice();
        }
        if (on1) {
          const d = v3.sub(E3.c, at0),
            l = v3.len(d);
          if (l > 1.2) at0 = v3.add(at0, v3.mul(d, Math.min(1, (l - 1.2) * 0.8 * dt)));
        }
      }
      if (mode === 1 && !L.length) {
        for (let j = 0; j < NS; j++) {
          const Z = v3.nor([0.25 * Math.sin(j * 2.1), 0.9 + 0.2 * Math.sin(j), 0.35 * Math.cos(j * 1.3)]),
            X = v3.nor(
              v3.cross ? v3.cross(Z, [1, 0, 0.2]) : [Z[1] * 0.2 - Z[2] * 0, Z[2] * 1 - Z[0] * 0.2, Z[0] * 0 - Z[1] * 1],
            ),
            Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
          L.push({ X, Y, Z, r: 1.25 + 3.6 * ((j * 0.618) % 1), a: j * 2.4, w: 0.1 + 0.1 * ((j * 0.37) % 1) });
        }
      }
      const f0 = Math.min(1, (VW / VH) * 1.2),
        sp = Math.max(S.bt || 0, Math.min(0.35, (S.fv || 0) * 0.04));
      o = { x: S.ptx, y: S.pty, R: 0.745 * mix(0.74, 0.4, sp * sp) * f0 * VH * 1.012 };
      lay();
      const X = S.sx * VW,
        Y = S.sy * VH,
        mx = X - lx,
        my = Y - ly,
        mv = Math.hypot(mx, my);
      if (on && S.touch && mv < 1.2)
        for (let j = 0; j < NS; j++) {
          let bd = 1e9,
            bk = -1,
            bs = 0;
          for (let k = 1; k < NK - 1; k++) {
            const i = j * NK + k;
            if (!(px[i * 2] === px[i * 2])) continue;
            const x = X - px[i * 2],
              y = Y - px[i * 2 + 1],
              d = x * x + y * y;
            if (d < bd) {
              bd = d;
              bk = k;
              bs = x * nr[i * 2] + y * nr[i * 2 + 1];
            }
          }
          if (bk < 0 || bd > 0.09) {
            side[j] = 0;
            held[j] = 0;
            continue;
          }
          const sg = Math.sign(bs) || 1;
          if (held[j]) {
            const i = j * NK + held[j],
              sc = mode ? 1.6 / Math.max(0.5, rn[i]) : 0.35 + rn[i] * 0.55,
              pull = cl(bs + u[i] * sc, -0.15, 0.15) / sc;
            held[j + 0] = held[j];
            for (let q = -7; q <= 7; q++) {
              const k = held[j] + q;
              if (k > 0 && k < NK - 1) {
                const w = 1 - Math.abs(q) / 8,
                  ii = j * NK + k;
                u[ii] = mix(u[ii], pull * w, 0.6 * w);
                v[ii] *= 1 - 0.8 * w;
              }
            }
            if (Math.abs(bs + 0) > 0.1 || Math.abs(pull * sc) > 0.13) {
              release(j, held[j], Math.abs(pull * sc) / 0.13);
              held[j] = 0;
              side[j] = sg;
            }
            continue;
          }
          if (side[j] && sg !== side[j] && mv > 0.0012 && cool[j] < 0.8) {
            if (mv > 0.09) {
              const i = j * NK + bk;
              for (let q = -3; q <= 3; q++) {
                const k = bk + q;
                if (k > 0 && k < NK - 1) v[j * NK + k] += Math.sign(bs) * (1 - Math.abs(q) / 4) * 2.4;
              }
              release(j, bk, 0.6);
            } else held[j] = bk;
          }
          side[j] = sg;
        }
      lx = X;
      ly = Y;
      if (on && A > 0.86 && !au && (!arr || (!S.hd.str && arr < 4 && rest_ > 5.5)) && (!S.hd.str || !arr)) {
        let bj = -1,
          bk = 0,
          bd = 1e9;
        for (let j = 0; j < NS; j++)
          for (let k = 8; k < NK - 9; k += 2) {
            const i = j * NK + k,
              x = px[i * 2],
              y = px[i * 2 + 1];
            if (x !== x || rn[i] > 6) continue;
            const a = arr % 2 ? -1 : 1,
              d = Math.hypot(x - a * VW * 0.42, y - VH * 0.34);
            if (d < bd) {
              bd = d;
              bj = j;
              bk = k;
            }
          }
        if (bj >= 0) {
          au = { j: bj, k: bk, t: 0 };
          arr++;
          rest_ = 0;
        }
      }
      rest_ += dt;
      if (au) {
        au.t += dt;
        const i = au.j * NK + au.k,
          sc = mode ? 1.6 / Math.max(0.5, rn[i]) : 0.35 + rn[i] * 0.55,
          p = (((0.13 * VH) / 1.5) * ss(0, 0.62, au.t)) / sc;
        for (let q = -8; q <= 8; q++) {
          const k = au.k + q;
          if (k > 0 && k < NK - 1) {
            const w = Math.pow(Math.cos(((q / 9) * Math.PI) / 2), 2),
              ii = au.j * NK + k;
            u[ii] = mix(u[ii], Math.min(0.38, p) * w, 0.7 * w);
            v[ii] *= 1 - 0.85 * w;
          }
        }
        hot[au.j] = Math.max(hot[au.j], 0.8 * ss(0, 0.6, au.t));
        if (au.t > 0.72) {
          release(au.j, au.k, 1, 1);
          sung = 1;
          au = null;
        }
      }
      const h = dt / 2,
        c2 = mode ? 700 : 760,
        cj = mode ? 0 : 26;
      for (let s = 0; s < 2; s++) {
        for (let j = 0; j < NS; j++) {
          const a = ((j + 1) % NS) * NK,
            b = ((j + NS - 1) % NS) * NK;
          for (let k = 1; k < NK - 1; k++) {
            const i = j * NK + k;
            v[i] +=
              (c2 * (u[i - 1] + u[i + 1] - 2 * u[i]) +
                (cj ? cj * (u[a + k] + u[b + k] - 2 * u[i]) : 0) -
                9 * u[i] * 0.2) *
              h;
          }
        }
        const f = Math.exp(-0.85 * h);
        for (let i = 0; i < u.length; i++) {
          v[i] *= f;
          u[i] = cl(u[i] + v[i] * h, -0.4, 0.4);
        }
        for (let j = 0; j < NS; j++) {
          u[j * NK] = mix(u[j * NK], u[j * NK + 1], 0.35);
          u[j * NK + NK - 1] = mix(u[j * NK + NK - 1], u[j * NK + NK - 2], 0.35);
        }
      }
      for (let j = 0; j < NS; j++) {
        hot[j] *= Math.exp(-0.75 * dt);
        cool[j] = Math.max(0, cool[j] - dt);
        if (mode === 0 && hot[j] > 0.12 && Math.abs(u[j * NK + 2]) > 0.028) part(j, hot[j]);
      }
      for (const w of ways) w.t += dt;
      while (ways.length && ways[0].t > 7.6) ways.shift();
    }
    function release(j, k, a, self) {
      hot[j] = Math.min(1.3, hot[j] + 0.9 * a + 0.2);
      plucked = 1;
      if (!self) S.hd.str = 1;
      const t = S.t;
      if (t - lastU > 0.045) {
        lastU = t;
        Snd.pluck(
          Snd.SC[(j * 3) % Math.min(10, Snd.SC.length)] - 12 - (j % 3 === 0 ? 12 : 0),
          0.13 + 0.1 * Math.min(1, a),
          cl(S.sx * 0.8, -1, 1),
          1 - k / NK,
        );
      }
    }
    function drawS() {
      if (A < 0.02 || !o) return;
      n = 0;
      const hair = (PHONE ? 0.0098 : 0.008) * (VH / 1.5);
      for (let j = 0; j < NS; j++) {
        const c = LC[j % 7];
        rib(
          NK,
          (k) => {
            const i = j * NK + k,
              f = k / (NK - 1),
              g = Math.min(1.6, Math.abs(v[i]) * 0.55 + Math.abs(u[i]) * 5);
            const bad = !(px[i * 2] === px[i * 2]);
            const e = mode
              ? bad
                ? 0
                : Math.min(1, 2.4 / rn[i]) * ss(0.25, 0.9, rn[i]) * ss(0, 0.12, f) * ss(1, 0.88, f)
              : ss(0, 0.05, f) * (1 - 0.55 * f);
            let w = i;
            if (bad)
              for (let z = 1; z < NK; z++) {
                if (k + z < NK && px[(i + z) * 2] === px[(i + z) * 2]) {
                  w = i + z;
                  break;
                }
                if (k - z >= 0 && px[(i - z) * 2] === px[(i - z) * 2]) {
                  w = i - z;
                  break;
                }
              }
            const X = px[w * 2],
              Y = px[w * 2 + 1];
            return [
              X === X ? X : 9,
              Y === Y ? Y : 9,
              nr[i * 2],
              nr[i * 2 + 1],
              e * ((mode ? 0.26 : 0.4) + 0.12 * Math.sin(j * 3.3) + hot[j] * 0.6 + g * 1.8),
              1 + g * 0.8 + hot[j] * 0.5,
              [
                mix(0.42, c[0], Math.min(1, 0.35 + hot[j] + g)),
                mix(0.52, c[1], Math.min(1, 0.35 + hot[j] + g)),
                mix(1.1, c[2], Math.min(1, 0.35 + hot[j] + g)),
              ],
            ];
          },
          c,
          hair,
        );
      }
      if (mode === 0) {
        for (let q = 0; q < 9; q++) {
          const k = 2 + q * 4 + (q > 5 ? q - 5 : 0);
          if (k >= NK - 1) break;
          rib(
            NS + 1,
            (jj) => {
              const j = jj % NS,
                i = j * NK + k,
                a = Math.atan2(px[i * 2 + 1] - o.y, px[i * 2] - o.x),
                g = Math.min(1.4, Math.abs(u[i]) * 7);
              return [
                px[i * 2],
                px[i * 2 + 1],
                Math.cos(a),
                Math.sin(a),
                0.12 + 0.6 * g,
                1,
                [0.4 + 0.5 * g, 0.5 + 0.2 * g, 1.0],
              ];
            },
            LC[3],
            hair * 0.9,
          );
        }
        for (const w of ways)
          for (const b of w.b) {
            const t = w.t - b.d;
            if (t < 0) continue;
            const hd = 1 - Math.exp(-t * 1.25 * b.k),
              R = o.R * 0.985,
              al = w.a * ss(7.5, 3.6, w.t);
            const at = (q) => {
              const r = R * (1 - q * (1 - b.e)),
                a = w.an + b.s * Math.pow(q, 1.25) * 1.35 + 0.07 * q * Math.sin(q * b.w + b.h + S.t * 0.6);
              return [o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, a];
            };
            rib(
              30,
              (i) => {
                const q = (hd * i) / 29,
                  p = at(q),
                  p2 = at(q + 0.01);
                let dx = p2[0] - p[0],
                  dy = p2[1] - p[1];
                const l = Math.hypot(dx, dy) || 1;
                return [
                  p[0],
                  p[1],
                  -dy / l,
                  dx / l,
                  al * (0.3 + 1.3 * Math.pow(i / 29, 3) * Math.exp(-Math.max(0, t - 1.4) * 0.9)),
                  0.8 + (0.5 * i) / 29,
                ];
              },
              b.c,
              hair * 1.05,
            );
            const g = ss(1.3, 3.6, t),
              e = at(hd),
              fl = Math.exp(-Math.pow((t - 2.1) * 1.8, 2)),
              rr = ((0.01 + 0.055 * b.k * g) * VH) / 1.5;
            for (let L_ = 0; L_ < (PHONE ? 2 : 3); L_++) {
              const R = rr * (1 - L_ * 0.3),
                tw = b.h + t * (0.9 + 0.5 * L_);
              rib(
                33,
                (i) => {
                  const f = i / 32,
                    a = tw + f * TAU * 1.6,
                    r = R * (1 - 0.86 * f);
                  return [
                    e[0] + Math.cos(a) * r,
                    e[1] + Math.sin(a) * r * (0.55 + 0.4 * Math.sin(b.w)),
                    Math.cos(a),
                    Math.sin(a),
                    al * (0.1 + 0.75 * f * f + 1.2 * fl * f),
                    0.7 + 0.5 * f,
                  ];
                },
                b.c,
                hair * 1.1,
              );
            }
            const h_ = hair * (2.2 + 3 * fl);
            rib(
              3,
              (i) => [e[0] + (i - 1) * h_, e[1], 0, 1, i === 1 ? al * (0.8 + 1.6 * fl) * ss(0, 0.3, t) : 0],
              [1, 0.95, 0.9],
              h_,
            );
          }
      }
      if (!n) return;
      gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, gb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * 7));
      into(RS);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      use(P);
      f2("uVw", [VW, VH]);
      f1("uG", A * (mode ? 1 : ss(0.72, 1, S.F)) * 1.15);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n);
      gl.bindVertexArray(ev);
    }
    return {
      step,
      draw: drawS,
      get a() {
        return A;
      },
      u,
      v,
      px,
      NS,
      NK,
      ways,
      hot,
      get mode() {
        return mode;
      },
      get sung() {
        return sung;
      },
    };
  })();
  const LFE = { k: -1, a: 0, x: 0, y: 0, N: TXT.sea };
  const lfH = (n) => frc(n * 0.618034 + 0.17),
    lfG = (x) => {
      const w = VW * 1.215,
        h = VH * 1.215;
      return (
        (mix(-0.86, VH >= 2 ? -0.44 : -0.86, VH >= 2 ? 1 : 0) + 0.34 * ss(0.3, 1, Math.abs(x) / w)) * h +
        0.045 * Math.sin(x * 4.7) +
        0.025 * Math.sin(x * 11 + 1)
      );
    },
    frc = (x) => x - Math.floor(x);
  function lifeAt() {
    const t = S.wt,
      o = [];
    {
      const W = VW * 1.55 + 2.2,
        k = frc(t / 58 + 0.3);
      o.push([0, mix(-W, W, k), -0.62 + 0.3 * Math.sin(t * 0.09), -1.7, 0.62]);
    }
    {
      const W = VW * 1.35 + 0.9,
        k = frc(t / 47 + 0.62);
      o.push([1, mix(W, -W, k) - 0.1, 0.5 * VH + 0.1 * Math.sin(t * 0.31), -0.75, 0.42]);
    }
    for (let j = 0; j < 3; j++) {
      const w = VW * 1.215,
        s = 0.46 + 0.16 * lfH(j * 2.3 + 1),
        X = mod(lfH(j * 1.7 + 0.3) * 2 * w + j * 0.9 + t * 0.03 * (1 + 0.4 * j), 2.6 * w) - 1.3 * w + 0.31 * s * 2;
      o.push([2, X, lfG(X) + 0.22 * s * 2, -0.86, 0.3]);
    }
    for (let j = 0; j < 9; j++) {
      const X = ((j % 2) * 2 - 1) * (0.44 + 0.56 * lfH(j * 2.9 + 0.7)) * VW * 1.16;
      o.push([3, X, lfG(X) + 0.42 + 0.62 * lfH(j * 3.7 + 2), -1.05 + 0.5 * lfH(j * 5.1), 0.22]);
    }
    return o;
  }
  function lifeType(c) {
    const a = mod(Math.round(S.p), NA),
      on =
        AGES[a].L[CU[a]] === 9 &&
        Math.abs(S.p - Math.round(S.p)) < 0.12 &&
        S.F < 0.05 &&
        S.map < 0.05 &&
        S.touch &&
        S.in > 0.9 &&
        !S.dn;
    let b = 1e9,
      h = null;
    if (on)
      for (const q of lifeAt()) {
        const k = 4.2 / (4.2 - q[3]),
          x = ((((q[1] * k - S.vx) * S.vz) / VW + 1) / 2) * innerWidth,
          y = ((1 - ((q[2] * k - S.vy) * S.vz) / VH) / 2) * innerHeight,
          r = (((q[4] * k) / VW) * innerWidth) / 2,
          d = Math.hypot(((S.sx + 1) / 2) * innerWidth - x, ((1 - S.sy) / 2) * innerHeight - y) / r;
        if (d < 1 && d < b && y < innerHeight * 0.86 && x > 30 && x < innerWidth - 30) {
          b = d;
          h = [q[0], x, y, r];
        }
      }
    const same = h && h[0] === LFE.k && Math.hypot(h[1] - LFE.x, h[2] - LFE.y) < 60;
    if (h && (same || LFE.a < 0.03)) {
      if (!same) {
        LFE.k = h[0];
      }
      LFE.x = h[1];
      LFE.y = h[2];
      LFE.r = h[3];
      LFE.a = ez(LFE.a, 1, 3.5, 1 / 60);
    } else LFE.a = ez(LFE.a, 0, 5, 1 / 60);
    if (LFE.a < 0.03 || LFE.k < 0) return;
    const N = LFE.N[LFE.k];
    let x = LFE.x + Math.min(70, LFE.r * 0.55) + 10,
      al = "left";
    if (x > innerWidth - 200) {
      x = LFE.x - Math.min(70, LFE.r * 0.55) - 10;
      al = "right";
    }
    if (al === "right" && x < 190) {
      x = 20;
      al = "left";
    }
    c.font = `400 12px ${MONO}`;
    c.textBaseline = "alphabetic";
    c.shadowColor = "#000";
    c.shadowBlur = 9;
    c.fillStyle = `rgba(239,232,220,${0.95 * LFE.a})`;
    spaced(c, N[0], x, LFE.y - 3, 0.4, al);
    c.fillStyle = `rgba(150,205,225,${0.75 * LFE.a})`;
    spaced(c, N[1], x, LFE.y + 14, 0.4, al);
    c.shadowBlur = 0;
  }
  const SID = [5, 7, 16, 8, 9, 20, 21, 11, 12, 0, 13, 3];
  const SH = { at: 0, t: null, o: null, g: -1, h: -1, lx: 0, ly: 0, vx: 0, vy: 0, la: 0, buf: null, a: null };
  function shardAtlas() {
    if (SH.at >= SID.length || !NV.u || NV.u < 0.12) return;
    const w = PHONE ? 176 : 384,
      h = PHONE ? 240 : 256;
    if (!SH.t) SH.t = target(w * 4, h * 3);
    const j = SH.at++,
      id = SID[j];
    SH.ok = SH.ok || [];
    if (id !== 0 && !TX[id]) {
      SH.ok[j] = 0;
      return;
    }
    SH.ok[j] = 1;
    const was = LS[id],
      n = { ia: 0, ib: 0, a: id, b: id, x: 0, d: 1 },
      z = (GL[id] || [0.27])[0] * 2.6;
    LS[id] = id === 21 ? 9 : id === 20 ? 2.3 : id === 3 ? 3 : 5;
    const vw = () => {
      f4("uVp", [0, 0, z, z]);
      f2("uSh", [0, 0]);
      f2("uPl", [0, 0]);
      f1("uE", 0);
      f1("uHer", 0);
      f1("uBorn", 1);
      f4("uJ", [0, 0.28, 0, 0]);
      f1("uMap", 0);
      f2("uVw", [(1.5 * w) / h, 1.5]);
    };
    gl.bindVertexArray(ev);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, SH.t.f);
    const X = (j & 3) * w,
      Y = (j >> 2) * h;
    gl.viewport(X, Y, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(X, Y, w, h);
    use(PG.bg);
    common(n);
    vw();
    f1("uPw", 1);
    tri();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    use(PG.pts);
    common(n);
    pair(n);
    vw();
    f1("uSim", 0);
    f1("uH", h);
    f1("uPx", (h / 1.5 / 1.5) * 0.0052);
    f1("uVl", 0);
    f1("uLn", 0);
    f1("uMS", 1);
    f3("uMO", [0, 0, 0]);
    f1("uOc", 0);
    const sd = 5;
    gl.uniform1i(base.U.uStr, sd);
    f1("uGa", 1.7);
    gl.drawArrays(gl.POINTS, 0, (NP / sd) | 0);
    gl.uniform1i(base.U.uStr, 1);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    LS[id] = was;
  }
  function shardAt(q, x) {
    const go = 1 - Math.exp(-x * 4.5),
      fl = 1 - Math.exp(-x * 0.75),
      c = cen3(),
      k = 4.2 / (4.2 - c[2]),
      nx = c[0] * k,
      ny = c[1] * k,
      f = go * (1 + 0.55 * fl * (0.4 + q.b)),
      z = (q.w * 6.4 - 4.6) * fl,
      m = mix(1, (4.2 - z) / 4.2, 0.72);
    return [
      (nx + (q.x * VW - nx) * f) * m + Math.sin(S.t * 0.21 + q.a * 20) * 0.06 * fl,
      (ny + (q.y * VH - ny) * f) * m + Math.cos(S.t * 0.17 + q.b * 20) * 0.06 * fl,
      z,
    ];
  }
  const inVoid = () => NV.u > NVT.bang + 0.25 && NV.u < NVT.seed + 0.2;
  function shardStep(dt) {
    const Q = SH.q;
    if (!Q) return;
    const x = NV.u - NVT.bang;
    if (!NV.u || x <= 0) {
      if (SH.on) {
        SH.on = 0;
        SH.g = SH.h = -1;
        SH.la = 0;
        for (const q of Q) ((q.o = [0, 0, 0, 0]), (q.v = [0, 0, 0, 0]), (q.g = 0));
      }
      return;
    }
    SH.on = 1;
    const X = S.sx * VW,
      Y = S.sy * VH,
      live = inVoid() && S.touch && !NV.rev;
    SH.vx = ez(SH.vx, cl((X - SH.lx) / dt, -14, 14), 20, dt);
    SH.vy = ez(SH.vy, cl((Y - SH.ly) / dt, -14, 14), 20, dt);
    SH.lx = X;
    SH.ly = Y;
    let b = -1,
      bd = PHONE ? 0.3 : 0.2;
    for (let i = 0; i < Q.length; i++) {
      const q = Q[i],
        p = shardAt(q, x),
        K = (4.2 - p[2] - q.o[2]) / 4.2;
      q.p = p;
      if (NV.rev || NV.u > NVT.seed + 0.2) {
        const e = Math.exp(-3.2 * dt);
        for (let j = 0; j < 4; j++) {
          q.o[j] *= e;
          q.v[j] = 0;
        }
        q.g = ez(q.g, 0, 5, dt);
        continue;
      }
      const dx = p[0] + q.o[0] - X * K,
        dy = p[1] + q.o[1] - Y * K,
        d = Math.hypot(dx, dy) / K;
      if (live && SH.g !== i && K > 0.25) {
        const f = Math.exp(-d * d * 9);
        if (f > 0.02) {
          q.v[0] += (SH.vx * K * 2.6 + (dx / (d + 0.1)) * 0.9) * f * dt;
          q.v[1] += (SH.vy * K * 2.6 + (dy / (d + 0.1)) * 0.9) * f * dt;
          q.v[3] += (SH.vx * (dy > 0 ? -1 : 1) + SH.vy * (dx > 0 ? 1 : -1)) * f * dt * 1.6;
        }
        if (d < bd && q.s * (1 / K) > 0.05 && K < 2.3) {
          bd = d;
          b = i;
        }
      }
      if (SH.g === i) {
        const tx = X * K - p[0],
          ty = Y * K - p[1],
          e = 1 - Math.exp(-13 * dt),
          nx = (tx - q.o[0]) * e,
          ny = (ty - q.o[1]) * e;
        q.o[0] += nx;
        q.o[1] += ny;
        q.v[0] = nx / dt;
        q.v[1] = ny / dt;
        q.o[2] = ez(q.o[2], 1.5 - p[2], 4, dt);
        q.v[2] = 0;
        q.v[3] = ez(q.v[3], SH.vx * 0.25, 4, dt);
      } else {
        const f = Math.exp(-0.55 * dt);
        for (let j = 0; j < 4; j++) {
          q.v[j] = (q.v[j] - (j < 3 ? q.o[j] * 0.1 * dt : 0)) * f;
          q.o[j] += q.v[j] * dt;
        }
      }
      q.g = ez(q.g, SH.g === i ? 1 : SH.h === i && live ? 0.55 : 0, SH.g === i ? 9 : 4, dt);
    }
    if (SH.g < 0 && b !== SH.h) {
      SH.h = b;
      if (b >= 0 && Snd.on) {
        SH.bt = SH.bt || 0;
        if (S.t - SH.bt > 0.16) {
          SH.bt = S.t;
          Snd.bell(Snd.SC[Q[b].c >= 0 ? Q[b].c % 10 : 4] + (Q[b].b > 0.5 ? 12 : 0), 0.035, S.sx, 1);
        }
      }
    }
    if (!live && SH.g < 0) SH.h = -1;
    const w = SH.g >= 0 ? SH.g : SH.h,
      on = w >= 0 && Q[w].c >= 0 && (SH.ok || [])[Q[w].c];
    if (on) SH.lw = w;
    SH.la = ez(SH.la, on ? 1 : 0, on ? 5 : 4, dt);
    if (S.touch) ROOT.style.cursor = SH.g >= 0 ? "grabbing" : SH.h >= 0 ? "grab" : "";
  }
  const shardGrab = () => {
    if (!inVoid() || NV.rev || !SH.q) return false;
    if (PHONE || SH.h < 0) {
      let b = -1,
        bd = 0.34;
      SH.q.forEach((q, i) => {
        if (!q.p) return;
        const K = (4.2 - q.p[2] - q.o[2]) / 4.2;
        if (K < 0.25 || K > 2.3) return;
        const d = Math.hypot(q.p[0] + q.o[0] - S.sx * VW * K, q.p[1] + q.o[1] - S.sy * VH * K) / K;
        if (d < bd) {
          bd = d;
          b = i;
        }
      });
      SH.h = b;
    }
    SH.g = SH.h;
    if (SH.g >= 0) {
      SH.used = 1;
      Snd.bell(Snd.SC[Math.max(0, SH.q[SH.g].c) % 10] - 12, 0.1, S.sx, 0);
    }
    return SH.g >= 0;
  };
  const shardDrop = () => {
    if (SH.g < 0) return;
    const q = SH.q[SH.g],
      v = Math.hypot(q.v[0], q.v[1]);
    if (v > 1.2) {
      q.v[3] = cl(v * 1.3, 0, 7) * (q.a > 0.5 ? 1 : -1);
      q.v[2] = -Math.min(3, v * 0.35);
      Snd.air(400, 1800, 0.8, S.sx);
    }
    SH.g = -1;
  };
  function shardLoad() {
    const Q = SH.q,
      a = SH.a;
    if (!Q) return;
    for (let i = 0; i < Q.length; i++) {
      const q = Q[i],
        o = q.o;
      for (let j = 0; j < 3; j++) {
        const k = (i * 3 + j) * 5;
        a[k] = o[0];
        a[k + 1] = o[1];
        a[k + 2] = o[2];
        a[k + 3] = o[3];
        a[k + 4] = q.g;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, SH.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, a);
  }
  function shardType(c) {
    if (SH.la < 0.02 || SH.lw === undefined) return;
    const q = SH.q[SH.lw];
    if (!q.p || q.c < 0) return;
    const P = px([q.p[0] + q.o[0], q.p[1] + q.o[1], Math.min(3.2, q.p[2] + q.o[2])]),
      g = WD[SID[q.c]],
      R = Math.min(120, ((((q.s * P[2]) / VW) * innerWidth) / 2) * 0.42 + 14);
    let x = P[0] + R,
      al = "left";
    if (x > innerWidth - 190) {
      x = P[0] - R;
      al = "right";
    }
    c.font = `400 12px ${MONO}`;
    c.textBaseline = "alphabetic";
    c.shadowColor = "#000";
    c.shadowBlur = 9;
    c.fillStyle = rgba(g.rgb, 0.95 * SH.la);
    spaced(c, g.k, x, P[1] - 3, 0.4, al);
    c.fillStyle = `rgba(239,232,220,${0.6 * SH.la})`;
    spaced(c, g.w, x, P[1] + 14, 0.4, al);
    c.shadowBlur = 0;
  }
  const NV = {
    u: 0,
    pu: 0,
    p0: 0,
    p1: 0,
    k: [],
    hs: 1,
    rate: 0,
    rev: 0,
    lock: 0,
    P: null,
    shot: null,
    want: 0,
    vb: null,
    n: 0,
    end: 0,
    b: 0,
    q: 0,
    guard: 0,
  };
  const ZLINE = TXT.end;
  const NVT = {
    fall: 0.9,
    gap: 0.3,
    take: 1.7,
    snap: 2.45,
    crush: 4.15,
    bang: 5.0,
    stay: 7.3,
    seed: 8.0,
    born: 9.0,
    end: 13.0,
  };
  const nvHold = () =>
    S.m3 &&
    !E3.on &&
    S.ey < 0.02 &&
    S.map > 0.95 &&
    S.gr < 0 &&
    !S.trv &&
    !(S.off > 0) &&
    OP.m === 2 &&
    !NV.lock &&
    (S.sh || S.lf);
  const nvRun = (u) => (u < 4 ? 1.1 * u * u : 17.6 + 8.8 * (u - 4));
  const nvTaken = (i, u) => {
    const T = NVT;
    if (NV.end && u >= T.bang) return 1;
    if (u < T.bang) return cl((u - T.fall - ((i * 5) % (NA - 1)) * T.gap) / T.take);
    const k = cl((u - T.born - (i - 1) * T.gap) / T.take);
    return Math.pow(1 - k, 2.4);
  };
  function nvStep(dt) {
    const T = NVT,
      E = NV.end;
    NV.guard = Math.max(0, NV.guard - dt);
    if (E) NV.b = ez(NV.b, 0, 1.1, dt);
    const hold = E ? NV.b > -0.22 || NV.u >= T.seed : nvHold();
    if (!(S.sh || S.lf)) NV.lock = 0;
    if (!NV.P && OP.m === 2 && OP.ti > 5) {
      NV.P = prog(GLV, GLF);
      nvGlass();
    }
    if (!NV.u) {
      if (E && !hold) {
        endOff();
        return false;
      }
      if (!hold || !NV.P || (E && S.map < 0.97)) return false;
      NV.p0 = S.p;
      NV.p1 = E ? Math.ceil((S.p + nvRun(T.bang) - 0.5) / NA) * NA : Math.ceil((S.p + nvRun(T.bang) - 1) / NA) * NA + 1;
      S.foT = 0;
      for (const m of DM) {
        m.L = null;
        m.fly = 0;
        m.w = [];
      }
    }
    const a = NV.u;
    NV.rev = !hold;
    NV.rate = ez(
      NV.rate,
      hold
        ? E && a < T.crush
          ? 0.5 + 0.45 * ss(0.3, 2.6, a) + Math.max(0, NV.b) * 0.9
          : 1
        : -Math.max(1.7, (NV.top || 0) / 2.3),
      hold ? 6 : 5,
      dt,
    );
    if (hold) NV.top = a;
    if (E && SH.g >= 0 && a > T.bang && a < T.seed) NV.rate = ez(NV.rate, 0, 8, dt);
    let u = Math.max(0, a + dt * NV.rate);
    if (!E && u > NVT.stay) u = NVT.stay;
    NV.u = u;
    const over = (t) => (a < t && u >= t ? 1 : a >= t && u < t ? -1 : 0);
    let x;
    if (over(T.snap) > 0) NV.want = 1;
    if ((x = over(T.crush))) Snd.still(x > 0 ? 1 : 0);
    if ((x = over(T.bang))) {
      Snd.thud(1);
      Snd.still(0);
      Snd.sink(x > 0 ? 1 : 0);
      if (x > 0) {
        S.hd.fall = 1;
        [0, 4, 7].forEach((q, i) => Snd.bell(Snd.SC[q] - 12, 0.09, (i - 1) * 0.7, 0));
      }
    }
    if (E && over(T.seed) > 0) {
      map3(0);
      S.tiltT = 0.34;
      S.full = S.full || 0.001;
      S.cur = 0;
      S.seen.add(0);
      light();
      Snd.sink(0);
      Snd.age(4);
      finale();
      S.her = 0;
      LS[4] = 9;
      zeroCol();
      try {
        $("live").textContent = TXT.zero + ". " + ZLINE;
      } catch (e) {}
    }
    if (E && over(T.seed + 0.95) > 0) {
      Snd.thud(1);
      DU.fl = Math.max(DU.fl, 1);
      ZR.hit = S.t;
    }
    if ((x = over(T.seed))) {
      if (x > 0) Snd.bell(Snd.SC[2] - 12, 0.1, 0, 0);
    }
    if (!E && (x = over(T.born))) Snd.sink(x > 0 ? 0 : 1);
    for (let i = 1; i < NA; i++) {
      const k = nvTaken(i, u),
        w = NV.k[i] || 0;
      if (k >= 0.97 && w < 0.97) {
        Snd.thud(0.22);
        DU.fl = Math.max(DU.fl, 0.8);
      } else if (k < 0.6 && w >= 0.6)
        Snd.bell(Snd.SC[i % 10] - (u > T.bang ? 0 : 12), 0.09, Math.sin(i * 2.1) * 0.6, 0);
      NV.k[i] = k;
    }
    if (u <= 0 || u >= (E ? 12 : T.end)) {
      if (u > 0) {
        NV.lock = 1;
        S.p = NV.p1;
        if (E) {
          NV.end = 0;
          NV.b = 0;
          ((NV.guard = 1.2), (NV.dn = S.t));
        }
      } else S.p = NV.p0;
      NV.u = 0;
      NV.rate = 0;
      NV.top = 0;
      NV.k = [];
      NV.hs = 1;
      S.spinV = 0;
      S.T = S.home = S.p = Math.round(S.p);
      S.jump = null;
      for (const m of DM) ((m.gr = 1), (m.sm = 0));
      Snd.still(0);
      if (NV.end) endOff();
      return false;
    }
    S.p = u < T.bang ? NV.p0 + nvRun(u) : E ? NV.p1 : NV.p1 - 0.9 * (1 - ss(T.born, T.end, u));
    S.T = S.home = S.p;
    S.jump = null;
    S.v = 0;
    idle = 0;
    S.spinV = u < T.bang ? Math.min(6, 2.2 * u) * Math.abs(NV.rate) * (1 - ss(T.crush, T.bang, u)) : 0;
    NV.hs =
      u < T.bang
        ? (1 + 0.22 * ss(1.6, T.crush, u)) * (1 - Math.pow(cl((u - T.crush) / (T.bang - T.crush)), 2))
        : E
          ? 0
          : ss(T.seed, T.born + 1.2, u);
    const c = cen3();
    for (let i = 1; i < NA; i++) {
      const m = DM[i],
        k = NV.k[i];
      m.x = ez(m.x, 0, 3, dt);
      m.y = ez(m.y, 0, 3, dt);
      m.z = ez(m.z, 0, 3, dt);
      m.vx = m.vy = m.vz = 0;
      m.gr = Math.max(0.001, 1 - Math.pow(k, 2.2));
      if (k > 0) {
        const q = world3(i),
          X = c[0] - q[0],
          Y = c[1] - q[1],
          d = Math.hypot(X, Y) || 1;
        m.sx = X / d;
        m.sy = Y / d;
      }
      m.sm = 1.1 * k * (1 - k * 0.4);
      m.sl = 0;
    }
    return true;
  }
  function nvFall(i, o) {
    const k = NV.k[i];
    if (!k) return o;
    const c = cen3(),
      st = Math.sin(S.tl),
      ct = Math.cos(S.tl),
      X = o[0] - c[0],
      Y = o[1] - c[1],
      Z = o[2] - c[2],
      v = Y * st - Z * ct,
      n = (Y * ct + Z * st) * (1 - k),
      R = 1 - k * k * k,
      A = k * k * 5,
      ca = Math.cos(A) * R,
      sa = Math.sin(A) * R,
      x = X * ca - v * sa,
      y = X * sa + v * ca;
    return [c[0] + x, c[1] + y * st + n * ct, c[2] - y * ct + n * st];
  }
  const nvDust = () => {
    if (RV.on) return [RV.du, 0, 0, 0];
    const T = NVT,
      u = NV.u;
    return u
      ? [
          u < T.bang ? ss(0.3, T.bang, u) : 0,
          Math.max(0, u - T.bang),
          u < T.bang ? 0 : NV.end ? 1 - ss(T.seed - 0.7, T.seed + 0.7, u) : 1 - ss(T.born - 0.6, T.end - 0.8, u),
          1,
        ]
      : [0, 0, 0, 0];
  };
  const nvGrid = () => {
    if (RV.on) return ss(1.5, 2.7, RV.v);
    const u = NV.u;
    return u ? Math.max(1 - ss(1.6, 3.6, u), NV.end ? 0 : ss(NVT.born + 1.6, NVT.end, u)) : 1;
  };
  const nvDial = () => (NV.end && NV.u > NVT.bang ? 0 : 1);
  const nvWords = () => {
    if (RV.on) return ss(1.6, 2.3, RV.v);
    const u = NV.u;
    return u ? Math.max(1 - ss(0.5, 1.2, u), NV.end ? 0 : ss(NVT.end - 1.2, NVT.end, u)) : 1;
  };
  function nvLens() {
    const T = NVT,
      u = NV.u,
      c = cen3(),
      k = 4.2 / (4.2 - c[2]),
      q = cl((u - T.crush) / (T.bang - T.crush)),
      t = u - T.bang,
      calm = CALM ? 0.4 : 1;
    f2("uNc", [c[0] * k, c[1] * k]);
    if (RV.on) {
      const v = RV.v;
      f4("uNp", v < 0 ? [0, -1, 0, 0] : [0, v * 3.4, 0.26 * Math.exp(-v * 1.5), 1.25 * Math.exp(-v * 2.6)]);
      return v < 0 ? 0 : 0.045 * Math.exp(-v * 4);
    }
    f4(
      "uNp",
      u
        ? [
            u < T.bang ? 9 * q * q * q : 0,
            t > 0 ? t * 3.4 : -1,
            t > 0 ? 0.2 * Math.exp(-t * 1.5) * calm : 0,
            u < T.bang
              ? 1.6 * q * q
              : 0.9 * Math.exp(-t * 3) +
                0.55 *
                  ss(T.seed - 0.9, T.seed + 0.5, u) *
                  (1 - ss(T.born, T.born + 1.4, u)) *
                  (1 + 0.25 * Math.sin(S.t * 2.2)),
          ]
        : [0, -1, 0, 0],
    );
    return u ? 0.52 * calm * (t < 0 ? Math.exp(-t * t * 160) : Math.exp(-t * 3.6)) : 0;
  }
  const GLV = `#version 300 es
precision highp float;layout(location=0)in vec4 aP;layout(location=1)in vec4 aS;layout(location=2)in vec3 aB;layout(location=3)in vec2 aH;layout(location=4)in vec4 aO;layout(location=5)in float aG;
uniform vec2 uVw,uNc,uHn;uniform float uX,uZ,uT,uRz;out vec2 vU,vA;out vec3 vH;out float vC,vG;out vec3 vB,vN;out float vF,vS,vR;
mat3 rot(vec3 k,float a){float c=cos(a),s=sin(a);vec3 q=k*(1.-c);return mat3(q.x*k.x+c,q.x*k.y+s*k.z,q.x*k.z-s*k.y,q.y*k.x-s*k.z,q.y*k.y+c,q.y*k.z+s*k.x,q.z*k.x+s*k.y,q.z*k.y-s*k.x,q.z*k.z+c);}
void main(){vec2 C=aP.zw*uVw,L=(aP.xy-aP.zw)*uVw;vec3 ax=normalize(aS.xyz-.5+vec3(.001,0.,0.));float w=aS.w;
  float go=1.-exp(-uX*4.5),fl=1.-exp(-uX*.75);
  mat3 M=rot(normalize(vec3(ax.xy*.25,1.)),(fl*(1.2+4.2*aS.y)*(aS.x>.5?1.:-1.)+uX*(.05+.10*aS.z))*.035+aO.w*smoothstep(0.,.6,uX));
  vec3 p=vec3(uNc+(C-uNc)*go*(1.+.55*fl*(.4+aS.y)),0.);p.z=(w*6.4-4.6)*fl;p.xy*=mix(1.,(4.2-p.z)/4.2,.72);
  p+=vec3(sin(uT*.21+aS.x*20.),cos(uT*.17+aS.y*20.),0.)*.06*fl;p+=aO.xyz*smoothstep(0.,.6,uX);
  float z=smoothstep(aS.x*.15,aS.x*.15+.85,uZ);float a=z*z*3.;mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 o_=r*(p.xy-uNc);p.xy=uNc+mix(o_,uRz*normalize(o_+1e-4),z);p.z*=1.-z;
  float sz=(1.+.35*aG)*(.25+.75*go)*mix(1.,.42+.30*aS.y,fl)*(1.-.55*z)*1.7;vec2 rd=normalize(C-uNc+1e-4),pd=vec2(-rd.y,rd.x);vec2 Ls=L*sz;float ra=dot(Ls,rd),pe=dot(Ls,pd);float sh_=step(aS.x,.26)*step(0.,aH.y);float st=mix(1.+fl*(5.+9.*aS.y)*(1.-z),1.+fl*.9,sh_)+9.*z*(1.-z)+go*1.5*(1.-fl);vR=pe/(length(L)*sz+1e-4);Ls=(rd*ra*st+pd*pe*mix(1.,.55,fl))*mix(1.,1.9,sh_*fl);vec3 l=M*vec3(Ls,0.);p+=l;vN=M*vec3(0.,0.,1.);
  float W=4.2-p.z;vU=aP.xy*.5+.5;vB=aB;vH=vec3(L/(uVw.y*.20),aH.x>1.5?step(aH.x-1.5,uHn.x):aH.x*uHn.y*2.);vC=aH.y;vG=aG;vA=L/uVw.y;vS=aS.x;vF=smoothstep(.7,1.8,W)*smoothstep(0.,.05,uX)*(1.+2.6*smoothstep(.6,.97,z))*(1.-smoothstep(.95,1.,z));gl_Position=vec4(p.xy*4.2/uVw,0.,W);if(W<.4)gl_Position=vec4(2.,2.,2.,1.);}`;
  const GLF = `#version 300 es
precision highp float;in vec2 vU,vA;in float vC,vG;uniform float uX,uAs;uniform sampler2D uAt;in vec3 vB,vN,vH;in float vF,vS,vR;uniform sampler2D uS,uHd;uniform float uT;uniform vec4 uWc[6];out vec4 O;
void main(){vec3 n=normalize(vN);float f=abs(n.z);float m=min(vB.x,min(vB.y,vB.z));
  float N=1.+floor(vS*2.2);float g=vR*N*1.6+vS*7.+.18*sin(vB.x*6.+uT*.4+vS*9.);float d=abs(fract(g)-.5);float px=max(fwidth(g),1e-4);
  float line=exp(-pow(d/(px*.85),2.));float halo=exp(-d/(px*2.6))*.07;
  float ends=smoothstep(0.,.06,m)*(.55+.45*smoothstep(.1,.5,vB.x));
  vec4 wc=uWc[int(clamp(vS*5.99,0.,5.))];vec3 L=mix(pow(wc.rgb,vec3(2.3))*1.35+.02,vec3(1.,.86,.66),.35);
  vec3 wd=vec3(0.);float wk=0.;if(vC>=0.){vec2 a_=clamp(vA*vec2(1./uAs,1.)*1.25+.5+n.xy*.1,.01,.99);vec2 ce=vec2(mod(vC,4.),floor(vC/4.+.01));wd=texture(uAt,(ce+a_)*vec2(.25,1./3.)).rgb;wd=wd*2.2/(1.+.45*max(wd.r,max(wd.g,wd.b)));wk=smoothstep(.15,1.2,uX);L=mix(L,wd*1.15+L*.25,.45*wk);}
  float gl=pow(max(0.,dot(n*sign(n.z+1e-4),normalize(vec3(.35*sin(uT*.3+vS*6.),.55,.75)))),14.);
  vec3 o=L*(line*(.9+.8*gl+.9*vG)+halo)*ends*(.75+.35*f)*.48;bool sh_=vS<.26&&vC>=0.;if(sh_)o=o*.2+wd*wk*.85*smoothstep(0.,.04,m)*(1.+.6*vG);else o+=wd*wk*.05*smoothstep(0.,.10,m);
  if(vH.z>0.){vec2 h=vH.xy*.5+.5;if(min(h.x,h.y)>0.&&max(h.x,h.y)<1.){float a=texture(uHd,h).r;o+=mix(vec3(.80,.36,.15),vec3(1.5,.95,.55),step(1.5,vH.z))*a*(.45+.55*f)*.6;}}
  O=vec4(o*vF,0.);}`;
  function nvGlass() {
    let s = 11;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
      N = PHONE ? 15 : 21,
      R = [0, 0.1, 0.24, 0.42, 0.66, 0.96, 1.34, 1.9],
      V = R.map((q, i) =>
        Array.from({ length: N }, (_, j) => {
          const a = ((j + (i & 1) * 0.5 + (r() - 0.5) * 0.62) / N) * TAU,
            l = q * (i ? 1 + (r() - 0.5) * 0.26 : 0);
          return [Math.cos(a) * l, Math.sin(a) * l];
        }),
      ),
      F = [];
    for (let i = 0; i < R.length - 1; i++)
      for (let j = 0; j < N; j++) {
        const k = (j + 1) % N,
          A = V[i][j],
          B = V[i][k],
          C = V[i + 1][j],
          D = V[i + 1][k];
        if (!i) F.push([A, C, D]);
        else if (r() < 0.5) F.push([A, C, D], [A, D, B]);
        else F.push([A, C, B], [B, C, D]);
      }
    const cx_ = (t) => Math.hypot(t[0][0] + t[1][0] + t[2][0], t[0][1] + t[1][1] + t[2][1]) / 3,
      ar = (t) => Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])),
      HS = F.filter((t) => cx_(t) > 0.22 && cx_(t) < 0.95)
        .sort((a, b) => ar(b) - ar(a))
        .slice(0, 14);
    HS.unshift(
      ...HS.splice(
        HS.findIndex((t) => cx_(t) < 0.62),
        1,
      ),
    );
    const S_ = F.map((t) => ({ t, q: [r(), r(), r(), r()] })).sort((a, b) => a.q[3] - b.q[3]),
      d = [];
    SH.q = [];
    for (const { t, q } of S_) {
      const x = (t[0][0] + t[1][0] + t[2][0]) / 3,
        y = (t[0][1] + t[1][1] + t[2][1]) / 3;
      const h = HS.indexOf(t) + 1;
      t.forEach((p, i) =>
        d.push(
          p[0],
          p[1],
          x,
          y,
          ...q,
          i === 0 ? 1 : 0,
          i === 1 ? 1 : 0,
          i === 2 ? 1 : 0,
          h,
          h ? -1 : SH.q.length % 6 === 5 ? -1 : SH.q.length % SID.length,
        ),
      );
      SH.q.push({
        x,
        y,
        a: q[0],
        b: q[1],
        w: q[3],
        c: h ? -1 : SH.q.length % 6 === 5 ? -1 : SH.q.length % SID.length,
        s: Math.sqrt(ar(t)) * VH,
        o: [0, 0, 0, 0],
        v: [0, 0, 0, 0],
        g: 0,
      });
    }
    SH.a = new Float32Array(SH.q.length * 15);
    SH.buf = gl.createBuffer();
    {
      const w = 96,
        b = new Uint8Array(w * w),
        o = [0, 0, 0, 0];
      for (let j = 0; j < w; j++)
        for (let i = 0; i < w; i++) {
          const x = ((i / w) * 2 - 1) * 0.86,
            y = ((j / w) * 2 - 1) * 0.86 - 0.06,
            e = handSD(x, y);
          if (e < -0.004) continue;
          nz(x * 5 + 3, y * 5, 1, o);
          b[j * w + i] =
            255 * cl(Math.exp(-Math.max(0, e) * 8) * (0.35 + 1.1 * o[1]) * (1 - ss(0.62, 0.84, Math.hypot(x, y))));
        }
      NV.hd = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, NV.hd);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, w, 0, gl.RED, gl.UNSIGNED_BYTE, b);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    NV.n = S_.length * 3;
    NV.vb = gl.createVertexArray();
    gl.bindVertexArray(NV.vb);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
    [
      [4, 0],
      [4, 16],
      [3, 32],
      [2, 44],
    ].forEach(([n, o], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 52, o);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, SH.buf);
    gl.bufferData(gl.ARRAY_BUFFER, SH.a, gl.DYNAMIC_DRAW);
    [
      [4, 0],
      [1, 16],
    ].forEach(([n, o], i) => {
      gl.enableVertexAttribArray(4 + i);
      gl.vertexAttribPointer(4 + i, n, gl.FLOAT, false, 20, o);
    });
    gl.bindVertexArray(ev);
  }
  function nvDraw() {
    if (!NV.u) return;
    if (NV.want) {
      NV.want = 0;
      const w = Math.max(8, W >> 1),
        h = Math.max(8, H >> 1);
      if (!NV.shot || NV.shot.w !== w || NV.shot.h !== h) {
        if (NV.shot) kill(NV.shot);
        NV.shot = target(w, h);
      }
      gl.disable(gl.BLEND);
      into(NV.shot);
      use(PG.down);
      tex("uS", RS.t, 0);
      f2("uD", [0, 0]);
      f1("uF", 0);
      tri();
      into(RS);
      gl.enable(gl.BLEND);
    }
    const x = NV.u - NVT.bang;
    if (x <= 0 || !NV.shot) return;
    const c = cen3(),
      k = 4.2 / (4.2 - c[2]);
    shardLoad();
    gl.bindVertexArray(NV.vb);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(NV.P);
    tex("uS", NV.shot.t, 0);
    f2("uVw", [VW, VH]);
    f2("uNc", [c[0] * k, c[1] * k]);
    f1("uX", x);
    f1(
      "uZ",
      NV.end ? Math.pow(ss(NVT.seed - 0.25, NVT.seed + 0.95, NV.u), 1.9) : ss(NVT.seed - 0.4, NVT.born + 1.2, NV.u),
    );
    f1("uT", S.t);
    f1("uRz", NV.end ? zR() : 0);
    tex("uHd", NV.hd, 2);
    tex("uAt", SH.t ? SH.t.t : NV.shot.t, 3);
    base.U["uWc[0]"] &&
      gl.uniform4fv(base.U["uWc[0]"], [].concat(...[1, 2, 3, 4, 5, 6].map((i) => [...AGES[i].rgb, 1])));
    f1("uAs", PHONE ? 176 / 240 : 1.5);
    f2("uHn", [13, MY.some((h) => h[4] > 0) ? 1 : 0]);
    gl.drawArrays(gl.TRIANGLES, 0, NV.n);
    gl.bindVertexArray(ev);
    gl.blendFunc(gl.ONE, gl.ONE);
  }
  const BT = 60 / 140,
    HOME = 26;
  const SHOTS = [
      [4.5, 0, 2, 23, [0, 0, -0.5, 2.3, 0, 0], [0, 0, 0.35, 1.15, 0, 0]],
      [7.5, 1, 40, 47, [0.72, -0.3, 0.45, 1.45, -3.0, 1.4], [0.36, -0.1, -0.15, 0.6, -1.4, 0.3]],
      [10.5, 3, 121, 131, [-1.45, 0.05, 1.25, 1.15, 5.2, 0.2], [-0.1, 0, 0.1, 1.0, 0.2, 0]],
      [13.5, 4, 168, 184, [0.2, 1.05, 0, 1.7, 0, -1.2], [-0.2, 0.35, 0.7, 1.35, 0, -0.3]],
      [15.5, 6, 230, 252, [1.15, 0.05, -1.35, 1.25, -0.9, -0.9], [0.12, 0.0, 0.15, 1.5, 0, -1.5]],
      [18.5, 7, 300, 288, [3.14, 0.1, 0.2, 0.55, 0, 0], [3.14, -0.05, -0.35, 2.4, 0, 0]],
    ],
    LAST = 20.5,
    BACKTO = 23.5,
    CUTS = SHOTS.map((s) => s[0]);
  const OP = {
    m: CAP && !QS.has("film") ? 2 : 0,
    t: 0,
    n: null,
    load: 0,
    ready: 0,
    buf: null,
    src: null,
    g: null,
    t0: 0,
    nud: 0,
    ti: CAP ? 9 : 0,
  };
  ROOT.classList.toggle("gate", OP.m < 2);
  OP.fetch = () =>
    env
      .score()
      .then(async (u) => {
        const c = new (window.OfflineAudioContext || webkitOfflineAudioContext)(2, 44100, 44100);
        const b = await new Promise((y, n) => {
          const q = c.decodeAudioData(u, y, n);
          q && q.catch && q.catch(n);
        });
        const d = b.getChannelData(0);
        OP.lead = -env.scoreCut;
        OP.buf = b;
      })
      .catch(() => {});

  const calmTo = (k) => {
    if (S.cf) return;
    S.cf = 1;
    env.fade(
      () => {
        if (NV.u) return;
        S.tour = 0;
        S.off = 0;
        map3(0);
        S.map = S.me = 0;
        S.fo = S.foT = 0;
        S.hf = 0;
        S.dz = 0;
        S.tilt = S.tl = 0.34;
        S.T = S.home = S.p = k;
        S.jump = null;
        S.v = 0;
        S.cur = -1;
      },
      () => {
        S.cf = 0;
      },
    );
  };
  function setOff() {
    if (!S.tour) return;
    if (CALM) {
      calmTo(Math.round(S.p));
      return;
    }
    S.tour = 0;
    S.off = 0.75;
    S.foT = 1;
    for (const m of DM) {
      m.L = null;
      m.fly = 0;
    }
    S.dzT = 0;
    S.T = S.home = S.jump = Math.round(S.p / NA) * NA + 1;
    idle = 9;
    Snd.thud(0.6);
  }

  function back(b) {
    const u = cl((b - LAST) / (BACKTO - LAST));
    return mix(322, 3, u * u * (3 - 2 * u) * 0.5 + Math.pow(u, 2.2) * 0.5);
  }
  const look = (y, p) => {
    const cy = Math.cos(y),
      sy = Math.sin(y),
      cp = Math.cos(p),
      sp = Math.sin(p);
    return [cy, 0, -sy, sy * sp * -1, cp, -cy * sp, sy * cp, sp, cy * cp];
  };

  const DARKPASS = new Set([11, 10, 19]);
  function cloud(id, o, m, sc, ga, sd, th, gb) {
    const n = { ia: 0, ib: 0, a: id, b: id, x: 0, d: 1 };
    common(n);
    pair(n);
    f1("uSim", 0);
    f1("uE", 0);
    f1("uVl", 0);
    f1("uLn", 0);
    f1("uMS", sc);
    f3("uMO", o);
    m3("uCm", m);
    f1("uGb", gb);
    f1("uTh", th);
    gl.uniform1i(base.U.uStr, sd);
    if (DARKPASS.has(id) && o[2] > -9) {
      f1("uOc", 1);
      gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.drawArrays(gl.POINTS, 0, (NP / sd) | 0);
    }
    f1("uOc", 0);
    gl.blendFunc(gl.ONE, gl.ONE);
    f1("uGa", ga);
    gl.drawArrays(gl.POINTS, 0, (NP / sd) | 0);
  }
  const BACK = [13, 11, 9, 8, 16, 7, 5];
  function fallIn(v, far, ps, ga, ex = 1, no = 0) {
    gl.enable(gl.BLEND);
    use(PG.pts);
    f1("uH", H);
    f1("uPx", ps * 1.25);
    BACK.forEach((id, j) => {
      const x = v(j);
      if (x <= 0 || x >= 1 || id === no) return;
      const a = j * 2.4 + 0.6 + Math.pow(x, 1.6) * 7.5,
        R = (1.75 + 0.25 * (j & 1)) * Math.pow(1 - x, 0.85) + 0.02,
        z = mix(4.6, 4.2 - far, 1 - Math.pow(1 - x, 1.7)),
        sc = 0.8 * Math.pow(1 - x, 0.62) + 0.02,
        t = a * 0.7 + x * 3,
        c = Math.cos(t),
        s = Math.sin(t);
      cloud(
        id,
        [Math.cos(a) * R, Math.sin(a) * R * 0.72, z],
        [c, 0, -s, 0, 1, 0, s, 0, c],
        sc,
        ga * ex * (id === 11 ? 2.4 : id === 5 ? 0.8 : 1.7) * ss(0, 0.24, x) * (1 - ss(0.8, 1, x)),
        5,
        1,
        id === 6 || id === 13 || id === 7 ? 0 : 1.4,
      );
    });
    f1("uGb", 0);
    f1("uTh", 0);
  }

  function finale() {
    pulse(0, 0, 1);
    S.pw = 3;
    S.fl = Math.max(S.fl, 0.1);
    const C = Snd.C;
    if (OP.buf && C && Snd.on) {
      if (!OP.g) {
        OP.g = C.createGain();
        OP.g.connect(C.destination);
        OP.g.connect(Snd.an);
      }
      OP.g.gain.cancelScheduledValues(0);
      OP.g.gain.setValueAtTime(0.85 * Snd.vol, C.currentTime);
      OP.src = C.createBufferSource();
      OP.src.buffer = OP.buf;
      OP.src.connect(OP.g);
      OP.src.start(0, OP.lead + HOME * BT - 0.03);
    } else Snd.thud(1);
  }
  const held = () => OP.m === 0 && !SOFT && !CAP;
  function gate() {
    S.in = 0;
    if (OP.ready || OP.load < 1 || !(OP.buf || S.t > 6)) return;
    if (!CAP && !SOFT) {
      if (!OP.fence) {
        S.in = 0.8;
        draw();
        S.in = 0;
        draw();
        OP.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        return;
      }
      if (gl.clientWaitSync(OP.fence, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(OP.fence);
    }
    OP.ready = 1;
    MK("ENTER");
    ROOT.classList.add("ask");
    if (OP.want) reveal();
  }

  const ZERO = prog(
    FSV,
    HD +
      `in vec2 uv;out vec4 O;uniform vec2 uVw,uC,uMo;uniform float uR,uK,uAl,uHd,uW,uTw,uHv,uLv;uniform vec4 uCo[7];uniform float uCh;uniform vec4 uTX,uWv[16];uniform vec3 uTZ;uniform vec2 uPl;
float wv(int i){i=i&63;return uWv[i>>2][i&3];}
void main(){vec2 q=(uv*2.-1.)*uVw-uC;
  {float D=uTZ.z*uR;vec2 a=uTX.xy+q*uTZ.x/D,b=uTX.zw+q*uTZ.y/D;q=vec2(q.x*b.y-b.x*q.y,a.x*q.y-q.x*a.y)/(a.x*b.y-b.x*a.y);}
  float r=length(q),px=fwidth(r)*1.1;if(abs(r-uR)>uR*.95){float g=exp(-pow(max(0.,abs(r-uR)-uR*.2)/uR*3.4,2.));O=vec4(uCo[0].rgb*g*(.035+.10*uCh)*uAl*uK,1.);if(g<.02)O=vec4(0.);return;}
  float A=atan(q.x,q.y);vec2 m=q-uMo;float near=exp(-dot(m,m)*9.)*uHv;vec3 c=vec3(0.);if(uCh>0.)near=max(near,uCh);
  float a0=fract((A-uHd)/6.2831853+1.);
  vec2 er=q/max(r,1e-4),nn=vec2(-uTZ.x,-uTZ.y)/max(.3,uTX.x*uTX.w-uTX.y*uTX.z);
  float zp=(uTZ.x*q.x+uTZ.y*q.y)/uR,sl=dot(er,nn),wq=0.;{float g=fract(A/6.2831853+1.)*64.,i=floor(g),f=g-i,f2=f*f,f3=f2*f;int n=int(i);wq=(wv(n-1)*(1.-3.*f+3.*f2-f3)+wv(n)*(4.-6.*f2+3.*f3)+wv(n+1)*(1.+3.*f+3.*f2-3.*f3)+wv(n+2)*f3)/6.;}
  float pa=fract((A-uPl.x)/6.2831853+1.);
  for(int i=0;i<21;i++){float u=float(i)/20.,ph=u*4.4,tw=uTw;
    float w=sin(A*3.+uT*.55+ph)*(.047+.02*uLv)+sin(A*2.-uT*.40-ph)*(.042+.014*uLv)+sin(A*5.-uT*.8+ph*2.)*.030*tw+sin(A-uT*.7+ph*3.)*.20*tw;
    float R_=uR*(1.+(u-.5)*(.17+.42*tw)+w)+(near*.10*uR*(u-.5)*2.)+dot(normalize(q),m)*near*.18+wq*uR*(.45+1.35*u);float hz=(sin(A*2.+uT*.31+ph*1.25)*.62+sin(A*3.-uT*.23+ph*2.)*.38)*uR*.21;R_+=hz*sl;float dz=clamp(zp*1.1+hz/uR*2.1,-1.,1.),nrz=.90+.42*dz;
    float d=abs(r-R_);vec4 wc=uCo[1+int(u*5.99)];float lw=px*uW*(.8+.9*wc.a)*(.86+.36*dz),l=exp(-d*d/(lw*lw))*(.6+.6*wc.a)+(.045+.05*wc.a+.12*uCh)*exp(-d*22./uR);
    float k=clamp(uK*1.32-u*.26,0.,1.05);float on=smoothstep(k,k-.05,1.-a0)*(uK<1.?mix(smoothstep(0.,.03+.10*u,1.-a0),1.,smoothstep(.72,.90,uK)):1.),tip=exp(-pow((1.-a0-k)*34.,2.))*step(k,1.02);
    vec3 L=pow(wc.rgb,vec3(2.3))*1.35+.02,tail=mix(L,vec3(.36,.42,1.),.34);
    float hq=smoothstep(.60,.93,a0)*mix(1.,smoothstep(1.,.93,a0),smoothstep(.72,.90,uK));vec3 e=mix(tail*.75,L*1.15,.5-.5*cos(a0*6.2831853));e=mix(e,mix(L,vec3(1.5,1.28,1.0),.5)*1.9,hq*.8);
    float pt=fract(pa+u*.05),pg=(exp(-pow((1.-pt)*7.,1.6))+exp(-pt*60.))*uPl.y;c+=l*(e*on*nrz*(1.+.75*pg+min(1.6,abs(wq)*13.))+mix(L,vec3(1.5,1.3,1.05),.6)*pg*.42+vec3(1.6,1.3,1.)*tip*1.5);}
  float dh=min(a0,1.-a0+.0);dh=abs(a0-.93);float hd=exp(-dh*dh*900.-pow((r-uR)/uR*5.,2.));c+=vec3(1.,.82,.58)*hd*.55*uK;
  O=vec4(c*uAl*.231*(1.+.8*near),1.);}`,
  );
  const ZR = { cz: 0, go: 0, k: 0, o: 0, tw: 0, lv: 0, ch: 0, w: 0, co: null };
  const INN = new Set();
  const zfK = (a) => {
    if (ZR.cz < 0.002) return 0;
    const s = 0.42 * (0.5 + 0.5 * Math.sin(a * 3 + Math.sin(a * 7) * 0.8) * 0.7 + 0.1 * Math.sin(a * 23));
    return ss(s, s + 0.52, ZR.cz);
  };
  function zFall(P, k, C, q) {
    if (!k) return P;
    const x = P[0] - C[0],
      y = P[1] - C[1],
      s = 1 - k * k * (1 - q),
      A = -k * k * 1.15,
      c = Math.cos(A) * s,
      d = Math.sin(A) * s;
    return [C[0] + x * c - y * d, C[1] + x * d + y * c, P[2]];
  }
  const beat = (t) => {
    const x = mod(t * 0.92, 1);
    return Math.exp(-Math.pow((x - 0.1) * 17, 2)) + 0.6 * Math.exp(-Math.pow((x - 0.32) * 15, 2));
  };
  const zR = () => Math.min(0.86, VW * 0.8);
  const ZL = {
    a: 0,
    w: 0,
    b: 0,
    g: 0,
    pa: 0,
    pl: 0,
    tx: 0,
    ty: 0,
    y: new Float32Array(64),
    v: new Float32Array(64),
    h: -1,
    s: 0,
    lt: 0,
    X: [1, 0, 0],
    Y: [0, 1, 0],
  };
  const zUn = (x, y) => {
    const D = 3.1 * zR(),
      a = [ZL.X[0] + (x * ZL.X[2]) / D, ZL.X[1] + (y * ZL.X[2]) / D],
      b = [ZL.Y[0] + (x * ZL.Y[2]) / D, ZL.Y[1] + (y * ZL.Y[2]) / D],
      d = a[0] * b[1] - b[0] * a[1];
    return [(x * b[1] - b[0] * y) / d, (a[0] * y - x * a[1]) / d];
  };
  const onZero = () => {
    if (ZR.o < 0.9 || ZR.k < 0.97 || ZL.a < 0.3) return false;
    const p = zUn(S.sx * VW, S.sy * VH),
      R = zR();
    return Math.abs(Math.hypot(p[0], p[1]) - R) < R * 0.22;
  };
  function zLive(dt) {
    const on = ZR.o > 0.9 && ZR.k > 0.97 && (NV.end ? NV.u - NVT.seed > 3.6 : ZR.cz > 0.9) && !ZR.h && ZR.ch < 0.02;
    ZL.a = ez(ZL.a, on ? 1 : 0, on ? 0.55 : 4, dt);
    if (ZL.a < 0.002 && !on) {
      ZL.a = ZL.w = 0;
      ZL.y.fill(0);
      ZL.v.fill(0);
      ZL.X = [1, 0, 0];
      ZL.Y = [0, 1, 0];
      ZL.b = ZL.pl = 0;
      return;
    }
    ZL.w += dt;
    const e = ZL.a * ZL.a * (3 - 2 * ZL.a),
      q = CALM ? 0.3 : 1;
    ZL.tx = ez(ZL.tx, S.sx * S.e, 1.2, dt);
    ZL.ty = ez(ZL.ty, S.sy * S.e, 1.2, dt);
    const t = ZL.w,
      px_ = e * q * (0.44 * Math.sin(t * 0.29 + 0.2) + 0.1 * Math.sin(t * 0.71) - 0.16 * ZL.ty),
      py = e * q * (0.5 * Math.sin(t * 0.21 + 1.1) * ss(0, 6, t) + 0.12 * Math.sin(t * 0.53) + 0.16 * ZL.tx),
      cx = Math.cos(px_),
      sx = Math.sin(px_),
      cy = Math.cos(py),
      sy = Math.sin(py);
    ZL.X = [cy, 0, -sy];
    ZL.Y = [sx * sy, cx, sx * cy];
    const T = 6.4,
      x = mod(ZL.w, T) / T,
      n = Math.floor(ZL.w / T);
    ZL.b = e * q * (x < 0.52 ? ss(0, 0.52, x) : 1 - Math.pow(ss(0.56, 1, x), 0.8));
    if (n + (x > 0.56 ? 1 : 0) !== ZL.g) {
      ZL.g = n + (x > 0.56 ? 1 : 0);
      if (x > 0.56) {
        ZL.pt = 0;
        ZL.pa = (n * 2.4) % TAU;
      }
    }
    if (ZL.pt != null) {
      ZL.pt += dt;
      const u = ZL.pt / 3.1;
      ZL.pl = u < 1 ? e * (CALM ? 0.4 : 1) * ss(0, 0.14, u) * ss(1, 0.62, u) : 0;
      ZL.pp = ZL.pa + TAU * 1.05 * (u * (1.35 - 0.35 * u));
    }
    const P = zUn(S.sx * VW, S.sy * VH),
      R = zR(),
      r = Math.hypot(P[0], P[1]) / R - 1,
      A = mod(Math.atan2(P[0], P[1]) / TAU, 1) * 64,
      sg = Math.sign(r) || 1,
      near = S.touch && on && Math.abs(r) < 0.3;
    const let_ = (k) => {
      ZL.h = -1;
      if (S.t - ZL.lt > 0.09) {
        ZL.lt = S.t;
        const i = ((Math.round(A) * 7) % Math.min(10, Snd.SC.length)) | 0;
        Snd.pluck(Snd.SC[i] - 12, 0.1 + 0.1 * Math.min(1, k), cl(S.sx * 0.8, -1, 1), 0.55);
      }
    };
    if (!near) {
      if (ZL.h >= 0) let_(Math.abs(ZL.y[Math.round(A) & 63]) * 8);
      ZL.s = 0;
    } else {
      if (ZL.h < 0 && ZL.s && sg !== ZL.s) ZL.h = A;
      if (ZL.h >= 0) {
        const pull = cl(r, -0.15, 0.15);
        for (let i = -9; i <= 9; i++) {
          const k = (Math.round(A) + i) & 63,
            w = Math.pow(Math.cos(((i / 10) * Math.PI) / 2), 2);
          ZL.y[k] = mix(ZL.y[k], pull * w, 0.5 * w);
          ZL.v[k] *= 1 - 0.8 * w;
        }
        if (Math.abs(r) > 0.15) let_(1);
      }
      ZL.s = sg;
    }
    const N = 4,
      h = Math.min(dt, 0.034) / N;
    for (let s = 0; s < N; s++) {
      const y = ZL.y,
        v = ZL.v;
      for (let i = 0; i < 64; i++) {
        const a = (i + 1) & 63,
          b = (i + 63) & 63;
        v[i] += (1500 * (y[a] + y[b] - 2 * y[i]) - 70 * y[i] + 5 * (v[a] + v[b] - 2 * v[i]) - 1.15 * v[i]) * h;
      }
      for (let i = 0; i < 64; i++) y[i] = cl(y[i] + v[i] * h, -0.2, 0.2);
    }
  }
  function zeroStep(dt) {
    zLive(dt);
    if (S.F > 0.6 && S.map < 0.1) INN.add(mod(Math.round(S.p), NA));
    const p = S.p,
      n = Math.round(p),
      at0 = mod(n, NA) === 0,
      x = Math.abs(p - n);
    if (
      !S.zd &&
      at0 &&
      x < 0.01 &&
      S.map < 0.05 &&
      !S.m3 &&
      !S.drag &&
      !S.fling &&
      !NV.u &&
      !NV.end &&
      S.F === 0 &&
      OP.m === 2 &&
      S.seen.has(NA - 1)
    ) {
      S.zd = 1;
      S.full = S.full || 0.001;
      S.cur = 0;
      light();
      finale();
      S.her = 0;
      LS[4] = 9;
      ZR.k = 0;
      ZR.o = 0;
      ZR.tw = 0.8;
      zeroCol();
    }
    if (NV.end && NV.u >= NVT.seed - 0.25) {
      const u = NV.u - NVT.seed;
      const zk = Math.pow(ss(NVT.seed - 0.25, NVT.seed + 0.95, NV.u), 1.9);
      ZR.k = cl(ss(0.12, 1, zk));
      ZR.o = ss(0.05, 0.55, zk);
      ZR.tw = Math.pow(1 - cl((u - 0.3) / 3.6), 2);
      S.zd = 1;
    } else if (S.zd && at0 && S.map < 0.5 && !NV.u) {
      ZR.k = Math.min(1, ez(ZR.k, 1.02, 2.2, dt));
      ZR.o = ez(ZR.o, (1 - ss(0.02, 0.34, x)) * (1 - ss(0.02, 0.4, S.map)), 7, dt);
      ZR.tw = ez(ZR.tw, ss(0.02, 0.4, x) * 0.8, 4, dt);
    } else {
      ZR.o = ez(ZR.o, 0, 8, dt);
      if (ZR.o < 0.004) {
        ZR.o = 0;
        ZR.k = 0;
      }
    }
    {
      const v = !!(NV.end && NV.u > NVT.bang && NV.u < NVT.end),
        B = ROOT;
      if (v !== B.classList.contains("void")) {
        B.classList.toggle("void", v);
        if (!v) {
          B.classList.add("back");
          clearTimeout(ZR.bt);
          ZR.bt = setTimeout(() => B.classList.remove("back"), 2400);
        }
      }
    }
    if (NV.end && NV.u >= NVT.seed) ZR.cz = ss(-0.1, 0.95, NV.u - NVT.seed);
    else
      ZR.cz = ez(
        ZR.cz,
        S.zd && at0 && ZR.o > 0.01
          ? (1 - ss(0.03, 0.62, x)) * (1 - ss(0.02, 0.4, S.map))
          : lastStar() && !S.dn
            ? zLean(LS[3]) * (CALM ? 0.4 : 1)
            : 0,
        lastStar() ? 1.8 : 5,
        dt,
      );
    {
      const h =
        (ZR.o > 0.9 &&
          ZR.k > 0.97 &&
          !NV.end &&
          S.dn &&
          tid != null &&
          moved <= 10 &&
          S.map < 0.05 &&
          S.t - S.dn > 0.12) ||
        (ZR.go && ZR.o > 0.9 && S.map < 0.05 && at0 && !NV.end);
      if (ZR.go && !h) ZR.go = 0;
      if (ZR.want && onEnd()) {
        ZR.want = 0;
        ZR.go = 1;
      }
      if (h && !ZR.h) Snd.air(90, 1500, 2, 0);
      ZR.h = h ? 1 : 0;
      ZR.ch = cl(ZR.ch + (h ? dt / 1.25 : -dt * 1.6));
      if (ZR.ch >= 1) env.onEnter(WD[wid(mod(OP.last || 1, NA))].id);
    }
    if (ZR.o) {
      ZR.w += 1;
      {
        const c = ZR.ch * ZR.ch * (3 - 2 * ZR.ch);
        ZR.a = (ZR.a || 0) + (0.62 + 8 * c) * dt;
      }
      {
        const b = mod(S.t * 0.92, 1);
        if (ZR.k > 0.97 && at0 && b >= 0.08 !== (ZR.b1 || false)) {
          ZR.b1 = b >= 0.08;
          if (ZR.b1 && Snd.on) Snd.thud(0.1 + 0.12 * ZR.ch);
        }
      }
      let l = 0;
      const a = Snd.an;
      if (a && Snd.on) {
        ZR.b = ZR.b || new Uint8Array(a.frequencyBinCount);
        a.getByteFrequencyData(ZR.b);
        for (let i = 1; i < 9; i++) l += ZR.b[i] / 2040;
      }
      ZR.lv = ez(ZR.lv, l, 7, dt);
    }
  }
  function zeroDraw() {
    if (ZR.o < 0.004) return;
    const c = cen3(),
      k = 4.2 / (4.2 - c[2]),
      x = mod(S.p + NA / 2, NA) - NA / 2;
    use(ZERO);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    f2("uVw", [VW, VH]);
    const ht = ZR.hit != null ? S.t - ZR.hit : 9,
      wb = ht < 3.2 ? Math.exp(-2.3 * ht) * (CALM ? 0.35 : 1) : 0,
      wr = wb * 0.16 * Math.sin(ht * 19),
      wx = wb * 0.045 * Math.sin(ht * 13 + 1),
      wy = wb * 0.035 * Math.cos(ht * 11);
    f2("uC", [c[0] * k + wx, c[1] * k + wy]);
    const ch = ZR.ch * ZR.ch * (3 - 2 * ZR.ch),
      bt = ZR.k > 0.97 ? beat(S.t) * (CALM ? 0.4 : 1) : 0;
    f1(
      "uR",
      zR() *
        (1 + Math.abs(x) * 2.2) *
        (1 + (0.026 - 0.014 * ZL.a) * bt) *
        (1 + 0.075 * ZL.b) *
        (1 - 0.55 * ch) *
        (1 + wr) *
        (1 - (ZR.sq || 0)),
    );
    f1(
      "uCh",
      Math.min(
        1,
        ch + 0.8 * (ZR.sq || 0) + 0.1 * bt + 0.3 * Math.exp(-Math.pow((ZR.cz - 0.86) * 7, 2)) * (ZR.cz < 0.995 ? 1 : 0),
      ),
    );
    f1("uK", ZR.k);
    f1("uAl", ZR.o);
    f1("uT", S.t);
    f1("uTw", ZR.tw + ch * 0.55 + wb * 1.4 + 0.55 * (ZR.sq || 0));
    f1("uHd", (ZR.a || 0) + ZR.tw * 5);
    f1("uW", PHONE ? 1.15 : 1);
    {
      const g = zUn(S.cx - c[0] * k, S.cy - c[1] * k);
      f2("uMo", g);
    }
    f4("uTX", [ZL.X[0], ZL.X[1], ZL.Y[0], ZL.Y[1]]);
    f3("uTZ", [ZL.X[2], ZL.Y[2], 3.1]);
    f2("uPl", [ZL.pp || 0, ZL.pl]);
    base.U["uWv[0]"] && gl.uniform4fv(base.U["uWv[0]"], ZL.y);
    f1("uHv", S.e * (1 - 0.5 * ZL.a));
    f1("uLv", ZR.lv * (CALM ? 0.4 : 1));
    base.U["uCo[0]"] && gl.uniform4fv(base.U["uCo[0]"], ZR.co || [1, 0.74, 0.44, 1]);
    tri();
  }
  const zeroCol = () => {
    ZR.co = [1, 0.74, 0.44, 1].concat(
      ...Array.from({ length: 6 }, (_, i) => [...AGES[i + 1].rgb, INN.has(i + 1) ? 1 : S.seen.has(i + 1) ? 0.8 : 0.6]),
    );
  };
  function again() {
    ZR.ch = 0;
    ZR.go = 0;
    S.dn = 0;
    tid = null;
    S.pf = 0;
    S.pw = 3;
    S.fl = 0.4;
    pulse(0, 0, 1);
    Snd.thud(1);
    [0, 4, 7].forEach((q, i) => Snd.bell(Snd.SC[q] - 12, 0.1, (i - 1) * 0.6, 0));
    S.seen = new Set([0]);
    INN.clear();
    LIT.fill(0);
    S.again = 1;
    go(1);
  }
  const zLean = (t) => {
    const u = Math.max(0, t - 0.6),
      ph = u * 0.95 + 0.35 * Math.sin(u * 0.41) + 0.18 * Math.sin(u * 1.13),
      b = Math.pow(0.5 - 0.5 * Math.cos(ph), 1.7);
    return (0.12 + 0.2 * ss(0, 6, u)) * b * (1 + 0.12 * Math.sin(u * 0.29));
  };
  const lastStar = () =>
    mod(Math.round(S.p), NA) === NA - 1 &&
    S.p === Math.round(S.p) &&
    !S.m3 &&
    S.map < 0.02 &&
    LS[3] > 0.6 &&
    S.F < 0.05 &&
    !NV.u &&
    !NV.end &&
    NV.P &&
    OP.m === 2;
  function endGo() {
    if (CALM) {
      S.seen.add(NA - 1);
      calmTo(endK() + 1);
      return;
    }
    NV.end = 1;
    NV.b = 0.5;
    NV.q = 0;
    S.T = S.home = S.p;
    S.jump = null;
    S.tour = 0;
    S.gr = -1;
    S.drag = 0;
    map3(1, 1);
    S.tiltT = 0.42;
    Snd.thud(0.5);
  }
  function endOff() {
    NV.end = 0;
    NV.b = 0;
    NV.guard = 0.5;
    map3(0);
    S.tiltT = 0.34;
  }
  const endK = () => NA * Math.floor(S.p / NA + 1e-6) + NA - 1,
    endAt = () => OP.m === 2 && NV.P && !S.m3 && !NV.u && !NV.end && S.p <= endK() + 0.02,
    endNow = () => endAt() && Math.abs(S.p - endK()) < 0.02 && LS[3] > 0.4 && S.F < 0.05 && S.map < 0.05;
  const onEnd = () => S.zd && ZR.o > 0.9 && ZR.k > 0.97 && !NV.end && S.map < 0.05 && mod(Math.round(S.p), NA) === 0;
  const nvPush = (d) => {
    if (d > 0 && (NV.end ? ZR.o > 0.9 && ZR.k > 0.97 : onEnd())) ZR.want = 1;
    if (NV.end) NV.b = cl(NV.b + d * 1.7, -1.1, 1.3);
    else if (!(S.t - (NV.dn || 0) > 3)) NV.guard = Math.max(NV.guard, 0.32);
  };
  function endPush(d) {
    if (NV.end || NV.guard > 0) {
      nvPush(d);
      return true;
    }
    if (d > 0 && onEnd()) {
      NV.q = (NV.q || 0) + d;
      if (NV.q > 0.24) ZR.go = 1;
      return true;
    }
    if (d > 0 && (lastStar() || endNow())) {
      NV.q = (NV.q || 0) + d;
      if (NV.q > 0.24) {
        S.p = endK();
        endGo();
      }
      return true;
    }
    NV.q = 0;
    if (d > 0 && endAt() && S.T + d >= endK()) {
      S.T = endK();
      idle = 0;
      return true;
    }
    return false;
  }
  const OT = Array.from({ length: 4 }, () => [0, 0, 0, 1, 0]);

  const RV = { on: 0, u: 0, v: -1, du: 0, b: 0, wq: 0, fr: 0, k: [] },
    RVI = 0.5,
    rvAt = (i) => 0.1 + 0.15 * (i - 1),
    RVT = 1.4,
    RVE = 2.7;
  function begin(wheel) {
    if (OP.m !== 0 || (OP.want && !OP.ready)) return;
    started = true;
    if (!wheel) RV.ok = 1;
    snd(true);
    Snd.hush(1, 0.05);
    if (!OP.ready) {
      OP.want = 1;
      ROOT.classList.add("want");
      return;
    }
    reveal();
  }
  function reveal() {
    if (OP.m !== 0) return;
    const B = ROOT.classList,
      pt = $("pt");
    OP.m = 2;
    OP.ti = 9;
    OP.n = null;
    S.p = S.T = S.home = 1;
    S.v = 0;
    S.born = 1;
    S.cur = -1;
    S.in = 1;
    S.zu = S.zt = 0;
    S.vz = 1;
    S.bk = 0;
    S.vx = S.vy = 0;
    S.act = 0;
    S.fl = 0;
    LS.fill(0);
    LS[4] = 9;
    CU.fill(0);
    S.seen.clear();
    S.seen.add(0);
    light();
    calm();
    map3(1);
    S.foT = S.fo = 0;
    S.map = 1;
    S.me = 1;
    S.tour = 1;
    S.dz = S.dzT = 0;
    S.tilt = S.tiltT = 0.34;
    S.tt = RV.ok ? -1.5 : -2.2;
    DU.fl = 0;
    DU.nx = 9;
    B.remove("gate", "ask", "want");
    if (CALM) {
      pt.classList.add("gone");
      B.add("on");
      Snd.hush(0, 1);
      S.tt = 0;
      return;
    }
    RV.on = 1;
    RV.u = 0;
    RV.v = -RVI;
    RV.b = 0;
    RV.k = [];
    wayStep(0);
    S.tl = S.tilt;
    S.tz = -(A < 0.95 ? 9.5 : 5.6) * top3();
    const P = px(cen3());
    pt.style.transition = "translate .5s cubic-bezier(.6,0,.9,.35)";
    pt.style.translate = `${P[0] - innerWidth / 2}px ${P[1] - innerHeight * 0.46}px`;
    pt.classList.add("in");
    const C = Snd.C;
    if (OP.buf && C && RV.ok) {
      const t = C.currentTime + 0.03,
        g = (OP.g = C.createGain());
      g.gain.value = 0.95 * Snd.vol;
      g.connect(C.destination);
      g.connect(Snd.an);
      const a = C.createBufferSource(),
        e = C.createGain();
      a.buffer = OP.buf;
      a.connect(e);
      e.connect(g);
      const L = RVI - 0.03;
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(1, t + 0.12);
      e.gain.setValueAtTime(1, t + L - 0.02);
      e.gain.linearRampToValueAtTime(0, t + L);
      a.start(t, OP.lead + 23.6 * BT - L);
      a.stop(t + L + 0.01);
      OP.src = C.createBufferSource();
      OP.src.buffer = OP.buf;
      OP.src.connect(g);
      OP.src.start(t + L, OP.lead + HOME * BT);
    }
  }
  function rvBurst() {
    const P = (c) => c.map((x) => Math.pow(x, 1.7) * 1.5);
    DU.bu.length = 0;
    DU.bu.push({
      t: 0,
      s: 41,
      d: 3.0,
      p: PHONE ? 1.7 : 2.5,
      k: [3, 6, 1.25, 1.0, 1, 3, 1.05, 0.35, 2, 6, 1.0, 0.8],
      w: [0, 0.12, 0.05],
      m: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      a: [0, 1, 0, 0],
      c: [...P([1, 0.8, 0.55]), ...P(AGES[3].rgb), ...P(AGES[1].rgb)],
    });
  }
  const out3 = (x) => 1 - Math.pow(1 - cl(x), 3),
    io = (x) => {
      x = cl(x);
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2;
    };
  function wayStep(dt) {
    RV.u += dt * (S.tour ? 1 : 2.6);
    const v = (RV.v = RV.u - RVI);
    NV.hs = v <= 0 ? 0 : Math.min(1, 0.02 + out3(v / 1.15) * 1.08 - 0.1 * ss(0.5, 1.7, v));
    RV.du = v <= 0 ? 1 : Math.pow(1 - cl(v / 2.0), 1.7);
    if (S.tour) {
      S.tilt = S.tiltT = mix(1.42, 0.34, io((v - 0.15) / 2.15));
      S.dz = S.dzT = mix(2.2, 0, out3((v - 0.05) / 2.5));
      S.p = S.T = S.home = 1 + 0.42 * (1 - io(v / 2.5));
    }
    if (v >= 0 && RV.b < 1) {
      RV.b = 1;
      $("pt").classList.add("gone");
      S.pw = 3;
      DU.fl = 2.6;
      rvBurst();
      Snd.hush(0, 4);
      if (!OP.buf || !RV.ok) Snd.thud(1);
    }
    if (v >= 1.35 && RV.b < 2) {
      RV.b = 2;
      wave(0, 0, 0.8);
    }
    if (v >= 1.7 && RV.b < 3) {
      RV.b = 3;
      ROOT.classList.add("on");
    }
    if (v >= RVE || (!S.m3 && S.map < 0.3)) {
      RV.on = 0;
      NV.hs = 1;
      NV.k = [];
      if (S.tour) {
        S.dz = S.dzT = 0;
        S.p = S.T = S.home = 1;
      }
      for (const m of DM) {
        m.gr = 1;
        m.sm = 0;
      }
      ROOT.classList.add("on");
    }
  }
  function wayRing(dt) {
    const c = cen3(),
      v = RV.v;
    for (let i = 1; i < NA; i++) {
      const m = DM[i],
        k = Math.pow(1 - cl((v - rvAt(i)) / RVT), 2.1),
        w = RV.k[i] ?? 1;
      RV.k[i] = NV.k[i] = k;
      if (k < 0.1 && w >= 0.1) Snd.bell(Snd.SC[i % 10] - (i & 1 ? 12 : 0), 0.1, Math.sin(i * 2.1) * 0.6, 0);
      if (k < 0.98 && w >= 0.98) DU.fl = Math.max(DU.fl, 0.45);
      m.vx = m.vy = m.vz = 0;
      m.h = ez(m.h, S.hm === i && v > 2 ? 1 : 0, 7, dt);
      m.gr = k >= 1 ? 0.001 : Math.max(0.001, 1 - Math.pow(k, 1.7));
      if (k > 0) {
        const q = world3(i),
          X = q[0] - c[0],
          Y = q[1] - c[1],
          d = Math.hypot(X, Y) || 1;
        m.sx = X / d;
        m.sy = Y / d;
      }
      m.sm = 1.1 * k * (1 - k * 0.4);
      m.sl = 0;
    }
  }

  const KEYS = (() => {
    const el = env.el("ky"),
      touch = () => PHONE || S.fing;
    let cur = "",
      want = "",
      t = 0;
    const down = new Set();
    const C = {
      L: ["←", "ArrowLeft"],
      R: ["→", "ArrowRight"],
      U: ["↑", "ArrowUp"],
      D: ["↓", "ArrowDown"],
      E: ["Enter", "Enter"],
      S: ["Shift", "Shift"],
      X: ["Esc", "Escape"],
    };
    const now_ = () => {
      if (OP.m < 2 || RV.on || OP.ti < 3.4 || touch() || S.trv || S.off > 0 || S.lk_ > 2.5 || WI.some((w) => w.go))
        return "";
      if (NV.end) return NV.u > 0.6 && NV.u < NVT.crush ? `U:${TXT.keys["go back"]}` : "";
      if (NV.u) return NV.u > 0.4 ? (NV.rev ? "" : `S:${TXT.keys["let go to reverse"]}`) : cur;
      const f = document.activeElement;
      if (f && f.closest && f.closest('[data-bh="el"]') && f.matches(":focus-visible"))
        return `LR:${TXT.keys["adjust"]}|E:${TXT.keys["on or off"]}`;
      if (S.m3) {
        if (S.map < 0.9) return "";
        if (E3.on) return S.ey > 0.97 ? `UD:${TXT.keys["drift"]}|S:${TXT.keys["faster"]}|X:${TXT.keys["leave"]}` : "";
        return S.tour
          ? `LR:${TXT.keys["turn"]}|E:${TXT.keys["begin"]}|S:${TXT.keys["collapse"]}`
          : `LR:${TXT.keys["turn"]}|UD:${TXT.keys["nearer"]}|E:${TXT.keys["go in"]}|S:${TXT.keys["collapse"]}`;
      }
      if (S.map > 0.05 || S.in < 1) return "";
      if (S.F > 0.3 || S.pf || S.lt > 0.1)
        return S.lt > 0.3 ? `S:${TXT.keys["let go to return"]}` : S.pf ? `S:${TXT.keys["light speed"]}` : "";
      if (Math.abs(S.p - Math.round(S.p)) > 0.02 || Math.abs(S.T - S.p) > 0.05)
        return cur && cur.includes(TXT.keys.travel) ? cur : "";
      const id = here().id;
      if (ZR.o > 0.9) return `L:${TXT.keys["go back"]}|E:${TXT.keys["begin again"]}`;
      return (
        `LR:${TXT.keys["travel"]}` + (INS[id] ? `|E:${TXT.keys["hold to go in"]}|S:${TXT.keys["light speed"]}` : "")
      );
    };
    const put = (s) => {
      el.innerHTML = s
        .split("|")
        .filter(Boolean)
        .map((p) => {
          const [k, w] = p.split(":");
          return "<span>" + [...k].map((c) => `<kbd data-k="${C[c][1]}">${C[c][0]}</kbd>`).join("") + w + "</span>";
        })
        .join("");
      lit_();
    };
    const lit_ = () =>
      el.querySelectorAll("kbd").forEach((k) => {
        k.classList.toggle("d", down.has(k.dataset.k));
        k.classList.toggle("n", k.dataset.k === "Shift" && !(S.m3 ? S.hd.fall : S.litk));
      });
    listen(
      window,
      "keydown",
      (e) => {
        down.add(e.key);
        lit_();
      },
      true,
    );
    listen(
      window,
      "keyup",
      (e) => {
        down.delete(e.key);
        lit_();
      },
      true,
    );
    listen(window, "blur", () => {
      down.clear();
      lit_();
    });
    return {
      step(dt) {
        if (S.lt > 0.6) S.litk = 1;
        const w = now_();
        if (w !== want) {
          want = w;
          t = cur ? 0.32 : 0;
          if (w !== cur) el.classList.remove("o");
        }
        if (t > 0) t -= dt;
        if (t <= 0 && (cur !== want || (want && !el.classList.contains("o")))) {
          if (cur !== want) {
            cur = want;
            if (cur) put(cur);
          }
          el.classList.toggle("o", !!cur);
        }
      },
      get on() {
        return !!cur;
      },
    };
  })();
  const SW = (() => {
    const MX = PHONE ? 90 : 170,
      B = [],
      buf = new Float32Array(MX * 5),
      gb = gl.createBuffer(),
      va = gl.createVertexArray();
    gl.bindVertexArray(va);
    gl.bindBuffer(gl.ARRAY_BUFFER, gb);
    gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    [
      [2, 0],
      [3, 8],
    ].forEach(([n, o], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 20, o);
    });
    gl.bindVertexArray(null);
    const P = prog(
      `#version 300 es
layout(location=0)in vec2 p;layout(location=1)in vec3 k;uniform vec2 uVw;uniform float uH;out vec4 vC;void main(){vec2 c=p/uVw;gl_Position=vec4(c,0.,1.);gl_PointSize=max(2.5,k.x/uVw.y*uH);vC=vec4(k,gl_PointSize);}`,
      `#version 300 es
precision highp float;in vec4 vC;out vec4 O;uniform sampler2D uS;uniform vec2 uRs;uniform float uIn;void main(){vec2 q=(gl_PointCoord*2.-1.)*vec2(1.,-1.);float px=2./vC.w,r=length(q);float ed=smoothstep(1.,1.-px*2.,r);if(ed<=0.)discard;float z=sqrt(max(0.,1.-r*r)),f=pow(1.-z,2.6);
 vec2 s=(gl_FragCoord.xy-q*vC.w*(.9+1.6*r*r))/uRs;vec3 b=texture(uS,clamp(s,.002,.998)).rgb;
 vec3 n=vec3(q,z);float hi=pow(max(0.,dot(n,normalize(vec3(-.42,.62,.66)))),60.),lo=pow(max(0.,dot(n,normalize(vec3(.40,-.66,.40)))),7.)*smoothstep(.45,.95,r);
 vec3 ir=.5+.5*cos(6.2832*(r*1.3+q.y*.35+vC.y)+vec3(0.,2.1,4.2));vec3 c=b*(.75+uIn*.3)+mix(vec3(.30,.78,.92),ir,.32)*f*.62*smoothstep(1.02,.90,r)+vec3(.9,1.,1.)*hi*1.15+vec3(.35,.80,.86)*lo*.34;
 float a=vC.z*ed;O=vec4(c*a,a*.86);}`,
    );
    const o = { x: 0, y: 0, w: 0, a: 0, wx: 0, wy: 0, B };
    let kick = 0,
      owe = 0,
      was = 0,
      snd = 0,
      sp = 0;
    const make = (x, y, r, d = 0) => {
      if (B.length >= MX) return;
      B.push({
        x,
        y,
        r,
        s: 0,
        vx: 0,
        vy: 0,
        h: Math.random() * TAU,
        t: 0,
        L: 2.4 + Math.random() * 3.2,
        d,
        k: 0.6 + 0.8 * Math.random(),
      });
    };
    const size = () => 0.0065 + 0.02 * Math.random() ** 2 + (Math.random() < 0.1 ? 0.03 + 0.03 * Math.random() : 0);
    function step(dt) {
      const id = here().id,
        sea = (id === 9 && S.F <= 0) || (S.iid === 9 && S.F > 0),
        ok = sea && S.map < 0.05 && S.in >= 1 && !NV.u && OP.m === 2,
        hold = ok && S.dn && S.wd < 0 && !S.drag && (moved <= 12 || S.F > 0 || S.pf);
      if (hold && !was) {
        kick = 0.75;
        o.x = S.sx * VW;
        o.y = S.sy * VH;
        Snd.bub(0.05, S.sx);
        for (let i = 0; i < 9; i++) make(o.x + gs() * 0.1, o.y + gs() * 0.1, size());
      }
      was = hold;
      kick = Math.max(0, kick - dt);
      const up = ok && (hold || kick > 0);
      o.w = ez(o.w, up ? 1 : 0, up ? 2.6 : ok ? 0.85 : 4, dt);
      if (o.w < 0.003) {
        o.w = 0;
        if (!B.length && !snd) return;
      }
      if (hold) {
        const u = S.F > 0.5,
          X = u ? S.ptx : S.sx * VW,
          Y = u ? S.pty : S.sy * VH;
        o.x = ez(o.x, X, 4, dt);
        o.y = ez(o.y, Y, 4, dt);
      }
      o.wx = o.x / S.vz + S.vx;
      o.wy = o.y / S.vz + S.vy;
      o.a += dt * (1.1 + 3.4 * o.w) * (CALM ? 0.35 : 1);
      if (up) {
        owe += dt * (PHONE ? 34 : 64) * (S.F > 0.5 ? 1.15 : o.w);
        while (owe > 1) {
          owe--;
          const a = Math.random() * TAU,
            q = 0.04 + 0.36 * Math.sqrt(Math.random());
          make(o.x + Math.cos(a) * q, o.y + Math.sin(a) * q - 0.04, size() * (S.F > 0.5 ? 0.55 : 1));
        }
      }
      sp -= dt;
      if (up && sp < 0) {
        sp = 0.1 + 0.26 * Math.random();
        Snd.bub(size(), cl(o.x / VW, -1, 1));
      }
      const sn = Math.round(o.w * 20) / 20;
      if (sn !== snd) {
        snd = sn;
        Snd.whirl(sn);
      }
      const past = S.F > 0.3 && S.iid === 9 ? S.fv * 0.055 * S.F : 0;
      for (let i = B.length - 1; i >= 0; i--) {
        const b = B[i];
        b.t += dt;
        const x = b.x - o.x,
          y = b.y - o.y,
          r2 = x * x + y * y,
          r = Math.sqrt(r2) + 0.001,
          e = o.w * Math.exp(-r2 * 1.5),
          sw = ((e * 2.1 * r) / (r2 + 0.045)) * 0.42;
        const tx = (-y / r) * sw - (x / r) * e * 0.26,
          ty =
            (x / r) * sw - (y / r) * e * 0.26 + (0.1 + 2.3 * Math.sqrt(b.r) * 0.42) * (1 - 0.72 * e) * (1 + b.t * 0.12);
        b.vx = ez(b.vx, tx + Math.sin(b.t * (5 + 4 * b.k) + b.h) * 0.075, 5, dt);
        b.vy = ez(b.vy, ty, 5, dt);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (past) {
          const g = Math.exp(past * b.k * dt);
          b.x = o.x + (b.x - o.x) * g;
          b.y = o.y + (b.y - o.y) * g;
          b.r *= g;
        }
        b.s = Math.min(1, b.s + dt * 5);
        if (b.t > b.L || b.y > VH + 0.15 || Math.abs(b.x) > VW + 0.3 || b.r > 0.34 || !sea) {
          b.d += dt * (sea ? 5 : 3);
          if (b.d > 1) {
            B[i] = B[B.length - 1];
            B.pop();
          }
        }
      }
    }
    function drawB() {
      if (!B.length) return;
      let n = 0;
      for (const b of B) {
        const wob = 1 + 0.05 * Math.sin(b.t * 9 + b.h);
        buf[n++] = b.x;
        buf[n++] = b.y;
        buf[n++] = b.r * 2 * b.s * wob * (1 + b.d * 0.35);
        buf[n++] = b.h;
        buf[n++] = b.s * (1 - b.d) * (1 - 0.75 * ss(0.1, 0.34, b.r));
      }
      gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, gb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n));
      into(RS);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      use(P);
      const un = S.F > 0.5;
      tex("uS", (un ? RIN : RBG).t, 0);
      f2("uVw", [VW, VH]);
      f1("uH", H / 2);
      f2("uRs", [W, H]);
      f1("uIn", un ? 1 : 0);
      gl.drawArrays(gl.POINTS, 0, n / 5);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(ev);
    }
    return Object.assign(o, { step, draw: drawB });
  })();
  MK("main");
  const PG = {
    sim: prog(FSV, SIM),
    bg: prog(FSV, BGX),
    pts: prog(PVS, PFS),
    down: prog(FSV, DOWN),
    up: prog(FSV, UPS),
    fin: prog(FSV, FINS),
    win: prog(FSV, WIN),
    bub: prog(FSV, BUB),
  };
  const ev = gl.createVertexArray();
  MK("prog");
  const $ = (i) => env.el(i),
    mod = (a, b) => ((a % b) + b) % b;
  const S = {
    p: 0,
    ey: 0,
    T: 0,
    home: 0,
    last: 0,
    v: 0,
    in: 0,
    t: 0,
    mx: 0.0,
    my: 0.0,
    sx: 0,
    sy: 0,
    e: 0,
    seen: new Set(),
    cell: 0,
    dw: 0,
    full: 0,
    jx: 0,
    jy: 0,
    jvx: 0,
    jvy: 0,
    cur: -1,
    fl: 0,
    born: 1,
    her: 0,
    map: 0,
    mapT: 0,
    tilt: 0.34,
    tiltT: 0.34,
    mvx: 0,
    mvy: 0,
    fs: 0,
    de: 0,
    dv: 0,
    rp: 0,
    touch: 0,
    ring: -1,
    drag: 0,
    wx: 0,
    wy: 0,
    wt: 0,
    tv: 0,
    tp: 0,
    zu: 0,
    zt: 0,
    vx: 0,
    vy: 0,
    vz: 1,
    be: 0,
    bd: 0,
    bm: 0,
    cx: 0,
    cy: 0,
    px: 0,
    py: 0,
    hw: -1,
    act: 0,
    plx: 0,
    ply: 0,
    wd: -1,
    F: 0,
    D: 0,
    fv: 0,
    lt: 0,
    bt: 0,
    CX: 0,
    CY: 0,
    fh: 0,
    fw: 1,
    orb: 0,
    gx: 0,
    gy: 0,
    bk: 0,
    pf: 0,
    lf: 0,
    sh: 0,
    dn: 0,
    nf: 0,
    flew: 0,
    st: 0,
    stt: 0,
    fcs: 0,
    lens: 1,
    oy: 0,
    op: 0,
    os: 0,
    ox_: 0,
    oy_: 0,
    mt: 0,
    fi: 0,
    fm: 0,
    ft: 0,
    fa: 1,
    fb: 1,
    el: [0, 0, 0, 0, 0],
    eid: -1,
    pw: 1,
    ptx: 0,
    pty: 0,
    m3: 0,
    me: 0,
    tz: 0,
    hd: {},
    dz: 0,
    dzT: 0,
    yw: 0,
    tl: 0.34,
    wv: null,
    hm: -1,
    gr: -1,
    spinV: 0,
  };
  const ELON = {};
  const elOf = (id) => ELON[id] || (ELON[id] = [0, 0, 0, 0, 0]);
  const DM = Array.from({ length: NA }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    h: 0,
    L: null,
    fa: 0,
    gr: 1,
    sx: 0,
    sy: 1,
    sm: 0,
    sl: 0,
    sv: 0,
  }));
  let W,
    H,
    A,
    VW,
    VH,
    RS,
    RBG,
    RW = [],
    BL = [],
    DP = 1;
  const Q = { q: +QS.get("q") || (SOFT ? 0.28 : PHONE ? 0.5 : 0.6), avg: 16, n: 0, lock: QS.has("q") || CAP || SOFT };
  function target(w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (HF) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return { t, f, w, h };
  }
  const kill = (r) => {
    if (r) {
      gl.deleteTexture(r.t);
      gl.deleteFramebuffer(r.f);
    }
  };
  const dial = $("dial"),
    dx = dial.getContext("2d");
  function sizeBg() {
    kill(RBG);
    RBG = target(
      Math.max(8, (innerWidth * Math.min(DP, 1.5) * Q.q) | 0),
      Math.max(8, (innerHeight * Math.min(DP, 1.5) * Q.q) | 0),
    );
  }
  let DC = SOFT ? 0.6 : PHONE ? 1.7 : 1.75;
  const coarser = () => {
    if (!PHONE || QS.has("dpr") || DC <= 1.2) return false;
    DC = Math.max(1.2, DC * 0.82);
    size();
    return true;
  };
  function size() {
    DP = Math.min(devicePixelRatio || 1, +QS.get("dpr") || DC);
    W = Math.max(8, (innerWidth * DP) | 0);
    H = Math.max(8, (innerHeight * DP) | 0);
    A = W / H;
    cv.width = W;
    cv.height = H;
    VH = 1.5 * Math.max(1, 0.945 / A);
    if (A < 0.95) VH *= cl((innerWidth * 0.45) / Math.max(60, innerHeight / 2 - 172), 1, 1.6);
    VW = VH * A;
    kill(RS);
    BL.forEach(kill);
    BL = [];
    RS = target(W, H);
    RW.forEach(kill);
    RW = [];
    let w = W,
      h = H;
    for (let i = 0; i < 6; i++) {
      w = Math.max(4, w >> 1);
      h = Math.max(4, h >> 1);
      BL.push(target(w, h));
    }
    sizeBg();
    const d = Math.min(devicePixelRatio || 1, 2);
    dial.width = innerWidth * d;
    dial.height = innerHeight * d;
    dial.d = d;
    ROOT.classList.toggle("tall", A < 0.95);
  }
  listen(window, "resize", size);
  size();
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3),
    into = (r) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.f : null);
      gl.viewport(0, 0, r ? r.w : W, r ? r.h : H);
    };
  const pmod = () => mod(S.p, NA);
  const CU = new Uint8Array(NA),
    LS = new Float32Array(32),
    HOLD = { 17: 0.95, 20: 1.42 };
  const wid = (k) => AGES[k].L[CU[k]],
    here = () => WD[wid(mod(Math.round(S.p), NA))];
  const now = () => {
    const p = S.p,
      i = Math.floor(p),
      f = p - i;
    const a = mod(i, NA),
      b = mod(i + 1, NA);
    let x = cl((f - 0.1) / 0.8);
    x = x * x * (3 - 2 * x) * 0.6 + x * 0.4;
    x = f < 0.1 ? 0 : f > 0.9 ? 1 : x;
    if (S.trv && a && b) x = ss(0.46, 0.54, f);
    return { ia: a, ib: b, a: wid(a), b: wid(b), x, d: DIR(a) };
  };
  const ns = 24,
    TR = Array.from({ length: ns }, () => ({ x: 0, y: 0, vx: 0, vy: 0, l: 0, q: rnd() })),
    PU = Array.from({ length: 4 }, () => [0, 0, 9, 0]);
  let trI = 0,
    puI = 0;
  const pulse = (x, y, s) => {
    PU[(puI = (puI + 1) % 4)] = [x, y, 0, s];
  };
  const PLX = new Set([5, 2, 6, 17, 7, 14, 15, 16, 9, 10, 1]);
  const stOf = (i) => (i === 11 ? S.evo || 0 : i === 12 ? S.art || 0 : LS[i]);
  const MY = Array.from({ length: 4 }, () => [0, 0, 0, 1, 0]);
  try {
    JSON.parse(env.hands.read() || "[]")
      .slice(0, 4)
      .forEach((h, i) => {
        if (h.length === 4 && h.every(Number.isFinite)) MY[i] = [...h, 60];
      });
  } catch (e) {}
  function common(n) {
    tex("uN", base.NT, 7, gl.TEXTURE_3D);
    if (base.U.uArt) tex("uArt", wallT(), 10);
    f1("uT", S.wt);
    f3("uM", [S.mx, S.my, 0]);
    f4("uSw", [SW.wx, SW.wy, S.map < 0.05 ? SW.w : 0, SW.a]);
    {
      const o = S.F > 0 && S.map < 0.05 ? S.F * S.F : 0,
        z = S.vz * (1 + 2.6 * o);
      f4("uVp", [S.vx + (S.ix || 0) * o * 0.7, S.vy + (S.iy || 0) * o * 0.7, z, 1 + 0.35 * (z - 1)]);
    }
    f3("uEl", S.el);
    {
      const e = ELS[S.eid < 0 ? 4 : S.eid];
      f3("uEt", hx(e[1][1]));
      f3("uEc", hx(e[2][2]));
      f4("uEk", [e[0][1], 0, e[2][1], e[2][3]]);
    }
    f1("uPw", S.pw ?? 1);
    {
      const e = ELS[S.eid < 0 ? 4 : S.eid];
      f2("uPm", [S.el[3], e[3][1]]);
      f2("uPal", [S.el[4], e[4][1]]);
    }
    f1("uGx", 0);
    f2("uGs", [0, 0]);
    f1("uBk", S.bk * S.F);
    f1("uBt", 0);
    f4("uFb", [1, -1, 1, 0]);
    f1("uTh", 0);
    f1("uFz", 0);
    f4("uFo", [0, 0, 0, 0]);
    f1("uGb", 0);
    m3("uCm", [1, 0, 0, 0, 1, 0, 0, 0, 1]);
    f4("uDu", [0, 0, 0, 0]);
    f4("uMk", [0, 0, 0, 0]);
    f1("uFm", S.fm);
    f1("uE", S.e * (1 - S.map));
    f2("uSh", [0, 0]);
    base.U.uSA && gl.uniform1i(base.U.uSA, n.a);
    base.U.uSB && gl.uniform1i(base.U.uSB, n.b);
    f1("uX", n.x);
    f1("uDir", n.d);
    f1("uIn", S.in);
    f1("uCell", S.cell);
    f1("uSc", SPIN);
    f1("uFull", S.full);
    f1("uBorn", S.born);
    f1("uHer", S.her > 0.01 ? S.her : 0);
    f1("uMini", 0);
    f2("uSt", [stOf(n.a), stOf(n.b)]);
    base.U["uHp[0]"] &&
      gl.uniform4fv(
        base.U["uHp[0]"],
        [...MY, ...OT].flatMap((h) => [h[0], h[1], h[2], h[3]]),
      );
    f2("uSl", [0, 0]);
    f2("uEr", [S.gyw || 0, S.gpt || 0]);
    base.U["uHa[0]"] &&
      gl.uniform4fv(
        base.U["uHa[0]"],
        [...MY, ...OT].map((h) => h[4]),
      );
    f2("uPl", PLX.has(n.a) && (n.x === 0 || PLX.has(n.b)) ? [S.plx, S.ply] : [0, 0]);
    f2("uVw", [VW, VH]);
    f4("uJ", [S.jx, S.jy, S.jvx, S.jvy]);
    f4("uDe", [S.mx, S.my, S.de, S.rp]);
    f1("uMap", S.map);
  }
  let SA, SB;
  function simT() {
    const f = gl.createFramebuffer(),
      t = [0, 1].map((i) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, PW, PH, 0, gl.RGBA, gl.HALF_FLOAT, null);
        texNear(t);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
        return t;
      });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { f, t };
  }
  if (HF) {
    SA = simT();
    SB = simT();
  }
  const calm = () => {
    for (const s of [SA, SB])
      if (s) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
  };
  const FO = [1, 0, 2, 4, 3, 5],
    nowF = (j) => {
      const f = FO[mod((S.nf || 0) + j, 6)];
      return f === 1 ? build(0) : faceT(f) || build(0);
    },
    now0 = () => nowF(0);
  function nowStep(dt, id, rest) {
    const go = S.nu > 0,
      live = id === 0 && rest;
    S.ns = ez(S.ns || 0, live ? 1 : 0, live ? 1.6 : 5, dt);
    S.na = live ? Math.min(1, (S.na || 0) + dt / 2.8) : S.ns < 0.02 ? 0 : S.na || 0;
    if (!live && !go) {
      S.nq = 0;
      return;
    }
    if (!go) {
      S.nq = (S.nq || 0) + dt;
      if (S.nq > 3.4 && S.F < 0.02 && S.map < 0.02) {
        S.nu = 0.0001;
        Snd.air(240, 900, 2.6, 0.4);
      }
    } else {
      S.nu += dt / (live ? 3.6 : 1.2);
      if (S.nu >= 1) {
        S.nu = 0;
        S.nq = 0;
        S.nf = ((S.nf || 0) + 1) % 6;
        Snd.bell(Snd.SC[S.nf] - 12, 0.05, 0, 0);
      }
    }
  }
  function nowDraw(ps, ga) {
    const a = S.ns * (1 - S.map * 4);
    if (a < 0.02 && !(S.nu > 0)) return;
    const sd = PHONE ? 3 : 2;
    for (const j of [1, -1, 2]) {
      if ((j !== 1 && a < 0.02) || (j === 2 && !(S.nu > 0))) continue;
      const f = nowF(j);
      tex("uPA", f.p, 0);
      tex("uCA", f.c, 1);
      tex("uPB", f.p, 2);
      tex("uCB", f.c, 3);
      const n = j === 1 && S.nu > 0 ? 1 : sd;
      f2("uSl", [j, S.nu || 0]);
      const nw_ = j !== 2 && !(S.nu > 0) ? 1 - (S.na || 0) : 0;
      f1("uNw", nw_);
      gl.uniform1i(base.U.uStr, n);
      f1("uSim", 0);
      f1(
        "uGa",
        ga *
          (j === 1
            ? Math.max(nw_ > 0 ? Math.min(1, a * 3) : a, ss(0, 0.3, S.nu || 0))
            : nw_ > 0
              ? Math.min(1, a * 3)
              : a) *
          (n > 1 ? 1 + 0.55 * (sd - 1) : 1),
      );
      gl.drawArrays(gl.POINTS, 0, (NP / n) | 0);
    }
    gl.uniform1i(base.U.uStr, 1);
    f1("uGa", ga);
    f2("uSl", [0, 0]);
    f1("uNw", 0);
  }
  const pair = (n) => {
    const a = n.a === 0 ? now0() : build(n.a),
      b = n.her ? faceT(S.fa) || build(0) : n.x > 0 ? (n.b === 0 ? now0() : build(n.b)) : a;
    {
      const c = (n.her && faceT(S.fb)) || b;
      tex("uPC", c.p, 8);
      tex("uCC", c.c, 9);
    }
    tex("uPA", a.p, 0);
    tex("uCA", a.c, 1);
    tex("uPB", b.p, 2);
    tex("uCB", b.c, 3);
    tex("uW", D.walk ? D.walk.t : null, 4, gl.TEXTURE_2D_ARRAY);
    f2("uV", [S.wx, S.wy]);
  };
  let still = 0;
  function sim(dt) {
    if (!SA) return;
    if (S.map > 0.5) {
      if (!still) {
        still = 1;
        calm();
      }
      return;
    }
    still = 0;
    const n = herN(now()),
      fo = null;
    gl.bindVertexArray(ev);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, SB.f);
    gl.viewport(0, 0, PW, PH);
    use(PG.sim);
    common(n);
    if (fo && !orbit()) {
      f3("uM", loc(fo));
      f1("uE", S.e * S.fw);
    }
    pair(n);
    tex("uO", SA.t[0], 5);
    tex("uVs", SA.t[1], 6);
    f1("uDt", Math.min(dt, 1 / 30));
    f2("uMV", [S.mvx, S.mvy]);
    base.U["uPu[0]"] && gl.uniform4fv(base.U["uPu[0]"], PU.flat());
    tri();
    [SA, SB] = [SB, SA];
  }
  const LEG = [0.34, 0.3, 0.58, 0.2, 0.8, 0.26];
  const R0 = () => 1.2 * growAt(S.p);
  function spin(e) {
    let s = mod(Math.PI - ANG(S.p) + Math.PI, TAU) - Math.PI;
    return (s + S.yw) * e;
  }
  const RM = 3.35,
    soft = (g) => Math.max(0.72, g),
    LIFT = PHONE ? 0.3 : 0.52;
  const top3 = () => ss(0.55, 1.4, S.tl),
    lift3 = () =>
      (RM * Math.sin(S.tl) * LIFT * mix(1, 0.18, ss(0, 4.6, S.dz)) * (1 - top3()) + 0.3 * top3()) *
        (1 - ss(edge() - 3.4, edge() - 0.7, S.dz)) *
        (1 - fo3()) +
      RM * Math.sin(S.tl) * fo3(),
    mid3 = () => Math.min(3.9, -RM + 0.15 + S.dz + S.tz + fo3() * (foZ() - 0.15 - RM * (Math.cos(S.tl) - 1)));
  const fo3 = () => (S.fo || 0) * (1 - top3()),
    foZ = () => 4.2 - (4.2 * 0.44) / Math.min(VH * 0.6, VW * 0.7),
    foW = (i) => {
      if (!S.fo) return 0;
      const d = Math.abs(mod(S.p - i + NA / 2, NA) - NA / 2);
      return fo3() * (1 - ss(0.15, 0.75, d));
    };
  const wind = (u) => (u < 1 ? 1 - u : u > NA - 1 ? u - NA + 1 : 0);
  function at3(a, g, off = 0) {
    const e = S.me,
      u = (mod(a, TAU) / TAU) * NA,
      w = wind(u),
      w2 = w * w * (3 - 2 * w),
      th = a + spin(e) + w * w * (u < 1 ? 3.0 : 1.0) * e,
      G = Math.pow(soft(g) / soft(growAt(S.p)), 1.7),
      r = mix(R0(), mix(RM * G, 0.78, w2), e) * (1 + off),
      ta = mix(Math.PI / 2, S.tl, e),
      c = Math.cos(th);
    return [Math.sin(th) * r, c * Math.sin(ta) * r + lift3() * e, mix(0, mid3(), e) - c * Math.cos(ta) * r];
  }
  const world3 = (i) => {
      if (E3.on && S.ey > 0) {
        const q = eyeW(i);
        return S.m3 ? q : v3.mix(ringW(i), q, ss(0, 1, S.ey));
      }
      return ringW(i);
    },
    ringW = (i) => {
      const q = at3(ANG(i), GROW[i]),
        m = DM[i],
        e = S.me,
        o = [q[0] + m.x * e, q[1] + (m.y + 0.035 * Math.sin(S.t * (0.5 + i * 0.07) + i * 2.3)) * e, q[2] + m.z * e];
      if (e > 0.5) {
        const c = cen3(),
          b = ss(c[2] - 0.3, c[2] - 1.6, o[2]) * (e * 2 - 1) * (1 - top3());
        if (b > 0) {
          const k = (4.2 - o[2]) / (4.2 - c[2]),
            dx = o[0] / k - c[0],
            dy = o[1] / k - c[1],
            d = Math.hypot(dx, dy) || 0.01,
            n = mix(d, (d + Math.sqrt(d * d + 3.4)) / 2, b) / d;
          o[0] = (c[0] + dx * n) * k;
          o[1] = (c[1] + dy * n) * k;
        }
      }
      if (S.fo > 0 && e < 1) {
        const w = foW(i) * (S.hf === 1 ? 1 : 1 - ss(0.8, 1, e));
        if (w > 0) return v3.mix(o, [0, 0, S.hf ? mix(3.0, foZ(), e) : foZ() * e], w);
      }
      return NV.u || RV.on ? nvFall(i, o) : o;
    };
  const toRing = (m) => {
      const s = spin(1),
        a = S.tl,
        v = m.y * Math.sin(a) - m.z * Math.cos(a),
        n = m.y * Math.cos(a) + m.z * Math.sin(a),
        c = Math.cos(s),
        k = Math.sin(s);
      return [m.x * c - v * k, m.x * k + v * c, n];
    },
    toView = (L) => {
      const s = spin(1),
        a = S.tl,
        c = Math.cos(s),
        k = Math.sin(s),
        x = L[0] * c + L[1] * k,
        v = -L[0] * k + L[1] * c;
      return [x, v * Math.sin(a) + L[2] * Math.cos(a), -v * Math.cos(a) + L[2] * Math.sin(a)];
    };
  const nearF = (z) => 1 - ss(2.0, 3.3, z),
    blurF = (z) => (z > 0.6 ? ss(0.6, 3.2, z) : 0.42 * ss(-3.4, -9, z - S.tz * (1 - (S.ey || 0)))),
    kz = (k) => 1 / (1 / k + (S.tz * (1 - (S.ey || 0))) / 4.2);
  const pull = (a) => {
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 1; i < NA; i++) {
      const m = DM[i];
      if (Math.abs(m.x) + Math.abs(m.y) + Math.abs(m.z) < 0.002) continue;
      const d = Math.abs(mod(a - ANG(i) + Math.PI, TAU) - Math.PI),
        w = Math.exp(-d * d * 9);
      x += m.x * w;
      y += m.y * w;
      z += m.z * w;
    }
    return [x * S.me, y * S.me, z * S.me];
  };
  const cen3 = () => [0, lift3() * S.me, mix(0, mid3(), S.me)];
  const gAt = (a) => {
    const u = (a / TAU) * NA,
      i = Math.floor(u);
    return i < 1 ? mix(GROW[0], GROW[1], u) : i >= NA - 1 ? GROW[NA - 1] : growAt(u);
  };
  const px = (q) => {
    const k = 4.2 / Math.max(0.2, 4.2 - q[2]);
    return [
      ((((q[0] - S.vx) * S.vz * k) / VW) * 0.5 + 0.5) * innerWidth,
      (0.5 - (((q[1] - S.vy) * S.vz * k) / VH) * 0.5) * innerHeight,
      k,
    ];
  };
  const SPIN = +QS.get("sp") || -1.0;
  const WI = [0, 1].map(() => ({ on: 0, id: -1, x: 0, y: 0, tx: 0, ty: 0, r: 0, a: 0, h: 0, g: 0, go: 0, put: 0 }));
  let wk = -1,
    wdl = 0;
  const GL = {
    2: [0.4, 0, 0, 2.2],
    6: [0.24, 0, 0, 1.5],
    17: [0.26, 0, 0, 1.2],
    14: [0.3, 0, 0, 2.6],
    15: [0.27, 0, 0, 1.7],
    16: [0.3, 0, 0, 1.4],
    18: [0.36, 0, -0.35, 3.2],
    10: [0.22, 0, -0.25, 5],
    19: [0.27, 0.05, 0.05, 1.9],
    20: [0.215, 0.1, 0.1, 3],
    12: [0.4, 0, 0, 3.4],
    21: [0.36, 0.02, -0.35, 2.4],
    13: [0.225, 0, 0, 4],
    1: [0.27, 0, 0, 1.8],
  };
  const wR = () => (VH > 1.6 ? 0.145 : 0.125),
    wO = () => (VH > 1.6 ? 0.165 : 0.235);
  const WK = {
      5: 0,
      2: 1,
      6: 4,
      17: 0,
      7: 0,
      14: 2,
      15: 5,
      16: 5,
      8: 2,
      18: 2,
      9: 2,
      10: 3,
      19: 2,
      20: 0,
      21: 6,
      11: 6,
      12: 1,
      13: 7,
      0: 7,
      1: 4,
      3: 0,
    },
    WT = [1.5, 1.9, 1.7, 1.9, 1.8, 1.9, 1.9, 1.9],
    WA = [
      [200, 2600],
      [300, 1500],
      [900, 220],
      [500, 2400],
      [140, 900],
      [700, 3200],
      [2400, 500],
      [400, 2000],
    ];
  function winHome(i, id) {
    const hy = id === 11 || id === 12 || id === 21 ? 0.62 : -0.02;
    const tall = VH > 1.6;
    const y = VH * (1 - (2 * Math.min(112, (innerHeight / 2 - ringR() + 54) / 2 - 11)) / innerHeight);
    return tall
      ? [
          [AGES[mod(Math.round(S.p), NA)].L.length > 2 ? 0.7 : 0, y],
          [-0.7, y],
        ][i]
      : [
          [Math.min(1.58, VW * 0.68), 0.56],
          [-Math.min(1.58, VW * 0.6), hy],
        ][i];
  }
  function winStep(dt, k, rest) {
    const L = AGES[k].L,
      key = k * 10 + CU[k],
      show = rest && k > 0 && S.map < 0.05 && L.length > 1;
    if (key !== wk && !WI.some((w) => w.go)) {
      if (WI.every((w) => w.a < 0.02)) {
        wk = key;
        wdl = 0.9;
        WI.forEach((w, i) => {
          w.on = i < L.length - 1;
          w.id = w.on ? L[(CU[k] + 1 + i) % L.length] : -1;
          const p = winHome(i, L[CU[k]]);
          w.x = w.tx = p[0];
          w.y = w.ty = p[1];
          w.r = 0;
          w.h = 0;
          w.g = 0;
          w.put = 0;
          if (w.on) {
            LS[w.id] = w.id === 21 ? 9 : 0;
            build(w.id);
          }
        });
      }
    }
    wdl -= dt;
    const live = show && key === wk && wdl < 0 && !S.pf && S.lt < 0.1 && !S.sh;
    WI.forEach((w, i) => {
      if (!w.on) {
        w.a = 0;
        return;
      }
      if (w.go) {
        w.g = Math.min(1, w.g + dt / WT[WK[w.id] || 0]);
        const e = w.g * w.g * (3 - 2 * w.g);
        const far = Math.hypot(VW + Math.abs(w.x), VH + Math.abs(w.y)) * 1.03;
        w.r = mix(w.r0, far, Math.pow(e, 2.0));
        w.a = 1;
        const Z = 1 + e * 0.9;
        S.vz = Z * S.z0;
        S.vx = mix(S.vx0, w.x * (1 - 1 / Z) + S.vx0, 1);
        S.vy = w.y * (1 - 1 / Z) + S.vy0;
        if (w.g >= 1) {
          CU[k] = L.indexOf(w.id);
          w.go = 0;
          w.a = 0;
          w.on = 0;
          WI.forEach((q) => {
            q.a = 0;
            q.on = 0;
          });
          wk = -1;
          S.zu = S.zt = 0;
          S.vx = S.vy = 0;
          S.vz = 1;
          calm();
          S.stepped = 1;
          S.act = 0;
          Snd.age(w.id);
          S.cell = 0;
          try {
            const g = WD[w.id];
            $("live").textContent = g.k + ". " + g.w + ". " + g.l;
          } catch (e) {}
        }
        return;
      }
      const other = WI.some((q) => q.go);
      w.a = ez(w.a, live && !other ? 1 : 0, live ? 2.2 : 7, dt);
      if (!live && w.a < 0.01) w.a = 0;
      const hv = S.hw === i || S.wd === i;
      w.h = ez(w.h, hv ? 1 : 0, 6, dt);
      w.r = mix(wR(), wO(), w.h) * (0.55 + 0.45 * w.a);
      const f = S.wd === i ? 0 : 1;
      w.x = ez(w.x, w.tx + f * 0.035 * Math.sin(S.t * 0.43 + i * 2.1), S.wd === i ? 16 : 3, dt);
      w.y = ez(w.y, w.ty + f * 0.045 * Math.sin(S.t * 0.36 + i * 1.3), S.wd === i ? 16 : 3, dt);
    });
  }
  function dive(i) {
    const w = WI[i];
    if (!w || !w.on || w.go || w.a < 0.5) return;
    w.go = 1;
    w.g = 0;
    w.r0 = w.r;
    S.z0 = S.vz;
    S.vx0 = S.vx;
    S.vy0 = S.vy;
    S.hw = -1;
    Snd.thud(0.45);
    const s_ = WA[WK[w.id] || 0];
    Snd.air(s_[0], s_[1], WT[WK[w.id] || 0], w.x / VW);
    Snd.bell(Snd.SC[i * 2 + 3] - 12, 0.1, w.x / VW, 0);
  }
  const hitW = (x, y) => {
    const X = ((x / innerWidth) * 2 - 1) * VW,
      Y = (1 - (y / innerHeight) * 2) * VH;
    for (let i = 1; i >= 0; i--) {
      const w = WI[i];
      if (w.on && !w.go && w.a > 0.5 && Math.hypot(X - w.x, Y - w.y) < Math.max(w.r * 1.06, 0.2)) return i;
    }
    return -1;
  };
  function windows() {
    WI.forEach((w, i) => {
      if (!w.on || w.a < 0.01 || S.map > 0.1) return;
      const T = RW[i] || (RW[i] = target(W, H));
      const e = w.go ? w.g * w.g * (3 - 2 * w.g) : 0;
      const sq = (r) => {
        const x0 = Math.max(0, ((((w.x - r) / VW) * 0.5 + 0.5) * W) | 0),
          x1 = Math.min(W, ((((w.x + r) / VW) * 0.5 + 0.5) * W + 1) | 0),
          y0 = Math.max(0, ((((w.y - r) / VH) * 0.5 + 0.5) * H) | 0),
          y1 = Math.min(H, ((((w.y + r) / VH) * 0.5 + 0.5) * H + 1) | 0);
        if (x1 <= x0 || y1 <= y0) return false;
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x0, y0, x1 - x0, y1 - y0);
        return true;
      };
      if (!sq(w.go ? 9 : w.r * 1.16)) return;
      const n = { ia: 0, ib: 0, a: w.id, b: w.id, x: 0, d: 1 };
      const L = [...(GL[w.id] || [0.28, 0, 0, 1.5])];
      L[0] *= Math.min(1, (w.go ? w.r0 : w.r) / 0.31) * 1.12;
      const z = mix(L[0], 1, Math.pow(e, 1.5)),
        pan = [(L[1] - w.x / z) * (1 - e), (L[2] - w.y / z) * (1 - e)];
      const vw = (b) => {
        f4("uVp", b ? [pan[0], pan[1], z, 1] : [L[1] * (1 - e), L[2] * (1 - e), z, mix(z * 1.6, 1, e)]);
        f2("uSh", [w.x * (1 - e), w.y * (1 - e)]);
        f2("uPl", [0, 0]);
        f1("uE", 0);
        f1("uHer", 0);
        f1("uBorn", 1);
        f4("uJ", [0, 0.28, 0, 0]);
      };
      gl.disable(gl.BLEND);
      into(T);
      use(PG.bg);
      common(n);
      vw(1);
      f1("uMap", 0);
      tri();
      gl.enable(gl.BLEND);
      use(PG.pts);
      common(n);
      pair(n);
      vw();
      f1("uSim", 0);
      f1("uH", H);
      f1("uPx", (H / VH / 1.5) * 0.003 * (PHONE ? 1.55 : 1) * (VH > 1.6 ? 1.9 : 1) * mix(1.35, 1, e));
      f1("uVl", 0);
      f1("uLn", 0);
      f1("uMS", 1);
      f3("uMO", [0, 0, 0]);
      const sd = w.go ? 1 : 5;
      gl.uniform1i(base.U.uStr, sd);
      f1("uGa", (NP < 100000 ? (VH > 1.6 ? 0.78 : 1.6) : 1.15) * mix(L[3] * (w.go ? 0.5 : 1), 1, Math.min(1, e * 2)));
      if (w.id === 11 || w.id === 10 || w.id === 19) {
        f1("uOc", 1);
        gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.drawArrays(gl.POINTS, 0, (NP / sd) | 0);
      }
      f1("uOc", 0);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.POINTS, 0, (NP / sd) | 0);
      sq(w.go ? 9 : w.r * 2.1);
      into(RS);
      use(PG.win);
      tex("uN", base.NT, 7, gl.TEXTURE_3D);
      f1("uT", S.t);
      f1("uG", w.go ? e : 0);
      f2("uHp", S.touch && !PHONE ? [S.cx, S.cy] : [w.x + 9, w.y]);
      base.U.uKd && gl.uniform1i(base.U.uKd, WK[w.id] || 0);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      tex("uS", T.t, 0);
      f2("uVw", [VW, VH]);
      f4("uC", [w.x, w.y, w.r, w.a]);
      f3("uLC", WD[w.id].rgb);
      f1("uHv", w.h * (1 - e));
      tri();
      gl.disable(gl.SCISSOR_TEST);
    });
  }
  const herN = (n) =>
    S.her > 0.01 && n.ia === 0 && n.x === 0
      ? { ...n, b: 0, ib: AGES.findIndex((a) => a.L.includes(0)), x: S.her, d: 1, her: 1 }
      : n;
  const fly = () => FLY[wid(mod(Math.round(S.p), NA))] || {},
    orbit = () => (fly().orb ? 1 : 0);
  const side = (i, k) =>
    i === 0 ? 0 : ((h) => (h - Math.floor(h)) * 2 - 1)(Math.sin(i * (k ? 78.233 : 12.9898) + 4.1) * 43758.5453);

  const loc = (o) => {
    const k = (4.2 - Math.min(3.6, o[2])) / 4.2;
    return [S.mx * k - o[0], S.my * k - o[1], 0];
  };
  const inE = () => {
    const f = S.F;
    return f * f * (3 - 2 * f);
  };
  function within() {
    const id = S.iid;
    if (!(S.F > 0) || S.map > 0.05) return;
    const z = 20 + S.D + ((id * 37) % 300),
      L = lean(z),
      g = inside(id, {
        z,
        x: S.CX + S.ox_,
        y: S.CY + S.oy_,
        yaw: L[0] * 0.8 + S.oy,
        pit: L[1] * 0.8 + S.op,
        oy: S.oy,
        op: S.op,
        lens: S.lens,
        pt: [S.ptx, S.pty],
        roll: S.bk * 1.6,
        bt: S.bt,
        t: S.it || 0,
        v: S.fv,
        hx: S.sx * S.touch,
        hy: S.sy * S.touch + (S.touch ? 0 : 0.3),
        el: S.el,
      });
    if (!g) return;
    const e = inE(),
      far = Math.hypot(VW + Math.abs(S.ix), VH + Math.abs(S.iy)) * 1.25;
    joinIn(id, [S.ix, S.iy], far * Math.pow(e, 1.8), 1, 1 - ss(0.8, 1, S.F));
    STR.draw();
  }
  function draw() {
    const n = now(),
      e = (S.me = S.map * S.map * (3 - 2 * S.map));
    shardAtlas();
    gl.bindVertexArray(ev);
    gl.disable(gl.BLEND);
    into(RBG);
    use(PG.bg);
    common(n);
    const cc = cen3(),
      ck = 4.2 / (4.2 - cc[2]),
      zg_ = NV.end ? 1 : ZR.o > 0 && mod(Math.round(S.p), NA) === 0 ? 1 : 0,
      hg = zg_ * Math.min(ss(0.35, 0.95, ZR.cz), ss(0.86, 0.995, ZR.o), 1 - ZR.ch);
    f1(
      "uPw",
      (S.map > 0.01
        ? mix(S.pw ?? 1, 1.34 + 0.1 * Math.sin(S.t * 0.8) + DU.fl * 1.5, e) * ss(0, 0.2, NV.hs)
        : (S.pw ?? 1)) * (NV.end && NV.u > NVT.bang ? 0 : 1 - ZR.o),
    );
    f3("uCt", [cc[0] * ck, cc[1] * ck, HSC / ck / Math.max(0.02, NV.hs * (1 - hg))]);
    f1("uTilt", S.tl);
    f1("uHg", hg);
    if (!(S.ey >= 1)) tri();
    f1("uHg", 0);
    if (S.ey > 0 && E3.on) eyeDraw();
    into(RS);
    use(PG.down);
    tex("uS", RBG.t, 0);
    f2("uD", [0, 0]);
    f1("uF", 0);
    tri();
    if (S.ey > 0.6 && E3.on) STR.draw();
    const pn = herN(n);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    use(PG.pts);
    common(pn);
    pair(pn);
    f1("uH", H);
    const ps = (H / VH / 1.5) * 0.003 * (PHONE ? 1.55 : 1.0) * (VH > 1.6 ? 1.9 : 1),
      ga = NP < 100000 ? (VH > 1.6 ? 0.78 : 1.6) : 1.15;
    f1("uPx", ps);
    f1("uVl", S.v * 0.045);
    f1("uLn", 0);
    base.U.uStr && gl.uniform1i(base.U.uStr, 1);
    if (SA) {
      tex("uO", SA.t[0], 5);
      f1("uSim", 1 - Math.min(1, S.map * 3));
    } else f1("uSim", 0);
    const k = mod(Math.round(S.p), NA),
      hf_ = S.hf,
      home = ((S.hf = 0), k === 0 ? cen3() : world3(k));
    S.hf = hf_;
    const ms = mix(1, k === 0 ? 0.45 : 0.36, e);
    f1("uMS", ms);
    f3("uMO", v3.mul(home, S.fo > 0 && e > 0 ? 1 : e));
    const full =
      (1 - ss(0.55, 0.95, S.map)) *
      ((NV.end && NV.u > NVT.bang) || (ZR.o > 0 && k === 0) ? mix(1, 0.22 * ZR.k * (1 - hg), NV.end ? 1 : ZR.o) : 1);
    f1("uGa", ga * full);
    const oc = (i) => i === 11 || i === 10 || i === 19;
    if (full > 0 && S.F < 0.995) {
      if (e < 0.02 && (oc(pn.a) || (pn.x > 0 && oc(pn.b)))) {
        f1("uOc", 1);
        gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.drawArrays(gl.POINTS, 0, NP);
      }
      f1("uOc", 0);
      gl.blendFunc(gl.ONE, gl.ONE);
      const nw = pn.a === 0 && pn.x < 0.5 && !pn.her;
      if (nw) f2("uSl", [0, S.nu || 0]);
      gl.drawArrays(gl.POINTS, 0, NP);
      if (nw) nowDraw(ps, ga * full);
      if (Math.abs(S.v) > 0.03 && n.x > 0 && n.x < 1 && e < 0.05) {
        f1("uLn", 1);
        gl.drawArrays(gl.LINES, 0, ((NP / 3) | 0) * 2);
        f1("uLn", 0);
      }
    }
    if (n.ia === NA - 1 && n.ib === 0 && n.x > 0 && n.x < 1 && e < 0.02)
      fallIn((j) => cl((n.x - 0.05 - j * 0.055) / 0.5), 4.2, ps, ga);
    if (S.map > 0.03) {
      f1("uTh", 0);
      f4("uFo", [0, 0, 0, 0]);
      f1("uOc", 0);
      gl.blendFunc(gl.ONE, gl.ONE);
      f1("uSim", 0);
      f1("uMini", 1);
      f1("uE", 0);
      f1("uX", 0);
      f1("uHer", 0);
      f4("uJ", [0, 0.15, 0, 0]);
      const sd = PHONE ? 11 : 7;
      gl.uniform1i(base.U.uStr, sd);
      const inn = ss(0.15, 0.9, S.map);
      const od = Array.from({ length: NA - 1 }, (_, i) => i + 1)
          .map((i) => [i, world3(i)])
          .sort((a, b) => a[1][2] - b[1][2]),
        cc3 = cen3(),
        hs = 4.2 / (4.2 - cc3[2]);
      spaceDraw(0);
      const zg = E3.on ? S.ey : 0,
        tz_ = S.tz * (1 - zg),
        fl_ = E3.on && S.m3 ? ss(0.25, 1, S.ey) : 1;
      const skin = (i, q, g, ps_) => {
        const m = DM[i],
          kq = 4.2 / (4.2 - Math.min(q[2], 3.6)),
          r = 0.44 * (1 + 0.1 * m.h) * m.gr * kq,
          x = q[0] * kq,
          y = q[1] * kq;
        if (r < 0.01) return;
        const R = r * 1.8 * (1 + m.sm),
          x0 = Math.max(0, ((((x - R) / VW) * 0.5 + 0.5) * W) | 0),
          x1 = Math.min(W, ((((x + R) / VW) * 0.5 + 0.5) * W + 1) | 0),
          y0 = Math.max(0, ((((y - R) / VH) * 0.5 + 0.5) * H) | 0),
          y1 = Math.min(H, ((((y + R) / VH) * 0.5 + 0.5) * H + 1) | 0);
        if (x1 <= x0 || y1 <= y0) return;
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x0, y0, x1 - x0, y1 - y0);
        use(PG.bub);
        tex("uN", base.NT, 7, gl.TEXTURE_3D);
        tex("uS", RBG.t, 0);
        f1("uT", S.t);
        f2("uVw", [VW, VH]);
        f4("uC", [x, y, r, g]);
        f3("uLC", AGES[i].rgb);
        f1("uHv", Math.max(m.h, m.fl || 0));
        f2("uHp", S.touch && !PHONE ? [S.cx, S.cy] : [x + 9, y]);
        f1("uPass", ps_);
        f1("uW", BK[AGES[i].id] ?? 6);
        f1("uSd", i);
        f1("uRl", zg ? eyeRoll(i) : 0);
        f1("uZg", zg);
        const dh = Math.hypot(q[0] - cc3[0], q[1] - cc3[1], q[2] - cc3[2]),
          de = cl((q[2] - tz_ + 8) / 7.6);
        f4("uSk", [m.sx, m.sy, m.sm, m.sl]);
        f4(
          "uHq",
          zg
            ? [Math.sin(eyeRoll(i)) * 9, Math.cos(eyeRoll(i)) * 9, 1, 0.3]
            : [cc3[0] * hs, cc3[1] * hs, hs * 0.6, cl(2.6 / (0.6 + dh)) * (1.25 + DU.fl * 0.8)],
        );
        f3("uBx", [blurF(q[2]) * (1 - foW(i)), 0, mix(0.42, 1, de)]);
        if (ps_) gl.blendFunc(gl.ONE, gl.ONE);
        else gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        tri();
        gl.disable(gl.SCISSOR_TEST);
      };
      for (const [i, q] of od) {
        let id = AGES[i].id;
        if (i === k && S.fo > 0.01 && TX[wid(i)]) id = wid(i);
        if (!TX[id]) continue;
        const m = DM[i],
          hv = m.h,
          t = TX[id],
          de = cl((q[2] - tz_ + 7) / 7),
          fw = foW(i),
          nf = mix(nearF(q[2]), 1, fw);
        if (q[2] > 3.4 || nf < 0.01) continue;
        const sk = inn * fl_ * nf * Math.min(1, m.gr * 3),
          bl = blurF(q[2]) * (1 - fw);
        if (sk > 0.01) skin(i, q, sk, 0);
        const g = (i === k ? 1 - full : inn) * fl_ * mix(0.3, 1, de * de) * nf * Math.min(1, m.gr * 2);
        if (g > 0.01) {
          use(PG.pts);
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.uniform1i(base.U.uSA, id);
          tex("uPA", t.p, 0);
          tex("uCA", t.c, 1);
          tex("uPB", t.p, 2);
          tex("uCB", t.c, 3);
          f2("uSt", [id === 16 ? 12.5 : id === 11 ? 2.5 : id === 12 ? 0 : 9, 9]);
          f2("uPl", [0, 0]);
          const bz = 1 + 3.4 * bl;
          f1("uPx", ps * 1.5 * bz);
          f1("uGa", (ga * g * 4.6 * (1 + 0.7 * hv)) / Math.pow(bz, 1.5));
          const ms_ = 0.36 * (i === k ? 1 : 0.94) * (1 + 0.1 * hv) * m.gr;
          f1("uMS", ms_);
          if (zg) {
            const a = eyeRoll(i),
              c_ = Math.cos(a),
              s_ = Math.sin(a);
            f1("uGb", 9);
            m3("uCm", [c_, s_, 0, -s_, c_, 0, 0, 0, 1]);
          }
          const o = [q[0] - cl(m.vx * 0.022, -0.1, 0.1), q[1] - cl(m.vy * 0.022, -0.1, 0.1), q[2]];
          f3("uMO", o);
          const K = (4.2 - q[2]) / 4.2,
            X = (S.sx * VW) / S.vz + S.vx,
            Y = (S.sy * VH) / S.vz + S.vy;
          f3("uM", [(X * K - q[0]) / ms_, (Y * K - q[1]) / ms_, 0]);
          f1("uE", hv * S.e);
          gl.drawArrays(gl.POINTS, 0, (NP / sd) | 0);
        }
        if (sk > 0.01) skin(i, q, sk, 1);
      }
      spaceDraw(1);
      nvDraw();
    } else if (NV.end) nvDraw();
    zeroDraw();
    windows();
    within();
    SW.draw();
    finish(n);
  }
  function finish(n) {
    gl.disable(gl.BLEND);
    use(PG.down);
    let s = RS;
    BL.forEach((r, i) => {
      into(r);
      tex("uS", s.t, 0);
      f2("uD", [1 / s.w, 1 / s.h]);
      f1("uF", i ? 0 : 1);
      tri();
      s = r;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    use(PG.up);
    for (let i = BL.length - 1; i > 0; i--) {
      into(BL[i - 1]);
      tex("uS", BL[i].t, 0);
      f2("uD", [1 / BL[i].w, 1 / BL[i].h]);
      f1("uF", 0.85);
      tri();
    }
    gl.disable(gl.BLEND);
    into(null);
    use(PG.fin);
    common(n);
    f3("uM", [S.cx, S.cy, 0]);
    f1("uBe", S.be * (1 - S.map));
    f1("uTv", cl(S.tv / 12, -1, 1));
    tex("uS", RS.t, 0);
    tex("uB", BL[0].t, 1);
    f1("uSp", Math.min(1, Math.abs(S.v) * 0.55 + Math.min(0.6, Math.abs(S.tv) * 0.009)) * (1 - S.map));
    f1("uBl", 0.17);
    f1("uMx", S.in > 0.6 ? S.e : 0);
    f1("uFl", Math.max(S.fl, nvLens()));
    f3("uLC", S.lc);
    f1("uTx", 1 - (S.fd ?? 1));
    base.U["uTr[0]"] &&
      gl.uniform3fv(
        base.U["uTr[0]"],
        TR.flatMap((t) => [(t.x - S.vx) * S.vz, (t.y - S.vy) * S.vz, OP.m ? t.l * t.l * (1 - S.map) : 0]),
      );
    tri();
    ring(n);
    shardType(dx);
    lifeType(dx);
  }
  let BB = [];
  const clear3 = (x, y, k) => {
    let o = 1;
    for (const b of BB) {
      if (k > b[3] + 0.22) continue;
      const d = Math.hypot(x - b[0], y - b[1]) / b[2];
      if (d < 1.04) o = Math.min(o, 0.06 + 0.94 * ss(0.97, 1.04, d));
    }
    return o;
  };
  const HAIR = Array.from({ length: 360 }, (_, i) => [rnd(), rnd()]);
  const ringR = () => ((R0() / VH) * innerHeight) / 2;
  const SAYEL = env.el("say"),
    LOW = () => SAYEL.getBoundingClientRect().top + 16;
  let sayO = 1;
  const MONO = env.font;
  const spaced = (c, t, x, y, sp, al) => {
    if ("letterSpacing" in c) c.letterSpacing = sp + "px";
    c.textAlign = al;
    c.fillText(t, al === "center" ? x + sp / 2 : x, y);
  };
  const lit = (...a) => {
    spaced(...a);
    dx.save();
    dx.globalAlpha *= 0.5;
    spaced(...a);
    dx.restore();
  };
  const rgba = (r, a) => `rgba(${(r[0] * 255) | 0},${(r[1] * 255) | 0},${(r[2] * 255) | 0},${a})`;
  function ring(n) {
    const d = dial.d,
      c = dx,
      e = S.me;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, innerWidth, innerHeight);
    const g = growAt(S.p);
    if (g < 0.02 || S.in < 0.5) return;
    const cw = 1 / ringR(),
      at = ANG(S.p),
      sp = Math.min(1, Math.abs(S.v)),
      I =
        ss(2.6, 4.6, OP.ti) *
        nvDial() *
        (1 - 0.65 * S.be) *
        (1 - 0.93 * S.F) *
        (1 - 0.9 * WI.reduce((a, w) => Math.max(a, w.go ? w.g : 0), 0)),
      tall = ROOT.classList.contains("tall");
    c.lineCap = "butt";
    const hz = e > 0.05 ? near3() * (1 - S.ey) * nvGrid() : 1;
    const pt = (a, o) => {
      const q = at3(a, gAt(mod(a, TAU)), o * cw);
      if (e > 0.01) {
        const m = pull(a);
        q[0] += m[0];
        q[1] += m[1];
        q[2] += m[2];
      }
      return px(q);
    };
    if (e > 0.05) {
      BB = [];
      for (let i = 1; i < NA; i++) {
        const q = world3(i),
          P = px(q);
        if (q[2] < 3) BB.push([P[0], P[1], (((0.45 * DM[i].gr * P[2]) / VW) * innerWidth) / 2, P[2]]);
      }
      {
        const P = px(cen3());
        BB.push([P[0], P[1], (((0.66 * P[2]) / VW) * innerWidth) / 2, P[2] - 0.2]);
      }
      if (hz > 0.01) sheet(c, e, hz);
    }
    const p_ = mod(S.p, NA),
      lum = cl(1 - Math.abs(p_ - 1) * 1.6),
      open = cl(2 - Math.min(p_, NA - p_) * 1);
    if (e < 0.3 && lum) {
      const [X0, Y0] = [
          innerWidth / 2 - (((S.vx * S.vz) / VW) * innerWidth) / 2,
          innerHeight / 2 + (((S.vy * S.vz) / VH) * innerHeight) / 2,
        ],
        R = ringR() * S.vz;
      for (const [w_, o] of [
        [22, 0.07],
        [10, 0.12],
        [4, 0.22],
      ]) {
        c.lineWidth = w_;
        c.strokeStyle = `rgba(10,4,2,${o * lum * I * (1 - e * 3)})`;
        c.beginPath();
        c.arc(X0, Y0, R, 0, TAU);
        c.stroke();
      }
    }
    const hc = ((q) => {
        const P = px(q);
        return [P[0], P[1], P[2], (((0.68 * P[2]) / VW) * innerWidth) / 2];
      })(cen3()),
      zq = ((zR() / VH) * innerHeight) / 2 / ringR();
    if (e > 0.05 && hz > 0.01) {
      let A = null;
      const n = PHONE ? 200 : 360;
      for (let i = 1; i < n; i++) {
        const a = (i / n) * TAU,
          B = pt(a, 0),
          u = (a / TAU) * NA,
          w = wind(u),
          d = Math.hypot(B[0] - hc[0], B[1] - hc[1]) / hc[3];
        if (A && B[2] < 4 && A[2] < 4) {
          const g = AGES[Math.max(1, Math.min(NA - 1, Math.round(u)))].rgb,
            o =
              e *
              (0.16 + 0.44 * cl((kz(B[2]) - 0.34) / 0.6) + 0.25 * w) *
              (B[2] < hc[2] - 0.004 ? ss(0.92, 1.12, d) : mix(1, ss(0.95, 1.3, d), ss(0.25, 0.6, w))) *
              (1 - ss(0.85, 1, w)) *
              clear3(B[0], B[1], B[2]) *
              I *
              hz;
          if (o > 0.004) {
            c.lineWidth = 1;
            c.strokeStyle = rgba(v3.mix(g, [1, 0.86, 0.66], w), o);
            c.beginPath();
            c.moveTo(A[0], A[1]);
            c.lineTo(B[0], B[1]);
            c.stroke();
          }
        }
        A = B;
      }
    }
    for (let i = 1; i < 360; i++) {
      const a = (i / 360) * TAU;
      let da = Math.abs(mod(a - at + Math.PI, TAU) - Math.PI);
      const near = Math.exp(-da * da * 26),
        h = HAIR[i],
        seen = LIT[i];
      const l = (3 + 5 * h[0] + near * 13 + sp * near * 13) * (PHONE ? 0.8 : 1);
      const A0 = pt(a, -l * 0.35),
        B0 = pt(a, l * 0.65);
      let dep = e ? mix(1, cl((kz(A0[2]) - 0.38) / 0.64), e) : 1;
      if (e > 0.2) {
        const d = Math.hypot(A0[0] - hc[0], A0[1] - hc[1]) / hc[3],
          w = wind((a / TAU) * NA);
        dep =
          mix(dep, Math.max(dep, 0.55), w * e) *
          (w < 1 && A0[2] < hc[2] - 0.004
            ? mix(1, ss(0.92, 1.12, d), e)
            : mix(1, ss(0.95, 1.3, d), ss(0.25, 0.6, w) * e)) *
          mix(1, clear3(A0[0], A0[1], A0[2]) * (1 - ss(0.8, 1, w)), e) *
          (A0[2] > 4 ? 0 : 1);
      }
      const zk = e < 0.05 ? zfK(a) : 0;
      if (zk >= 1) continue;
      const al =
        (1 + 2.2 * zk) *
        (1 - ss(0.86, 1, zk)) *
        (0.12 +
          0.12 * h[1] +
          0.3 * Math.min(1, open) +
          0.18 * lum +
          (seen ? 0.26 : 0) +
          near * 0.65 * (1 - e * 0.6) +
          e * 0.08) *
        I *
        dep *
        hz;
      if (al < 0.012) continue;
      c.lineWidth = 1;
      const ag = AGES[Math.max(1, Math.min(NA - 1, Math.round((i / 360) * NA)))].rgb;
      c.strokeStyle = seen || near > 0.25 || e > 0.4 ? rgba(ag, al) : `rgba(214,216,232,${al})`;
      const A1 = zFall(A0, zk, hc, zq),
        B1 = zFall(B0, zk && Math.max(0, zk - 0.1 * Math.sin(Math.PI * zk)), hc, zq);
      if (zk > 0.12) c.strokeStyle = rgba(ag, Math.min(1, al));
      c.beginPath();
      c.moveTo(A1[0], A1[1]);
      c.lineTo(B1[0], B1[1]);
      c.stroke();
    }
    const kk = mod(Math.round(S.p), NA),
      LB = [];
    for (let i_ = 0; i_ < NA; i_++) {
      const i = i_ ? i_ : kk;
      if (!i || (i_ && i === kk)) continue;
      const q = at3(ANG(i), GROW[i], 15 * cw * (1 - e));
      if (e > 0.01) {
        const w3 = world3(i);
        q[0] = mix(q[0], w3[0], e);
        q[1] = mix(q[1], w3[1], e);
        q[2] = mix(q[2], w3[2], e);
      }
      const zk = e < 0.05 ? zfK(ANG(i)) : 0,
        P = zFall(px(q), zk, hc, zq),
        on = S.seen.has(i),
        hv = S.ring === i && e < 0.3,
        dep = mix(1, cl((kz(P[2]) - 0.38) / 0.64), e),
        col = AGES[i].rgb;
      const r = (on ? 2.5 : 2.2) * (hv ? 1.5 : 1);
      c.globalAlpha = I * dep;
      if (e < 0.98) {
        c.globalAlpha = I * (1 - e) * (1 - ss(0.86, 1, zk));
        c.fillStyle = on ? rgba(col, 0.95) : `rgba(232,232,244,${0.55 + 0.35 * Math.min(1, open)})`;
        c.beginPath();
        c.arc(P[0], P[1], r, 0, TAU);
        c.fill();
        if (hv || i === kk) {
          c.lineWidth = 1;
          c.strokeStyle = rgba(col, 0.7);
          c.beginPath();
          c.arc(P[0], P[1], 7.5, 0, TAU);
          c.stroke();
        }
      }
      if (e > 0.3 && q[2] < 3) {
        const w = ss(0.4, 1, e) * nvWords() * mix(nearF(q[2] + 0.7), 1, foW(i)) * DM[i].gr,
          L = px([q[0], q[1] - 0.5, q[2]]),
          fr = i === kk && !(S.ey > 0);
        const f = S.trv
          ? fr
            ? ss(70, 170, Math.min(L[0], innerWidth - L[0]))
            : 0
          : Math.max(DM[i].h, fr ? 1 : Math.pow(dep, 2.2) * 0.75 * (1 - S.ey));
        const R = (((0.44 * (1 + 0.1 * DM[i].h) * P[2] * S.vz) / VW) * innerWidth) / 2;
        const Wn = fr ? WD[wid(i)] : AGES[i],
          hw = Math.max(Wn.k.length * (fr ? 9.2 : 8), fr ? Wn.w.length * 7.6 : 0) / 2 + 8,
          by = P[1] + R * 1.06,
          fre =
            f > 0.16 &&
            w > 0.01 &&
            !LB.some((b) => Math.abs(b[0] - P[0]) < b[1] + hw && by < b[3] && b[2] < by + (fr ? 48 : 30));
        DM[i].lb = mix(DM[i].lb || 0, fre ? 1 : 0, fr ? 0.5 : 0.14);
        if (fre) LB.push([P[0], hw, by, by + (fr ? 48 : 30)]);
        if (f > 0.16 && DM[i].lb > 0.02) {
          c.globalAlpha = w * f * DM[i].lb * (fr || !RV.on ? 1 : 0);
          c.textBaseline = "alphabetic";
          const fs = Math.max(fr ? 12 : 10, (fr ? 12.5 : 12) * Math.min(1, kz(P[2])));
          if (fr || DM[i].h > 0.3 || fs >= 10.5 || kz(P[2]) > 0.7) {
            c.shadowColor = "#000";
            c.shadowBlur = 8;
            c.font = `400 ${fr ? 12 : 11}px ${MONO}`;
            c.fillStyle = rgba(col, 1);
            spaced(c, (fr ? WD[wid(i)] : AGES[i]).k.toUpperCase(), P[0], P[1] + R * 1.06 + 22, fr ? 1.6 : 1, "center");
            if (fr) {
              c.font = `400 12px ${MONO}`;
              c.fillStyle = "rgba(239,232,220,.68)";
              spaced(c, (fr ? WD[wid(i)] : AGES[i]).w, P[0], P[1] + R * 1.06 + 40, 0.3, "center");
            }
            c.shadowBlur = 0;
          }
        }
      }
    }
    c.globalAlpha = 1;
    if (e < 0.95 && ZR.cz < 0.98) {
      const zk = e < 0.05 ? ss(0.1, 0.9, ZR.cz) : 0,
        [X, Y] = zFall(pt(at, 0), zk, hc, zq),
        col = S.lc,
        z = c.createRadialGradient(X, Y, 0, X, Y, 30);
      z.addColorStop(0, `rgba(255,240,222,${0.95 * I * (1 - e)})`);
      z.addColorStop(0.12, rgba(col, 0.75 * I * (1 - e)));
      z.addColorStop(1, rgba(col, 0));
      c.fillStyle = z;
      c.beginPath();
      c.arc(X, Y, 30, 0, TAU);
      c.fill();
    }
    const cx = innerWidth / 2,
      cy = innerHeight / 2;
    if (S.ring > 0 && e < 0.3 && !S.drag) {
      const a = ANG(S.ring),
        R = ringR() * S.vz,
        x = Math.sin(a),
        y = -Math.cos(a);
      c.font = `500 12px ${MONO}`;
      c.fillStyle = rgba(AGES[S.ring].rgb, 1);
      c.textBaseline = "middle";
      const t = AGES[S.ring].k.toUpperCase();
      if (tall) spaced(c, t, cx, cy, 2.2, "center");
      else {
        const inn = Math.abs(y) > 0.86;
        spaced(
          c,
          t,
          cx + x * (inn ? R - 34 : R + 36),
          cy + y * (inn ? R - 34 : R + 36),
          2.2,
          Math.abs(x) < 0.2 ? "center" : x > 0 ? "left" : "right",
        );
      }
    }
    if (n.x > 0 && n.x < 1 && e < 0.05 && Math.abs(S.T - S.p) < 1.6) {
      const t = dateAt(n.ia, n.x),
        o = ss(0.06, 0.24, n.x) * ss(0.98, 0.8, n.x) * S.in;
      if (t && o > 0.02) {
        const y = cy + (tall ? innerWidth * 0.3 : innerHeight * 0.2);
        c.textBaseline = "middle";
        c.shadowColor = "#000";
        c.shadowBlur = 18;
        c.font = `400 13px ${MONO}`;
        c.fillStyle = `rgba(255,248,238,${o})`;
        c.fontVariantNumeric = "tabular-nums";
        lit(c, t, cx, y, 0.4, "center");
        c.shadowBlur = 0;
      }
    }
    if (e < 0.05)
      WI.forEach((w, i) => {
        const o = w.a * (w.go ? Math.max(0, 1 - w.g * 4) : 1);
        if (!w.on || o < 0.03) return;
        const g = WD[w.id],
          X = ((w.x / VW) * 0.5 + 0.5) * innerWidth,
          Y = (0.5 - ((w.y - w.r * 1.24) / VH) * 0.5) * innerHeight;
        c.textBaseline = "alphabetic";
        c.shadowColor = "#000";
        c.shadowBlur = 10;
        c.font = `400 12px ${MONO}`;
        c.fillStyle = rgba(v3.mix(g.rgb, [1, 0.97, 0.92], 0.45), o * (0.82 + 0.18 * w.h));
        spaced(c, g.k, X, Y + 22, 0.3, "center");
        if (w.h > 0.02) {
          c.fillStyle = `rgba(239,232,220,${o * w.h * 0.7})`;
          spaced(c, g.w, X, Y + 40, 0.3, "center");
        }
        c.shadowBlur = 0;
      });
    if (S.be > 0.03 && e < 0.05) {
      const X = tall ? 22 : ((S.cx / VW) * 0.5 + 0.5) * innerWidth,
        Y = tall ? LOW() : (0.5 - (S.cy / VH) * 0.5) * innerHeight,
        sp_ = S.tv + 1,
        L_ = [
          Math.abs(S.tv) > 0.8
            ? TXT.time +
              " " +
              (sp_ < 0 ? "\u2212" : "") +
              (Math.abs(sp_) >= 10 ? Math.round(Math.abs(sp_)) : Math.abs(sp_).toFixed(1)) +
              "\u00d7"
            : null,
          Math.abs(S.zu) > 0.04 ? TXT.space + " " + S.vz.toFixed(1) + "\u00d7" : null,
        ].filter(Boolean),
        lf = X > innerWidth * 0.7;
      c.font = `400 12px ${MONO}`;
      c.textBaseline = "middle";
      c.fillStyle = rgba(S.lc, S.be * 0.95);
      c.shadowColor = "#000";
      c.shadowBlur = 8;
      L_.forEach((t, i) =>
        tall
          ? spaced(c, t, X, Y - 4 + i * 19, 0.4, "left")
          : spaced(c, t, X + (lf ? -26 : 26), Y + (i - (L_.length - 1) / 2) * 19, 0.4, lf ? "right" : "left"),
      );
      c.shadowBlur = 0;
    }
    {
      const o = Math.max(ss(0.15, 0.7, S.lt), 0) * S.in;
      if (o > 0.03 && e < 0.05) {
        const X = tall ? 22 : ((S.cx / VW) * 0.5 + 0.5) * innerWidth,
          Y = tall ? LOW() : (0.5 - (S.cy / VH) * 0.5) * innerHeight,
          lf = X > innerWidth * 0.7,
          l = S.lt > 0.5;
        c.font = `400 12px ${MONO}`;
        c.textBaseline = "middle";
        c.shadowColor = "#000";
        c.shadowBlur = 8;
        [l ? TXT.light : TXT.faster, l ? TXT.still : ""].forEach((t, i) => {
          if (!t) return;
          c.fillStyle = i ? `rgba(239,232,220,${0.92 * o})` : rgba(S.lc, o);
          tall
            ? lit(c, t, 22, Y - 4 + i * 19, 0.4, "left")
            : lit(c, t, X + (lf ? -26 : 26), Y + (l ? i - 0.5 : 0) * 19, 0.4, lf ? "right" : "left");
        });
        c.shadowBlur = 0;
      }
    }
    {
      const o = ss(0.02, 0.3, S.st) * (1 - S.lt) * S.in;
      if (o > 0.02 && e < 0.05) {
        const X = tall ? 22 : ((S.cx / VW) * 0.5 + 0.5) * innerWidth,
          Y = tall ? LOW() : (0.5 - (S.cy / VH) * 0.5) * innerHeight,
          lf = X > innerWidth * 0.7;
        c.font = `400 12px ${MONO}`;
        c.textBaseline = "middle";
        c.shadowColor = "#000";
        c.shadowBlur = 8;
        c.fillStyle = `rgba(255,248,238,${0.9 * o})`;
        const t = TXT.time + " " + (1 - S.st).toFixed(2) + "\u00d7";
        tall ? lit(c, t, 22, Y - 4, 0.4, "left") : lit(c, t, X + (lf ? -26 : 26), Y, 0.4, lf ? "right" : "left");
        c.shadowBlur = 0;
      }
    }
    {
      const o = ss(0.75, 1, S.F) * S.in;
      S.inn = ez(S.inn || 0, o > 0.5 && (S.inh || 0) < 3.4 ? 1 : 0, o > 0.5 && (S.inh || 0) < 3.4 ? 2.2 : 3, 1 / 60);
      if (S.inn > 0.02 && INS[S.iid]) {
        c.font = `400 12px ${MONO}`;
        c.textBaseline = "alphabetic";
        c.shadowColor = "#000";
        c.shadowBlur = 10;
        c.fillStyle = `rgba(255,250,242,${S.inn * Math.min(1, S.F * 1.2) * (S.ht === TXT.hint.pluck ? 1 - S.hint : 1)})`;
        lit(c, INS[S.iid][3], cx, innerHeight - (tall ? 114 : 68), 0.4, "center");
        c.shadowBlur = 0;
      }
    }
    {
      const T = PHONE || S.fing,
        L = NV.u
          ? [["piece", TXT.hint.piece]]
          : [
              ["in", TXT.hint.hold3],
              ["move", TXT.hint.throw],
              ...(T ? [["fall", TXT.hint.fallF]] : []),
              ["top", TXT.hint.top],
              ["deep", T ? TXT.hint.deepT : TXT.hint.deep],
              ["eye", T ? TXT.hint.eyeT : TXT.hint.eye],
            ],
        n = (
          S.ey > 0.02
            ? [
                ["eturn", TXT.hint.float],
                ["str", TXT.hint.pluck3],
                ["ethrow", TXT.hint.letgo],
                ["eout", T ? TXT.hint.outT : TXT.hint.out],
              ]
            : S.tour
              ? [
                  [
                    "tour",
                    T && !S.hd.fall && S.tt > 9 && (S.tt - 9) % 14 < 7
                      ? TXT.hint.fallF
                      : T
                        ? TXT.hint.beginT
                        : TXT.hint.begin,
                  ],
                ]
              : L
        ).find((q) => !S.hd[q[0]] || q[0] === "tour"),
        on =
          S.m3 &&
          e > 0.9 &&
          !(S.tour && S.tt < 1.3) &&
          (S.ey <= 0.02 || S.ey > 0.97) &&
          n &&
          S.gr < 0 &&
          (!NV.u || (inVoid() && !SH.used && !NV.end));
      if (on && S.h3t === n[1]) {
        S.h3i = (S.h3i || 0) + 1 / 60;
        if (S.h3i > 9 && !S.tour) S.hd[n[0]] = 1;
      }
      if (on && S.h3t !== n[1] && (S.h3 || 0) < 0.03) {
        S.h3t = n[1];
        S.h3i = 0;
      }
      const go_ = on && S.h3t === n[1];
      S.h3 = ez(S.h3 || 0, go_ ? 1 : 0, go_ ? 1.6 : 5, 1 / 60);
      if (S.h3 > 0.02 && S.h3t) {
        c.font = `400 12px ${MONO}`;
        c.textBaseline = "alphabetic";
        c.fillStyle = `rgba(239,232,220,${0.7 * S.h3})`;
        lit(c, S.h3t, cx, tall ? 86 : 34, 0.4, "center");
      }
    }
    {
      const T = PHONE || S.fing,
        ins = S.F > 0.75 && S.in >= 1;
      if (ins) {
        S.inh = (S.inh || 0) + 1 / 60;
      } else S.inh = 0;
      const rest =
          OP.m < 2
            ? false
            : ins
              ? S.lt < 0.1 && (S.lit || 0) < 0.8 && S.inh > 0.3
              : S.in >= 1 &&
                e < 0.1 &&
                !S.pf &&
                !S.sh &&
                Math.abs(S.v) < 0.05 &&
                !(S.ring > 0) &&
                S.be < 0.05 &&
                (!tall || ((S.rd || 0) > 4.2 && (S.seen.size > 1 || S.p % NA > 0.5 || S.zd))),
        t = ins
          ? S.iid === 4 && !S.hd.str
            ? STR.sung
              ? TXT.hint.pluck
              : ""
            : T && !S.kb
              ? TXT.hint.finger
              : ""
          : n.a === 13 && !S.spun && S.t > 1
            ? T
              ? TXT.hint.spinT
              : TXT.hint.spin
            : ZR.o > 0.9 && ZR.k > 0.97 && !NV.end && !S.again
              ? T
                ? TXT.hint.againT
                : TXT.hint.again
              : n.a === 3 && LS[3] > 1.0
                ? T
                  ? TXT.hint.fallT
                  : TXT.hint.fall
                : n.a === 12 && !S.left && S.t > 1
                  ? TXT.hint.hand
                  : !S.flew && INS[n.a] && S.t > 1
                    ? TXT.hint.hold
                    : !S.stepped
                      ? WI[0].on && WI[0].a > 0.9
                        ? T
                          ? TXT.hint.visitT
                          : TXT.hint.visit
                        : ""
                      : !S.dragged && !S.m3 && S.seen.size > 2 && (LS[n.a] || 0) > 3
                        ? TXT.hint.drag3
                        : "";
      if (rest && t && !WI.some((w) => w.go)) {
        if (S.ht !== t) {
          S.ht = t;
          S.hint = 0;
        }
        S.hint = ez(S.hint || 0, 1, 1.6, 1 / 60);
      } else S.hint = ez(S.hint || 0, 0, 6, 1 / 60);
      if (S.hint > 0.02 && S.ht) {
        c.font = `400 12px ${MONO}`;
        c.textBaseline = "alphabetic";
        const big = S.F > 0.5 || !S.flew;
        c.font = `400 12px ${MONO}`;
        c.shadowColor = "#000";
        c.shadowBlur = 14;
        c.fillStyle = `rgba(255,248,238,${(S.ht === TXT.hint.pluck ? 1 : big ? 0.8 : 0.62) * S.hint})`;
        tall && S.F <= 0.5
          ? spaced(c, S.ht, 22, LOW(), 0.4, "left")
          : spaced(
              c,
              S.ht,
              cx,
              S.F > 0.5
                ? innerHeight - (t === TXT.hint.pluck || S.ht === TXT.hint.pluck ? (tall ? 114 : 68) : tall ? 92 : 46)
                : 34,
              0.6,
              "center",
            );
        c.shadowBlur = 0;
      }
      S.rd = S.fd < 0.1 && S.p === S.rp && n.a === S.ra ? (S.rd || 0) + 1 / 60 : 0;
      S.rp = S.p;
      S.ra = n.a;
      const so = tall ? 1 - Math.max(S.F > 0.5 ? 0 : cl(S.hint * 1.4), cl(S.be * 1.6), cl(S.lt * 2)) : 1;
      if (Math.abs(so - sayO) > 0.01 || (so === 1 && sayO !== 1)) {
        sayO = so;
        SAYEL.style.opacity = so === 1 ? "" : `calc(var(--q,1)*${so.toFixed(3)})`;
      }
    }
    const L = n.x === 0 ? n.a : -1;
    if (L === 15 && e < 0.05 && S.F < 0.3) {
      const st = LS[15];
      "AUGC".split("").forEach((t, i) => {
        const o = ss(3.0 + i * 0.45, 3.8 + i * 0.45, st);
        if (o < 0.01) return;
        const P = px([((i & 1) - 0.5) * 1.16 + (i & 1 ? 0.5 : -0.5), (0.5 - (i >> 1)) * 1.1 + 0.36, 0]);
        c.font = `300 ${tall ? 17 : 20}px ${MONO}`;
        c.textBaseline = "middle";
        c.fillStyle = rgba(LETC[i], o * 0.8 * (1 - S.be));
        spaced(c, t, P[0], P[1], 0, "center");
      });
    }
  }

  const SHR = [0.7, 1.15, 1.6, 2.05, 2.5, 2.95, 3.4, 3.85, 4.4, 5.0, 5.8];
  function sheet(c, e, hz = 1) {
    const ta = mix(Math.PI / 2, S.tl, e),
      st = Math.sin(ta),
      ct = Math.cos(ta),
      lift = lift3() * e,
      z0 = mix(0, mid3(), e),
      sp = spin(e);
    const W_ = [];
    for (let i = 1; i < NA; i++) {
      const a = ANG(i) + sp,
        G = Math.pow(soft(GROW[i]) / soft(growAt(S.p)), 1.7) * RM;
      const m = DM[i],
        hn = m.y * ct + m.z * st;
      W_.push([
        Math.sin(a) * G + m.x,
        Math.cos(a) * G + m.y * st - m.z * ct,
        (BMASS[i] * (1 + 0.6 * m.h) * m.gr) / (1 + hn * hn * 1.2),
        AGES[i].rgb,
      ]);
    }
    W_.push([0, 0, 1.5]);
    const wv = S.wv && S.t - S.wv[2] < 4 ? S.wv : null,
      wa = wv ? S.t - wv[2] : 0;
    let tn = null,
      tk = 0;
    {
      const X = (S.sx * VW) / S.vz + S.vx,
        Y = (S.sy * VH) / S.vz + S.vy,
        dy = Y - 0;
      const nx = 0,
        ny = ct,
        nz = st,
        o = [0, lift - 0.42 * ct, z0 - 0.42 * st],
        de = [X, Y, -4.2],
        k = (ny * o[1] + nz * (o[2] - 4.2)) / (ny * de[1] + nz * de[2]);
      if (k > 0.2 && k < 2.6 && S.e > 0.05) {
        const hx_ = de[0] * k,
          hy = de[1] * k,
          hz = 4.2 + de[2] * k;
        const v = (hy - o[1]) * st - (hz - o[2]) * ct;
        W_.push([hx_, v, 0.42 * S.e]);
      }
    }
    const P = (x, v) => {
      let d = 0;
      tk = 0;
      for (const w of W_) {
        const a = x - w[0],
          b = v - w[1],
          q = a * a + b * b;
        d += w[2] / (q + (w[3] ? 0.75 : 0.32));
        if (w[3]) {
          const g = (0.5 / (q + 0.35)) * w[2] * 3;
          if (g > tk) {
            tk = g;
            tn = w[3];
          }
        }
      }
      d = Math.min(1.5, d * 0.42) + 0.42;
      if (wv) {
        const r = Math.hypot(x - wv[0], v - wv[1]) - wa * 2.6;
        d += 0.3 * wv[3] * Math.exp(-r * r * 5 - wa * 1.1) * Math.cos(r * 5);
      }
      return px([x, v * st + lift - d * ct, z0 - v * ct - d * st]);
    };
    c.lineWidth = 1;
    const al = ss(0.05, 0.9, e) * hz;
    const seg = (A, B, k) => {
      if (k < 0.006) return;
      k *= clear3((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, A[2]);
      if (k < 0.006) return;
      const g = Math.min(0.85, tk * 0.55);
      c.strokeStyle =
        tn && g > 0.04
          ? `rgba(${mix(190, tn[0] * 255, g) | 0},${mix(200, tn[1] * 255, g) | 0},${mix(255, tn[2] * 255, g) | 0},${k * (1 + g * 1.5)})`
          : `rgba(190,200,255,${k})`;
      c.beginPath();
      c.moveTo(A[0], A[1]);
      c.lineTo(B[0], B[1]);
      c.stroke();
    };
    const fade = (A, r) =>
      al * 0.15 * ss(0.9, 2.2, r) * cl((kz(A[2]) - 0.3) / 0.62) * ss(6.2, 3.2, r) * (A[2] > 3.2 ? 0 : 1);
    for (const r of SHR) {
      let A = null;
      const n = PHONE ? 56 : 96;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU,
          B = P(Math.sin(a) * r, Math.cos(a) * r);
        if (A) seg(A, B, fade(B, r));
        A = B;
      }
    }
    for (let j = 0; j < (PHONE ? 24 : 36); j++) {
      const a = (j / (PHONE ? 24 : 36)) * TAU + sp;
      let A = null;
      for (let r = 0.5; r < 6; r += 0.28) {
        const B = P(Math.sin(a) * r, Math.cos(a) * r);
        if (A) seg(A, B, fade(B, r) * 0.8);
        A = B;
      }
    }
  }
  const LIT = new Uint8Array(360);
  function light() {
    LIT.fill(0);
    const s = S.seen;
    for (let i = 0; i < NA; i++)
      if (s.has(i) && s.has((i + 1) % NA)) {
        const a = ((i * 360) / NA) | 0,
          b = (((i + 1) * 360) / NA) | 0;
        for (let j = Math.floor(a); j < b; j++) LIT[j] = 1;
      }
  }
  let capK = -1;
  function words(dt) {
    if (OP.m < 2 || OP.ti < 3.6) return;
    const n = Math.round(S.p),
      k = mod(n, NA),
      d = Math.abs(S.p - n);
    const show = d < 0.1 && S.in > 0.75 && Math.abs(S.v) < 0.5 && S.map < 0.12 && !WI.some((w) => w.go);
    const her = S.her > 0.35 && S.full > 0 && S.fa === 1;
    const id = wid(k),
      key = show ? id + (her ? 100 : 0) : -1;
    S.fd = ez(S.fd || 0, show ? 0 : 1, 6, dt || 1);
    S.act = ez(
      S.act,
      S.be > 0.1 || S.wd >= 0 || S.pf || S.lt > 0.1 ? 1 : S.touch && Math.hypot(S.mvx, S.mvy) > 0.35 ? 0.62 : 0,
      S.be > 0.1 ? 6 : 1.3,
      dt || 1,
    );
    ROOT.style.setProperty("--q", ((1 - 0.92 * S.act) * (1 - ss(0.1, 0.6, S.F))).toFixed(3));
    if (capK === key && (id === 11 || id === 12) && S.map < 0.1) {
      const [a, b] = id === 12 ? artW() : EVO[Math.round(S.evo || 0)];
      if ($("when").textContent !== a) $("when").textContent = a;
      if ($("sp").textContent !== b) $("sp").textContent = b;
    }
    if (key !== capK) {
      capK = key;
      if (key < 0 || her) {
        ROOT.classList.remove("say");
      }
      if (key < 0) return;
      const g = WD[id],
        put = () => {
          ROOT.style.setProperty("--c", g.c);
          $("when").textContent = g.w;
          if (k) OP.last = k;
          $("nm").textContent = k === 0 && S.zd ? TXT.zero : g.k;
          $("sp").textContent = g.sp;
          $("line").textContent =
            k === 0 && S.zd
              ? ZLINE
              : k === 0
                ? her || S.said
                  ? ((S.said = 1), g.l2)
                  : S.seen.size > 1
                    ? g.l1
                    : g.l
                : g.l;
          ROOT.classList.add("say");
        };
      her
        ? setTimeout(() => {
            if (capK === key) put();
          }, 700)
        : put();
    }
  }
  function arrive(k) {
    if (OP.m < 2) return;
    if (S.map > 0.4) {
      if (S.trv && k && !S.seen.has(k)) {
        S.seen.add(k);
        light();
      }
      if (S.cur !== k) {
        S.cur = k;
        Snd.bell(Snd.SC[k % 10] - 12, 0.05, 0, 1);
      }
      return;
    }
    if (S.cur === k && S.seen.has(k)) return;
    S.cur = k;
    Snd.age(wid(k));
    S.seen.add(k);
    light();
    if ((S.seen.size === NA || (S.seen.has(NA - 1) && S.seen.size > 3)) && k === 0 && !S.full) {
      S.full = 0.001;
      finale();
    }
    S.dw = 0;
    try {
      $("live").textContent = AGES[k].k + ". " + AGES[k].w + ". " + AGES[k].l;
    } catch (e) {}
  }
  function evoStep(dt, id) {
    if (id !== 11) {
      S.evT = 0;
      S.evH = 0;
      S.evo = 0;
      return;
    }
    const tall = VH > 1.6,
      sv = Math.hypot(S.mvx || 0, S.mvy || 0),
      dn = S.touch && !S.evD;
    S.evD = S.touch;
    if ((tall ? dn : S.touch && sv > 0.1) && S.my > -1.15 && S.my < 0.45 && S.F < 0.02) {
      const x = (S.mx - 0.1 + (tall ? (S.evo - 2.5) * 0.62 : 0)) / 0.7 + 2.5;
      if (x > -0.7 && x < 5.7) {
        S.evK = cl(Math.round(x), 0, 5);
        S.evH = tall ? 6 : 4;
      }
    }
    if (S.evH > 0) {
      S.evH -= dt;
      S.evT = S.evK * 5;
    } else S.evT = (S.evT || 0) + (S.F > 0.02 ? 0 : dt);
    S.evo = ez(S.evo || 0, S.evH > 0 ? S.evK : evoE(S.evT), 5, dt);
  }
  function artStep(dt, id) {
    if (S.art === undefined) {
      S.art = S.arK = S.arT = S.arv = 0;
      S.mine = 99;
    }
    for (const h of MY) if (h[4] > 0) h[4] += dt;
    if (id !== 12) {
      S.arT = 0;
      S.arK = 0;
      S.art = 0;
      S.arv = 0;
      S.mine = 99;
      return;
    }
    S.mine += dt;
    const tall = VH > 1.6,
      ed =
        !tall && S.touch && S.F < 0.02 && S.map < 0.05 && !EB.some((b) => b.matches(":hover"))
          ? Math.sign(S.sx) * ss(0.74, 0.95, Math.abs(S.sx))
          : 0,
      mv = Math.hypot(S.mvx || 0, S.mvy || 0);
    if (ed) {
      S.arK = cl(S.arK + ed * dt * 0.55, -1, 3);
      S.arT = 0;
    } else {
      S.arT += dt;
      if (mv > 0.25) S.arT = Math.min(S.arT, 3);
      if (S.mine < 11 || S.F > 0.02 || S.hw >= 0) S.arT = 0;
      const r = Math.round(S.arK);
      if (S.arT > 0.3) S.arK = ez(S.arK, r, 2.5, dt);
      if (S.arT > 8.5) {
        S.arT = 0;
        S.arK = r >= 3 ? -1 : r + 1;
      }
    }
    const d = S.arK - S.art,
      v = cl(d * 1.7, -1.5, 1.5);
    S.arv = ez(S.arv || 0, v, 3, dt);
    S.art = Math.abs(d) < 0.0005 && Math.abs(S.arv) < 0.001 ? S.arK : S.art + S.arv * dt;
  }
  const onGlobe = (x, y) => {
    const q = sc(x, y);
    return here().id === 13 && inWorld() && Math.hypot(q[0] / S.vz + S.vx, q[1] / S.vz + S.vy) < 1.06;
  };
  function globe(dx, dy) {
    const k = 1 / (S.vz * 0.92),
      a = (dx / innerWidth) * 2 * VW * k,
      b = (-dy / innerHeight) * 2 * VH * k,
      o = S.gyw || 0;
    S.gyw = o + a;
    S.gpt = cl((S.gpt || 0) + b, -1.05, 0.95);
    S.eax = (S.eax || 0) + a;
    S.eay = (S.eay || 0) + b;
    S.spun = 1;
    if (Math.floor(S.gyw / 0.42) !== Math.floor(o / 0.42))
      Snd.bell(Snd.SC[mod(Math.floor(S.gyw / 0.42), 8)] - 12, 0.045, S.sx, 0);
  }
  function globeStep(dt) {
    if (S.gl) {
      S.gvx = ez(S.gvx || 0, (S.eax || 0) / dt, 16, dt);
      S.gvy = ez(S.gvy || 0, (S.eay || 0) / dt, 16, dt);
    } else if (S.gvx || S.gvy) {
      S.gvx = cl(S.gvx, -9, 9);
      S.gyw += S.gvx * dt;
      S.gpt = cl(S.gpt + S.gvy * dt, -1.05, 0.95);
      S.gvx = ez(S.gvx, 0, CALM ? 6 : 0.85, dt);
      S.gvy = ez(S.gvy, 0, CALM ? 6 : 2.4, dt);
      if (Math.abs(S.gvx) + Math.abs(S.gvy) < 0.004) S.gvx = S.gvy = 0;
    }
    S.eax = S.eay = 0;
  }
  function leave() {
    let i = 0;
    for (let j = 1; j < 4; j++) if ((MY[j][4] === 0 && MY[i][4] > 0) || (MY[i][4] > 0 && MY[j][4] > MY[i][4])) i = j;
    const tall = VH > 1.6,
      lf = S.sx < 0 ? -1 : 1;
    MY[i] = [S.mx + S.art * 5.4, S.my - 0.04, -lf * (0.05 + 0.28 * rnd()), lf * (tall ? 0.8 : 0.92), 0.001];
    S.mine = 0;
    S.left = 1;
    Snd.air(700, 2600, 0.9, S.sx);
    Snd.bell(40, 0.16, S.sx, 1);
    setTimeout(() => Snd.bell(Snd.SC[2], 0.08, S.sx), 1500);
    pulse(S.mx, S.my, 0.5);
    try {
      env.hands.write(JSON.stringify(MY.filter((h) => h[4] > 0).map((h) => h.slice(0, 4).map((v) => +v.toFixed(3)))));
    } catch (e) {}
  }
  const artW = () => {
    if (S.mine < 9.5) {
      const y = Math.pow(10, Math.log10(67800) * ss(2.2, 7.2, S.mine));
      return [S.mine < 2.2 ? TXT.years(0) : TXT.years(y > 67700 ? 67800 : y), TXT.hand];
    }
    return ART[Math.round(S.art) + 1];
  };
  let idle = 9;
  function push(d) {
    if (OP.m < 2) return;
    if (endPush(d)) return;
    if (S.in < 0.7 || WI.some((w) => w.go)) return;
    S.T += d;
    S.T = cl(S.T, S.p - 1.7, S.p + 1.7);
    idle = 0;
  }
  function go(k) {
    const c = Math.round(S.p),
      d = mod(k - mod(c, NA) + NA / 2, NA) - NA / 2;
    S.jump = c + d;
    S.T = S.jump;
    S.home = S.T;
    idle = 9;
  }
  const nextF = () => {
    const L = S.full ? FO : FO.slice(1);
    let q = L[mod(L.indexOf(S.fa) + 1, L.length)];
    return q;
  };
  function people() {
    if (!D.folk) return false;
    S.fa = S.full ? 1 : FO[1 + (S.fi % 5)];
    S.fb = nextF();
    S.fm = 0;
    S.ft = 0;
    return !!faceT(S.fa);
  }
  function travel(dt, n, k, id) {
    const ok =
      INS[id] &&
      !(id === 4 && S.zd) &&
      S.in >= 1 &&
      OP.ti > 5 &&
      Math.abs(S.p - n) < 0.01 &&
      Math.abs(S.T - n) < 0.05 &&
      S.map < 0.02 &&
      !WI.some((w) => w.go);
    if (
      ok &&
      S.dn &&
      !S.pf &&
      tid != null &&
      moved <= 6 &&
      S.wd < 0 &&
      S.t - S.dn > (S.gl ? 0.26 : id === 12 ? 1.15 : id === 9 && !S.gl ? 0.95 : 0.14)
    ) {
      S.pf = 1;
      S.flew = 1;
    }
    if (!ok || !S.dn) S.pf = 0;
    if (!S.dn) S.hl = 0;
    else if (ok && id === 12 && !S.pf && !S.hl && tid != null && moved <= 6 && S.wd < 0 && S.t - S.dn > 0.22) {
      S.hl = S.dn;
      leave();
    }
    const light = ok && (S.sh || (S.pf && S.lf)),
      on = S.pf || light;
    if (light && S.F > 0.7) {
      S.flew = 1;
      S.lit = (S.lit || 0) + dt;
    }
    S.co = on ? 0.45 : ok ? Math.max(0, (S.co || 0) - dt) : 0;
    const go = on || (S.co > 0 && S.F > 0.3);
    const was = S.F;
    S.lt = ez(S.lt, light ? 1 : 0, light ? 4.2 : 6.0, dt);
    if (S.lt < 0.002) S.lt = 0;
    S.bt = S.lt;
    if (light && !S.lb) {
      S.lb = 1;
      Snd.thud(0.6);
    }
    if (!light) S.lb = 0;
    if (go) {
      if (!S.F) {
        S.ix = S.sx * S.touch * VW;
        S.iy = S.sy * S.touch * VH;
        S.iid = id;
        Snd.thud(0.35);
      }
      S.F = Math.min(1, S.F + dt * (light ? 1.9 : 1.45));
    } else S.F = Math.max(0, S.F - dt * (ok ? 2.1 : 3.4));
    const md = MOOD[S.iid] || "t",
      pr = S.pf && !light;
    S.mt = pr ? S.mt + dt : 0;
    const held = pr && md === "s" && S.mt > 0.72;
    if (held && !S.held) {
      S.held = 1;
      S.stt = 0;
      Snd.still(1);
      Snd.thud(0.8);
      Snd.bell(Snd.SC[7], 0.07, 0, 0);
    }
    if (!held && S.held) {
      S.held = 0;
      Snd.still(0);
      if (!light) Snd.thud(0.35);
    }
    S.st = ez(S.st, held ? 1 : 0, held ? 9 : 3, dt);
    if (S.st < 0.002) S.st = 0;
    S.stt += dt;
    S.os += dt * S.st;
    const beat = Math.pow(0.5 + 0.5 * Math.cos((S.mt * 1.05 - 0.12) * TAU), 3);
    S.fcs = ez(
      S.fcs,
      pr ? (md === "t" ? 1 : md === "s" ? 0.26 : md === "p" ? 0.35 : md === "c" ? 0.3 : 0) : light ? 0.25 : 0,
      2.4,
      dt,
    );
    S.lens = ez(S.lens, pr ? LENS[md] : 1, md === "s" ? 5 : 1.9, dt);
    {
      const c_ = CALM ? 0.3 : 1;
      S.oy = S.st * 0.46 * Math.sin(S.os * 0.42) * c_;
      S.op = S.st * 0.17 * Math.sin(S.os * 0.31) * c_;
      S.ox_ = S.st * 0.55 * Math.sin(S.os * 0.42);
      S.oy_ = S.st * 0.22 * (1 - Math.cos(S.os * 0.31));
    }
    const tgt = light
      ? 30
      : pr
        ? md === "s"
          ? held
            ? 0.1
            : 19
          : md === "t"
            ? 17
            : md === "w"
              ? 8
              : md === "c"
                ? 4.6
                : 3 + 17 * beat
        : S.F > 0
          ? 0.9
          : 0;
    S.fv = ez(S.fv, tgt, light ? 2.6 : pr ? (held ? 13 : md === "p" ? 7 : 3.4) : 1.9, dt);
    S.D += S.fv * dt * mix(1, INS[id]?.[4] ?? 1, cl(S.fv / 7));
    if (S.D > 1800) S.D -= 1800;
    if (S.F > 0) {
      S.ix = ez(S.ix, 0, 2.2, dt);
      S.iy = ez(S.iy, 0, 2.2, dt);
      const cl_ = md === "c",
        a = S.touch * (id === 4 ? 0.22 : cl_ ? 0.5 : 1),
        pr_ = cl_ ? 1.1 : 3.4,
        cr_ = cl_ ? 0.7 : 1.6;
      S.ptx = ez(S.ptx, S.sx * a * VW, pr_, dt);
      S.pty = ez(S.pty, S.sy * a * VH, pr_, dt);
      S.CX = ez(S.CX, S.sx * a * 0.3, cr_, dt);
      S.CY = ez(S.CY, S.sy * a * 0.24, cr_, dt);
      S.it =
        (S.it || 0) + dt * (1 - S.lt) * (1 - S.st) * (pr && md !== "c" ? 1.6 : 1) * (1 + S.tv) * (1 + 1.2 * S.el[0]);
    }
    S.bk = ez(
      S.bk,
      S.F > 0 ? -S.sx * S.touch * (on ? 0.16 : 0.05) + (pr && md === "w" ? 0.16 * Math.sin(S.mt * 0.55) : 0) : 0,
      2,
      dt,
    );
  }
  function ring3(dt) {
    dt = Math.min(dt, 1 / 20);
    const e = S.map;
    if (RV.on) {
      wayRing(dt);
      return;
    }
    if (nvStep(dt)) return;
    if (E3.on && S.m3) return;
    if (e < 0.02 && !S.m3) {
      for (const m of DM) m.x = m.y = m.vx = m.vy = m.h = 0;
      return;
    }
    const c3 = cen3();
    for (let i = 1; i < NA; i++) {
      const m = DM[i],
        g = S.gr === i;
      m.h = ez(m.h, (S.hm === i || g) && e > 0.6 ? 1 : 0, 7, dt);
      if (m.fa > 0) {
        goDown(i, m, dt, c3);
        continue;
      }
      rock(i, m, dt);
      if (m.wt > 0) {
        m.wt -= dt;
        m.sm = 0;
        if (m.wt <= 0) Snd.bell(Snd.SC[i % 10] + 12, 0.07, 0, 1);
      } else m.gr = ez(m.gr, 1, 3.2, dt);
      if (g && !E3.on && moved <= 6 && S.dn && S.t - S.dn > 0.55 && S.map > 0.95) {
        S.gr = -1;
        S.tour = 0;
        S.hd.in = 1;
        map3(0);
        go(i);
        continue;
      }
      if (g) {
        const q = at3(ANG(i), GROW[i]);
        m.z = ez(m.z, S.goz, 7, dt);
        const K = (4.2 - q[2] - m.z) / 4.2,
          X = ((S.sx * VW) / S.vz) * K - q[0],
          Y = ((S.sy * VH) / S.vz) * K - q[1];
        const nx = ez(m.x, cl(X - S.gox, -7, 7), 13, dt),
          ny = ez(m.y, cl(Y - S.goy, -4, 4), 13, dt);
        m.vx = (nx - m.x) / dt;
        m.vy = (ny - m.y) / dt;
        m.x = nx;
        m.y = ny;
        m.vz = 0;
      } else if (m.fly) flyOn(i, m, dt, c3);
      else {
        const L = m.L ? toView(m.L) : [0, 0, 0],
          kf = m.L ? 9 : 20;
        let ax = (L[0] - m.x) * kf,
          ay = (L[1] - m.y) * kf,
          az = (L[2] - m.z) * kf;
        for (const [j, w] of [
          [i - 1, 5],
          [i + 1, 5],
        ]) {
          if (j < 1 || j >= NA || S.gr !== j) continue;
          const o = DM[j];
          ax += (o.x - m.x) * w * 0.5;
          ay += (o.y - m.y) * w * 0.5;
          az += (o.z - m.z) * w * 0.5;
        }
        const q = world3(i);
        for (let j = 1; j < NA; j++) {
          if (j === i || DM[j].fa > 0) continue;
          const o = world3(j),
            dx = q[0] - o[0],
            dy = q[1] - o[1],
            dz = q[2] - o[2],
            d = Math.hypot(dx, dy, dz) || 0.01;
          if (d < 1.05) {
            const f = ((1.05 - d) * 70) / d;
            ax += dx * f;
            ay += dy * f;
            az += dz * f;
          }
        }
        const f = Math.exp(-2.6 * dt);
        m.vx = (m.vx + ax * dt) * f;
        m.vy = (m.vy + ay * dt) * f;
        m.vz = (m.vz + az * dt) * f;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
      }
      const q = world3(i),
        v = Math.hypot(m.vx, m.vy),
        dx = c3[0] - q[0],
        dy = c3[1] - q[1],
        dh = Math.hypot(dx, dy, q[2] - c3[2]),
        dd = Math.hypot(dx, dy) || 1,
        td = 0.42 * ss(2.0, 0.6, dh),
        sv = Math.min(0.34, v * 0.045);
      let X = (m.vx / (v || 1)) * sv,
        Y = (m.vy / (v || 1)) * sv;
      if (X * dx + Y * dy < 0) {
        X = -X;
        Y = -Y;
      }
      X += (dx / dd) * td;
      Y += (dy / dd) * td;
      const sm = Math.min(0.75, Math.hypot(X, Y));
      if (sm > 0.004) {
        m.sx = X / Math.hypot(X, Y);
        m.sy = Y / Math.hypot(X, Y);
      }
      m.sm = ez(m.sm, sm, 11, dt);
      m.sv += (-m.sl * 46 - cl(m.vx, -6, 6) * 1.9 + Math.sin(S.t * 0.7 + i) * 0.25) * dt;
      m.sv *= Math.exp(-1.7 * dt);
      m.sl = cl(m.sl + m.sv * dt, -0.55, 0.55);
    }
    const run = S.m3 && !E3.on && e > 0.8 && S.dn && S.gr < 0 && moved <= 6 && S.t - S.dn > 0.25;
    if (run) S.run = 1;
    S.spinV = ez(S.spinV, run ? 2.8 : 0, run ? 1.8 : 2.6, dt);
    if (S.spinV > 0.02) {
      S.T += S.spinV * dt;
      S.p += S.spinV * dt;
      S.home = S.T;
      S.jump = null;
      idle = run ? 0 : idle;
    }
  }
  function elements(dt, id) {
    const t = elOf(id);
    if (S.eid !== id) {
      S.el = S.el.map((x) => Math.max(0, x - dt * 3.5));
      if (S.el.every((x) => x < 0.01)) {
        S.eid = id;
        S.el = [0, 0, 0, 0, 0];
      }
    } else if (S.map < 0.3) S.el = S.el.map((x, i) => ez(x, t[i] * 1.7, 3.2, dt));
    else S.el = S.el.map((x) => Math.max(0, x - dt * 2));
    panel(id);
  }
  let bT = 0,
    pT = 0,
    boom = 0;
  function step(dt) {
    if (RV.on) wayStep(dt);
    if (OP.m === 2 && OP.ti < 6) OP.ti += dt;
    S.t += dt;
    S.tv = ez(S.tv, S.bd ? S.tp / dt : 0, S.bd ? 12 : 1.5, dt);
    if (!S.bd && Math.abs(S.tv) < 0.05) S.tv = 0;
    S.tp = 0;
    const dw = dt * (1 + S.tv) * (1 - S.lt);
    S.wt += dw;
    if (S.map > 0.02) {
      S.vz = 1;
      S.vx = S.vy = 0;
      S.zu = S.zt = 0;
    } else if (!WI.some((w) => w.go)) {
      if (Math.abs(S.T - S.p) > 0.03) S.zt = 0;
      S.zu = ez(S.zu, S.zt, S.bd ? 14 : OP.ti < 5 || S.ign ? 2.1 : 5, dt);
      const z = Math.exp(S.zu),
        o = S.vz;
      S.vz = z;
      if (S.zt === 0) {
        S.vx = ez(S.vx, 0, 5, dt);
        S.vy = ez(S.vy, 0, 5, dt);
        if (Math.abs(S.zu) < 0.002) {
          S.zu = 0;
          S.vz = 1;
        }
      } else {
        S.vx += S.px / o - S.px / z;
        S.vy += S.py / o - S.py / z;
      }
    }
    S.be = ez(S.be, (S.bd && S.bm) || Math.abs(S.tv) > 1.2 ? 1 : 0, S.bd ? 7 : 2.4, dt);
    S.in = Math.min(1, S.in + dt / (CALM ? 0.6 : OP.m ? 3.6 : 1.4));
    if (OP.m === 0) gate(dt);
    idle += dt;
    S.mapT = S.m3 || (S.drag && moved > 6) || S.fling ? 1 : 0;
    if (S.mapT) S.dragged = 1;
    {
      const q = mod(S.p, NA),
        i = Math.floor(q),
        x = q - i,
        free = !CALM && !S.m3 && !S.drag && !S.fling && !E3.on && !S.tour && !(S.off > 0),
        leg = free && i >= 1 && i < NA - 1 && x > 0.002 && x < 0.998,
        was = S.trv;
      S.trv = leg || (was && free && S.map > 0.02) ? 1 : 0;
      if (S.trv) {
        if (leg) {
          S.lg = i;
          S.lx = x;
        }
        const y = S.lx,
          far = Math.abs(S.T - S.p) > 1.05;
        S.mapT = leg ? (far ? 1 : 0.62 * Math.pow(Math.sin(Math.PI * cl(y)), 1.6)) : 0;
        if (!was) {
          S.fo = 1;
          S.dz = S.dzT = 0;
          Snd.air(180, 900, 1.5, 0);
        }
        S.tilt = S.tiltT = mix(0.34, LEG[S.lg % LEG.length], Math.pow(Math.sin(Math.PI * cl(S.lx)), 2));
      } else if (was) S.tiltT = 0.34;
      S.map = S.trv
        ? cl(ez(S.map, S.mapT, 4.2, dt))
        : cl(S.map + Math.sign(S.mapT - S.map) * Math.min(Math.abs(S.mapT - S.map), dt * (S.mapT ? 1.7 : 1.25)));
      if (S.trv && S.map < 0.004 && S.mapT === 0) S.map = 0;
    }
    if (!(S.ey > 0 && S.m3)) S.tilt = ez(S.tilt, S.tiltT, 8, dt);
    {
      const on = S.m3 && S.touch && !PHONE && !S.fing && !(S.dz > 3);
      S.dz = ez(S.dz, S.m3 ? S.dzT : 0, S.m3 ? (S.tour ? 1.15 : 4.2) : 6, dt);
      S.fo = ez(S.fo || 0, S.m3 ? S.foT || 0 : S.hf ? 1 : 0, S.m3 ? (S.off > 0 ? 5 : S.map < 1 ? 9 : 3.2) : 6, dt);
      if (S.trv) {
        S.hf = 2;
        S.fo = 1 - 0.62 * Math.pow(Math.sin(Math.PI * cl((S.lx - 0.12) / 0.76)), 2);
      } else if (S.map < 0.02 || S.m3 || S.hf === 2) {
        if (!S.m3 && S.map < 0.02) S.fo = 0;
        S.hf = 0;
      }
      if (S.fo < 0.001) S.fo = 0;
      S.yw = ez(
        S.yw,
        (on ? S.sx * -0.1 * (1 - 0.8 * (S.fo || 0)) : 0) +
          (S.m3 && !CALM ? 0.045 * Math.sin(S.t * 0.21) * (1 - (S.fo || 0)) : 0),
        2.6,
        dt,
      );
      S.lk = ez(S.lk || 0, (on ? S.sy * -0.07 : 0) + (S.m3 && !CALM ? 0.022 * Math.sin(S.t * 0.17 + 1) : 0), 2.6, dt);
      S.tl = cl(S.tilt + S.lk, 0.06, 1.52);
      S.tz = -(A < 0.95 ? 9.5 : 5.6) * top3();
    }
    S.me = S.map * S.map * (3 - 2 * S.map);
    eyeStep(dt);
    if (S.fling) {
      S.fling -= dt;
      if (S.fling <= 0) S.fling = 0;
    }
    if (!S.drag && idle > 0.16) {
      const o = S.T - S.home;
      let g = Math.round(S.home + (Math.abs(o) > 0.5 ? o : Math.abs(o) > 0.1 ? Math.sign(o) : 0));
      if (S.jump == null) S.T = ez(S.T, g, 4, dt);
      if (Math.abs(S.T - g) < 0.004) {
        S.T = g;
        S.home = g;
      }
    }
    if (CALM && !S.m3 && !S.drag && OP.m === 2 && Math.abs(S.T - S.p) > 0.02) {
      const d = S.T - S.p,
        far = Math.abs(d) > 1.2;
      if (S.cf || Math.abs(d) < 0.15) S.T = mix(S.T, S.p, Math.min(1, dt * 4));
      else {
        calmTo(S.jump != null || far ? Math.round(S.T) : Math.round(S.p) + Math.sign(d));
        S.T = S.home = S.p;
        S.jump = null;
      }
    }
    const op = S.p,
      mp = (S.map > 0.25 && !S.trv) || S.drag;
    S.hold = S.her > 0.04 && Math.abs(S.T - S.p) > 0.05 && !mp;
    if (mp) S.p = ez(S.p, S.T, S.drag ? 16 : 6, dt);
    else if (!S.hold) {
      const far = Math.abs(S.T - S.p);
      S.p = ez(S.p, S.T, far > 2 ? 1.5 : 2.6, dt);
      const mv = (S.trv ? Math.max(0.62, far * 0.95) : 2.2) * dt;
      S.p = op + cl(S.p - op, -mv, mv);
    }
    if (Math.abs(S.p - S.T) < 0.0015) {
      S.p = S.T;
      S.jump = null;
    }
    S.v = ez(S.v, mp ? 0 : (S.p - op) / dt, 9, dt);
    const n = Math.round(S.p);
    if (Math.abs(S.p - n) < 0.12) arrive(mod(n, NA));
    const k = mod(n, NA),
      id = wid(k);
    travel(dt, n, k, id);
    if (S.tour) S.tt += dt;
    if (S.off > 0) {
      S.off -= dt;
      S.foT = 1;
      if (S.off <= 0) map3(0);
    }
    S.tourE = S.tour || S.off > 0 ? 0.7 : Math.max(0, (S.tourE || 0) - dt);
    ring3(dt);
    shardStep(dt);
    STR.step(Math.min(dt, 0.04));
    SW.step(Math.min(dt, 0.04));
    zeroStep(dt);
    spaceStep(dt);
    elements(dt, id);
    for (let i = 0; i < NA; i++) {
      const d = Math.abs(mod(S.p - i + NA / 2, NA) - NA / 2),
        q = wid(i);
      if (d < 0.12) LS[q] = Math.max(0, LS[q] + dw);
      else if (d > 0.9) {
        LS[q] = 0;
        CU[i] = 0;
      }
    }
    evoStep(dt, id);
    artStep(dt, id);
    globeStep(dt);
    nowStep(dt, id, Math.abs(S.p - n) < 0.02 && Math.abs(S.T - n) < 0.05 && S.in >= 1);
    WI.forEach((w) => {
      if (w.on && w.id >= 0)
        LS[w.id] = w.go ? LS[w.id] + dt * (HOLD[w.id] ? 0.12 : 1) : Math.min(HOLD[w.id] ?? 1e9, LS[w.id] + dt);
    });
    winStep(dt, k, Math.abs(S.p - n) < 0.02 && S.in >= 1 && !S.drag);
    if (Math.abs(S.p) > 0.95) S.born = 1;
    const sx_ = S.sx * VW,
      sy_ = S.sy * VH;
    S.cx = ez(S.cx || 0, sx_, 18, dt);
    S.cy = ez(S.cy || 0, sy_, 18, dt);
    S.plx = ez(S.plx, -S.sx * 0.1, 2.5, dt);
    S.ply = ez(S.ply, -S.sy * 0.07, 2.5, dt);
    const tx = sx_ / S.vz + S.vx,
      ty = sy_ / S.vz + S.vy;
    S.wx = ez(S.wx, cl((tx - S.mx) * 16, -4, 4), 3, dt);
    const heavy = id === 8 ? 3.2 : id === 9 || id === 14 ? 9 : id === 4 ? 11 : 18;
    const ox = S.mx,
      oy = S.my;
    S.mx = ez(S.mx, tx, heavy, dt);
    S.my = ez(S.my, ty, heavy, dt);
    S.mvx = ez(S.mvx, cl((S.mx - ox) / dt, -6, 6), 12, dt);
    S.mvy = ez(S.mvy, cl((S.my - oy) / dt, -6, 6), 12, dt);
    S.e = ez(S.e, S.touch ? 1 : 0, S.touch ? 4 : 1.4, dt);
    const sv = Math.hypot(S.mvx, S.mvy);
    S.fs = ez(S.fs, S.touch ? cl(0.18 + sv * 0.26) : 0, sv > 1 ? 9 : 2.2, dt);
    S.pw = ez(S.pw, 1, 0.8, dt);
    S.lc = S.lc ? v3.mix(S.lc, WD[id].rgb, 1 - Math.exp(-3 * dt)) : WD[id].rgb;
    {
      const tg = id === 8 ? 0.085 * S.e * Math.exp(-Math.pow(Math.hypot(S.mx, S.my) / 0.95, 4)) : 0;
      S.dv += ((tg - S.de) * 22 - S.dv * 5.2) * dt;
      S.de = cl(S.de + S.dv * dt, -0.05, 0.14);
      S.rp = ez(S.rp, id === 8 ? Math.min(0.014, sv * 0.005) : 0, sv > 1 ? 2.4 : 1.0, dt);
    }
    pT -= dt;
    if (S.touch && sv > 0.25 && pT < 0 && S.map < 0.1) {
      pT = 0.035;
      const t = TR[(trI = (trI + 1) % ns)],
        a = rnd() * TAU;
      t.x = S.mx;
      t.y = S.my;
      t.l = 0.85;
      t.vx = S.mvx * 0.22 + Math.cos(a) * 0.1;
      t.vy = S.mvy * 0.22 + Math.sin(a) * 0.1;
    }
    for (const t of TR) {
      if (t.l <= 0) continue;
      t.l -= dt * (id === 4 || id === 6 || id === 7 || id === 3 ? 0.45 : 0.75);
      const r2 = t.x * t.x + t.y * t.y + 0.02,
        r = Math.sqrt(r2),
        ex = t.x - S.mx,
        ey = t.y - S.my,
        e2 = ex * ex + ey * ey + 0.03;
      let ax = 0,
        ay = 0,
        dr = 0.6;
      if (id === 4) {
        ax = (-t.x / r2) * 1.5 - (t.y / r) * 1.1;
        ay = (-t.y / r2) * 1.5 + (t.x / r) * 1.1;
        dr = 0.2;
        if (r < 0.17) t.l = 0;
      } else if (id === 3 || id === 7 || id === 6) {
        ax = (-t.x / r2) * 0.8 - (t.y / r) * 0.5;
        ay = (-t.y / r2) * 0.8 + (t.x / r) * 0.5;
        dr = 0.15;
      } else if (id === 17 || id === 2) {
        ax = (ex / e2) * 0.5;
        ay = (ey / e2) * 0.5;
        dr = 0.3;
      } else if (id === 5) {
        ax = t.x * 1.2;
        ay = t.y * 1.2;
      } else if (id === 9) {
        ay = 0.9;
        ax = Math.sin(S.t * 6 + t.q * 20) * 0.9;
        dr = 2.4;
      } else if (id === 14) {
        ay = 0.7;
        ax = (rnd() - 0.5) * 22;
        dr = 2.6;
      } else if (id === 10 || id === 11) {
        ay = -1.1;
        ax = Math.sin(S.t * 3 + t.q * 20) * 1.4 + 0.3;
        dr = 1.6;
      } else if (id === 12) {
        ay = 0.35;
        dr = 3;
      } else if (id === 15 || id === 13 || id === 0) {
        ax = (rnd() - 0.5) * 46 - (ex / e2) * 0.1;
        ay = (rnd() - 0.5) * 46 - (ey / e2) * 0.1;
        dr = 3;
      } else {
        ax = -ex * 4;
        ay = -ey * 4;
        dr = 1;
      }
      t.vx = (t.vx + ax * dt) * Math.exp(-dr * dt);
      t.vy = (t.vy + ay * dt) * Math.exp(-dr * dt);
      t.x += t.vx * dt;
      t.y += t.vy * dt;
    }
    PU.forEach((q) => {
      q[2] += dt;
      if (q[2] > 3) q[3] = 0;
    });
    {
      const m_ = NV.u
        ? NV.u < NVT.crush
          ? 1 + 0.16 * NV.u
          : NV.u < NVT.seed
            ? 0
            : 1.15
        : id === 3 && S.map < 0.5
          ? 0.22
          : 1;
      Snd.grow(S.zd ? 7 : S.seen.size - (S.seen.has(0) ? 1 : 0), m_);
    }
    S.dw += dt;
    S.cell = ez(
      S.cell,
      id === 8 && Math.abs(S.p - n) < 0.2 && LS[8] > 1.5 ? 1 : 0,
      id === 8 ? 0.55 * (1 + Math.min(6, Math.abs(S.tv) * 0.3)) : 3,
      dt,
    );
    {
      const gx = S.e > 0.1 ? S.mx : 0.5 * Math.sin(S.t * 0.21),
        gy = S.e > 0.1 ? S.my + 0.25 : 0.28 * Math.sin(S.t * 0.33) + 0.35;
      const ax = cl(gx - S.jx, -1.2, 1.2),
        ay = cl(gy - S.jy, -1.2, 1.2),
        pu = 0.4 + 0.9 * Math.pow(0.5 + 0.5 * Math.sin(S.t * 1.7), 2);
      S.jvx = ez(S.jvx, ax * 0.62 * pu, 1.6, dt);
      S.jvy = ez(S.jvy, ay * 0.62 * pu, 1.6, dt);
      S.jx += S.jvx * dt;
      S.jy += S.jvy * dt;
    }
    {
      const f = pmod();
      S.fl =
        f > 0.3 && f < 1 && S.map < 0.2
          ? Math.pow(Math.max(0, 1 - Math.abs(f - 0.58) / 0.17), 2) * 0.62
          : ez(S.fl, 0, 4, dt);
      if (f > 0.52 && f < 0.7 && !S.bang && S.v > 0) {
        S.bang = 1;
        Snd.thud(1);
      }
      if (f < 0.3 || f > 1.2) S.bang = 0;
      const q = LS[id],
        at = id === 17 ? 1.12 : id === 20 ? 1.62 : 0;
      if (at && q > at && !boom) {
        boom = 1;
        S.fl = S.be > 0.2 ? 0.16 : id === 17 ? 0.62 : 0.42;
        Snd.thud(S.be > 0.2 ? 0.4 : 0.9);
        if (id === 17) pulse(0, 0, 0.8);
      }
      if (!at || q < at - 0.1) boom = 0;
    }
    if (S.full && S.full < 1) S.full = Math.min(1, S.full + dt * 0.25);
    {
      const on =
        S.born &&
        (S.full || S.seen.size > 1) &&
        k === 0 &&
        Math.abs(S.p - n) < 0.02 &&
        Math.abs(S.T - n) < 0.05 &&
        S.map < 0.05 &&
        LS[4] > (S.full ? 4 : 2.6) &&
        !S.zd &&
        (S.her > 0.02 || people());
      S.her = cl(S.her + (on ? dt / 2.6 : -dt / 0.5));
      S.lk_ = ZR.o > 0.9 && ZR.k > 0.97 && !NV.end && k === 0 ? (S.lk_ || 0) + dt : 0;
      ROOT.classList.toggle("is-end", S.lk_ > 1.6);
      if (S.her >= 1) {
        S.ft += dt;
        const hold = S.fa === 1 ? 6.5 : 3.2;
        if (S.ft > hold && faceT(S.fb)) {
          S.fm = Math.min(1, S.fm + dt / 2.8);
          if (S.fm >= 1) {
            S.fa = S.fb;
            S.fi++;
            S.fb = nextF();
            S.fm = 0;
            S.ft = 0;
          }
        }
      }
    }
    bT -= dt;
    const sp = Math.hypot(tx - lx, ty - ly);
    if (sp > 0.16 && bT < 0 && S.touch && S.map < 0.2) {
      lx = tx;
      ly = ty;
      bT = 0.17;
      const m = Snd.SC[cl(Math.floor((S.sy * 0.5 + 0.5) * 10), 0, 9) | 0];
      Snd.bell(m - (id === 13 || id === 0 ? 0 : 12), 0.055, S.sx, id === 8 || id === 9 ? 0 : 1);
      if ((id === 5 || id === 13 || id === 17) && sv > 0.5) pulse(S.mx, S.my, 0.5);
    }
    sim(dt);
    Snd.frame(
      S.p,
      Math.min(1, S.fv * 0.13 * S.F) +
        S.spinV * 0.12 +
        Math.abs(S.v) * 0.9 * (S.spinV > 0.1 ? 0 : 1) +
        S.map * 0.15 +
        Math.min(0.7, Math.abs(S.tv) * 0.03 + Math.abs(S.zt - S.zu)),
      k,
      S.e,
    );
    words(dt);
    KEYS.step(dt);
  }
  let lx = 0,
    ly = 0;
  const near = (x, y) => {
    if (OP.m < 2 || ZR.cz > 0.4) return null;
    if (growAt(S.p) < 0.4 || (S.F > 0.5 && (S.pf || S.lt > 0.1))) return null;
    const R = ringR() * S.vz,
      dx_ = x - innerWidth / 2 + (((S.vx * S.vz) / VW) * innerWidth) / 2,
      dy = y - innerHeight / 2 - (((S.vy * S.vz) / VH) * innerHeight) / 2,
      r = Math.hypot(dx_, dy);
    if (Math.abs(r - R - 4) > (PHONE ? 28 : 24)) return null;
    return mod(Math.atan2(dx_, -dy), TAU);
  };
  const nearest = (a) => {
    let b = 1,
      bd = 9;
    for (let i = 1; i < NA; i++) {
      const d = Math.abs(mod(a - ANG(i) + Math.PI, TAU) - Math.PI);
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
    return [b, bd];
  };
  const map_ = () => (S.trv ? 0 : S.map);
  const hitM = (x, y) => {
    let b = -1,
      z = 0;
    if (NV.u) return b;
    for (let i = E3.on ? 1 : 0; i < NA; i++) {
      const q_ = i ? world3(i) : cen3();
      if (i && q_[2] > 3.3) continue;
      const P = px(q_),
        R = (((((i ? 0.44 : 0.62) * P[2] * S.vz) / VW) * innerWidth) / 2) * 1.12;
      if (Math.hypot(x - P[0], y - P[1]) < Math.max(R, PHONE ? 24 : 14) && P[2] > z) {
        z = P[2];
        b = i;
      }
    }
    return b;
  };
  function map3(x, near) {
    S.hf = !x && S.fo > 0.6 ? 1 : 0;
    S.foT = x && near && mod(Math.round(S.p), NA) ? 1 : 0;
    if (S.foT && S.map < 0.02) S.fo = 1;
    S.m3 = x ? 1 : 0;
    S.gr = -1;
    S.dzT = 0;
    S.m3u = 0;
    S.hm = -1;
    S.spinV = 0;
    for (const m of DM) {
      m.L = null;
      m.fly = 0;
      m.w = [];
    }
    const b = $("d3");
    b.setAttribute("aria-pressed", !!x);
    b.setAttribute("aria-label", x ? TXT.hint.to2d : TXT.hint.to3d);
    ROOT.classList.toggle("m3", !!x);
    if (!x) {
      S.T = S.home = S.jump = Math.round(S.T);
      S.cur = -1;
    }
  }
  const deep = (d) => {
    E3.wt = 0;
    E3.dir = Math.sign(d);
    if (inEye()) eyePush(d);
    if (S.foT > 0) {
      const k = S.foT;
      S.foT = Math.max(0, k - Math.abs(d) * 0.55);
      if (d < 0) return;
    }
    const X = edge(),
      o = S.dzT - X;
    S.dzT = cl(S.dzT + d * (1 + top3()) * (o < 0 ? cl(-o * 0.5, 0.34, 1) : 1), -3.2, X + 2.6);
    S.hz = (S.hz || 0) + Math.abs(d);
    if (S.hz > 1.5) S.hd.deep = 1;
  };
  const setDown = (g) => {
    const o = DM[g];
    if (Math.hypot(o.vx, o.vy) > 2.6) {
      const v = cl(Math.hypot(o.vx, o.vy), 0, 8) / Math.hypot(o.vx, o.vy),
        y = o.vy * v;
      o.vx *= v;
      o.vy = y * Math.sin(S.tl);
      o.vz = -y * Math.cos(S.tl);
      o.L = null;
      o.fly = 1;
      o.ft = 0;
      S.hd.move = 1;
      Snd.air(300, 1500, 1.1, S.sx);
      return;
    }
    const h = at3(ANG(g), GROW[g]),
      K = (4.2 - h[2] - o.z) / 4.2,
      m = {
        x: cl(((S.sx * VW) / S.vz) * K - h[0] - S.gox, -7, 7),
        y: cl(((S.sy * VH) / S.vz) * K - h[1] - S.goy, -4, 4),
        z: o.z,
      },
      q = [h[0] + m.x, h[1] + m.y, h[2] + m.z],
      c = cen3();
    if (
      (Math.hypot(q[0] - c[0], q[1] - c[1]) * 4.2) / (4.2 - c[2]) < 0.62 ||
      Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < 1.15
    ) {
      o.b = world3(g);
      o.fa = 0.001;
      Snd.air(1800, 70, 1.4, 0);
      return;
    }
    o.L = toRing(m);
    const a = ANG(g) + spin(1),
      G = Math.pow(soft(GROW[g]) / soft(growAt(S.p)), 1.7) * RM,
      s = Math.sin(S.tl),
      k = Math.cos(S.tl);
    wave(Math.sin(a) * G + m.x, Math.cos(a) * G + m.y * s - m.z * k, 0.7);
    Snd.bell(Snd.SC[g % 10], 0.1, S.sx, 0);
  };
  let dn0 = 0,
    hm0 = 0,
    ty0 = 0,
    tx0 = 0,
    moved = 0,
    tid = null,
    vq = [];
  const aim = (e) => {
    S.sx = (e.clientX / innerWidth) * 2 - 1;
    S.sy = 1 - (e.clientY / innerHeight) * 2;
    S.touch = 1;
    S.hm = map_() > 0.6 && S.gr < 0 && !S.drag ? hitM(e.clientX, e.clientY) : S.gr;
    const a = map_() > 0.1 || e.pointerType !== "mouse" ? null : near(e.clientX, e.clientY);
    S.hw = S.drag || (S.bd && S.bm) ? -1 : S.wd >= 0 ? S.wd : hitW(e.clientX, e.clientY);
    const q = a == null || S.hw >= 0 ? null : nearest(a);
    S.ring = q && q[1] < 0.14 ? q[0] : -1;
    ROOT.style.cursor =
      S.drag || S.gr >= 0
        ? "grabbing"
        : S.hw >= 0 || (map_() > 0.6 && S.hm >= 0)
          ? "pointer"
          : a != null || map_() > 0.3 || (S.touch && onGlobe(e.clientX, e.clientY))
            ? S.gl && moved > 6
              ? "grabbing"
              : "grab"
            : "";
  };
  const stepPx = () => ((((TAU / NA) * RM * 4.2) / 3.95 / VW) * innerWidth) / 2;
  const turn = (e) => {
    const x = e.clientX,
      y = e.clientY,
      X = Math.abs(x - tx0),
      Y = Math.abs(y - ty0);
    if (!S.tax && Math.max(X, Y) > 9) S.tax = Y > X * 1.7 ? 2 : X > Y * 1.7 ? 1 : 3;
    if (S.tour && S.fing && S.tax === 2) {
      if (y < ty0 - 26 && S.tt > 1) {
        S.drag = 0;
        tid = null;
        setOff();
      }
      return;
    }
    if (S.tour && S.tax) S.tour = 0;
    if (S.tax !== 2) S.T = S.p + cl(S.T - S.p, -3, 3) + (x - S.gx) / stepPx();
    if (S.tax !== 1) {
      S.tiltT = cl(S.tiltT + ((y - S.gy) / innerHeight) * 2.5, 0.08, 1.5);
      if (S.tiltT > 0.9) S.hd.top = 1;
    }
    S.gx = x;
    S.gy = y;
    S.jump = null;
    idle = 0;
    vq.push([performance.now(), x]);
    if (vq.length > 6) vq.shift();
  };
  const FG = new Map();
  let pin = 0;
  const bendT = (dx) => {
      S.tp += (dx / innerWidth) * 46;
      S.bent = 1;
      S.bm = 1;
    },
    bendS = (d, x, y) => {
      S.zt = cl(S.zt + d, -0.75, 1.45);
      S.px = x;
      S.py = y;
      S.bent = 1;
      S.bm = 1;
    };
  const sc = (x, y) => [((x / innerWidth) * 2 - 1) * VW, (1 - (y / innerHeight) * 2) * VH];
  const inWorld = () => S.in >= 1 && !S.pf && S.map < 0.05 && mod(Math.round(S.p), NA) > 0 && !WI.some((w) => w.go);
  listen(
    window,
    "pointermove",
    (e) => {
      if (e.pointerType === "mouse" && S.sh && !e.shiftKey) S.sh = 0;
      if (NV.u && !NV.end && (SH.g >= 0 || e.pointerType === "mouse")) {
        aim(e);
        return;
      }
      if (NV.end) {
        aim(e);
        if (e.pointerType !== "mouse" && SH.g < 0) {
          nvPush((-(e.clientY - S.gy) / innerHeight) * 3);
          S.gy = e.clientY;
          moved = 9;
        }
        return;
      }
      if (S.pf && FG.size > 1) {
        if (e.pointerId === tid) aim(e);
        return;
      }
      aim(e);
      if (FG.has(e.pointerId)) FG.set(e.pointerId, [e.clientX, e.clientY]);
      if (FG.size === 2) {
        const [a, b] = [...FG.values()],
          l = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (map_() > 0.3) {
          if (pin) {
            deep(Math.log(l / pin) * 4.2);
          }
          pin = l;
          moved = 9;
          return;
        }
        if (pin && inWorld()) {
          S.bd = 1;
          bendS(Math.log(l / pin), ...sc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2));
        }
        pin = l;
        moved = 9;
        return;
      }
      if (S.gr >= 0) {
        moved = Math.max(moved, Math.hypot(e.clientX - tx0, e.clientY - ty0));
        if (moved > 40) S.hd.move = 1;
        return;
      }
      if (S.pf) return;
      if (S.drag) {
        moved = Math.max(moved, Math.hypot(e.clientX - tx0, e.clientY - ty0));
        if (S.run) return;
        if (moved > 6) {
          S.used = 1;
          if (!S.m3) map3(1);
          E3.on ? eyeTurn(e) : turn(e);
        }
        return;
      }
      if (tid !== e.pointerId) return;
      const dx = e.clientX - S.gx,
        dy = e.clientY - S.gy;
      S.gx = e.clientX;
      S.gy = e.clientY;
      moved = Math.max(moved, Math.hypot(e.clientX - tx0, e.clientY - ty0));
      if (S.wd >= 0) {
        if (moved > 6) {
          const w = WI[S.wd];
          w.tx = cl(w.tx + (dx / innerWidth) * 2 * VW, -VW + 0.12, VW - 0.12);
          w.ty = cl(w.ty - (dy / innerHeight) * 2 * VH, -VH + 0.12, VH - 0.12);
        }
        return;
      }
      if (moved <= 6) return;
      if (S.gl && e.pointerType === "mouse") {
        globe(dx, dy);
        ROOT.style.cursor = "grabbing";
        return;
      }
      if (e.pointerType === "mouse") {
        if (!inWorld()) return;
        S.bd = 1;
        bendT(dx);
        bendS((-dy / innerHeight) * 2.1, ...sc(tx0, ty0));
        return;
      }
      if (!ax) ax = Math.abs(e.clientX - tx0) > Math.abs(e.clientY - ty0) * 1.2 ? "x" : "y";
      if (ax === "x") {
        if (S.gl) globe(dx, dy);
        else if (inWorld()) {
          S.bd = 1;
          bendT(dx * 1.4);
        }
      } else if (!S.zg) push((-dy / innerHeight) * 2.3);
    },
    { passive: true },
  );
  let ax = "";
  listen(window, "pointerdown", (e) => {
    S.keys = 0;
    dn0 = performance.now();
    hm0 = Math.round(S.p);
    if (OP.m < 2 || (RV.on && RV.v < 1.6)) {
      aim(e);
      return;
    }
    if (e.target.closest("button,label,input,a")) return;
    start();
    if (NV.end) {
      aim(e);
      S.gy = e.clientY;
      shardGrab();
      return;
    }
    if (NV.u && (e.pointerType === "mouse" || inVoid())) {
      aim(e);
      if (shardGrab() || e.pointerType === "mouse") return;
    }
    if (e.pointerType !== "mouse") {
      S.fing = 1;
      FG.set(e.pointerId, [e.clientX, e.clientY]);
      pin = 0;
      if (FG.size > 1) {
        if (S.pf || S.run) {
          S.lf = 1;
          return;
        }
        tid = null;
        S.wd = -1;
        S.dn = 0;
        S.gr = -1;
        S.drag = 0;
        S.gl = 0;
        return;
      }
    }
    S.gl = 0;
    aim(e);
    S.dn = S.t || 0.001;
    S.run = 0;
    const m = map_() > 0.3;
    moved = 0;
    ax = "";
    S.zg = onZero() ? 1 : 0;
    ty0 = S.gy = e.clientY;
    tx0 = S.gx = e.clientX;
    vq = [];
    if (m) {
      moved = 0;
      const g = map_() > 0.6 ? hitM(e.clientX, e.clientY) : -1;
      if (g > 0 && E3.on) {
        eyeGrab(g);
        S.goz = DM[g].z;
        S.gr = g;
        S.hm = g;
        tid = e.pointerId;
        Snd.bell(Snd.SC[g % 10] - 12, 0.07, S.sx, 0);
        return;
      }
      if (g > 0) {
        const q = at3(ANG(g), GROW[g]),
          K = (4.2 - q[2] - DM[g].z) / 4.2;
        S.goz = DM[g].z;
        S.gox = ((S.sx * VW) / S.vz) * K - q[0] - DM[g].x;
        S.goy = ((S.sy * VH) / S.vz) * K - q[1] - DM[g].y;
        S.gr = g;
        S.hm = g;
        tid = e.pointerId;
        Snd.bell(Snd.SC[g % 10] - 12, 0.07, S.sx, 0);
        return;
      }
    }
    const w = m ? -1 : hitW(e.clientX, e.clientY);
    if (w < 0 && (m || (e.pointerType === "mouse" && near(e.clientX, e.clientY) != null)) && S.in > 0.9) {
      S.drag = 1;
      S.tax = 0;
      S.fling = 0;
      ROOT.style.cursor = "grabbing";
      try {
        cv.setPointerCapture(e.pointerId);
      } catch (_) {}
    } else {
      S.wd = w;
      S.gl = w < 0 && !m && onGlobe(e.clientX, e.clientY) ? 1 : 0;
      tid = e.pointerId;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch (_) {}
    }
  });
  const up = (e) => {
    shardDrop();
    if (ZR.h && moved <= 10 && e.type === "pointerup") ZR.go = 1;
    if (NV.end) {
      FG.delete(e.pointerId);
      S.gl = S.dn = S.pf = S.drag = S.bd = S.bm = 0;
      S.wd = -1;
      tid = null;
      if (e.pointerType !== "mouse") S.touch = 0;
      return;
    }
    S.gl = 0;
    if (OP.m < 2) {
      if (OP.m === 0 && e.type === "pointerup" && e.target === cv) begin();
      return;
    }
    FG.delete(e.pointerId);
    pin = 0;
    if (S.lf && FG.size === 1) {
      S.lf = 0;
      if (e.pointerId !== tid) return;
    }
    S.lf = 0;
    const fl = S.pf || S.run;
    S.dn = 0;
    S.pf = 0;
    if (S.gr >= 0) {
      const g = S.gr;
      S.gr = -1;
      const fx = e.clientX - tx0,
        fy = e.clientY - ty0;
      if (
        e.pointerType !== "mouse" &&
        !E3.on &&
        performance.now() - dn0 < 320 &&
        Math.abs(fx) > 36 &&
        Math.abs(fx) > Math.abs(fy) * 1.6
      ) {
        const m = DM[g];
        m.L = null;
        m.fly = 0;
        S.tour = 0;
        S.T = S.home = S.jump = Math.round(S.p) + Math.sign(fx);
        S.fling = 0.7;
      } else if (moved <= 6 && e.type === "pointerup" && Math.abs(S.goz - DM[g].z) < 0.2) {
        S.tour = 0;
        map3(0);
        go(g);
      } else E3.on ? eyeThrow(g) : setDown(g);
      tid = null;
      ROOT.style.cursor = "";
      if (e.pointerType !== "mouse") S.touch = 0;
      return;
    }
    if (fl) {
      S.run = 0;
      S.drag = 0;
      S.bd = S.bm = 0;
      tid = null;
      S.wd = -1;
      if (e.pointerType !== "mouse") S.touch = 0;
      return;
    }
    if (FG.size === 0 || e.pointerType === "mouse") {
      S.bd = 0;
      S.bm = 0;
    }
    const w_ = S.wd;
    S.wd = -1;
    if (w_ >= 0 && moved <= 6 && e.type === "pointerup") {
      tid = null;
      dive(w_);
      if (e.pointerType !== "mouse") S.touch = 0;
      return;
    }
    if (S.drag && E3.on) {
      S.drag = 0;
      ROOT.style.cursor = "";
      tid = null;
      if (e.pointerType !== "mouse") S.touch = 0;
      return;
    }
    if (S.drag) {
      S.drag = 0;
      if (moved <= 6) {
        if (map_() < 0.05 && ZR.o > 0.9 && ZR.k > 0.97) tap();
        else if (map_() > 0.6) {
          if (hitM(e.clientX, e.clientY) === 0) {
            map3(0);
            go(0);
          } else if (!E3.on) {
            aim(e);
            const h = onSheet();
            if (h) {
              wave(h[0], h[1], 1.15);
              Snd.thud(0.3);
              Snd.air(260, 900, 1.2, S.sx);
              S.hd.tap = 1;
            }
          }
        } else {
          const a = near(e.clientX, e.clientY);
          if (a != null) go(nearest(a)[0]);
        }
      } else {
        let v = 0;
        if (vq.length > 1) {
          const a = vq[0],
            b = vq[vq.length - 1],
            t = b[0] - a[0];
          if (performance.now() - b[0] < 90 && t > 8) v = (b[1] - a[1]) / t;
        }
        let g = Math.round(S.T + cl((v * 230) / stepPx(), -7, 7));
        if (S.tax !== 2 && g === hm0 && Math.abs(S.T - hm0) > 0.1) g = hm0 + Math.sign(S.T - hm0);
        S.T = S.home = S.jump = g;
        S.fling = 0.55 + Math.min(1.1, Math.abs(g - S.p) * 0.22);
        if (!S.m3) S.tiltT = 0.34;
      }
      S.ring = -1;
      ROOT.style.cursor = "";
    } else if (moved < 6 && e.type === "pointerup" && !e.target.closest("button,label,input,a")) tap();
    tid = null;
    if (e.pointerType !== "mouse") S.touch = 0;
  };
  listen(window, "pointerup", up);
  listen(window, "pointercancel", up);
  listen(document, "pointerleave", () => (S.touch = 0));
  function tap() {
    if (S.hl) return;
    if (ZR.o > 0.9 && ZR.k > 0.97 && !NV.end && S.map < 0.05) {
      ZR.go = 1;
      return;
    }
    if (here().id === 12 && S.F < 0.02 && S.map < 0.05 && S.in >= 1 && Math.abs(S.v) < 0.02) {
      leave();
      return;
    }
    Snd.bell(52, 0.12, S.sx);
    pulse(S.mx, S.my, 1);
  }
  const sideOn = (e) => {
    if (e.ctrlKey || E3.on || S.gr >= 0 || !(S.m3 || S.tour) || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.2)
      return false;
    if (S.tt < 1.2 && S.tour) return true;
    S.tour = 0;
    S.T = S.p + cl(S.T - S.p, -3, 3) - cl(e.deltaX * (e.deltaMode === 1 ? 30 : 1), -220, 220) / stepPx();
    S.jump = null;
    idle = 0;
    return true;
  };
  listen(
    window,
    "wheel",
    (e) => {
      e.preventDefault();
      if (OP.m === 0) {
        RV.wq += Math.abs(e.deltaY) * (e.deltaMode === 1 ? 30 : 1);
        if (RV.wq > 40) begin(1);
        return;
      }
      if (NV.end || NV.guard > 0) {
        nvPush(cl((e.deltaY || 0) * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 500 : 1), -160, 160) / 620);
        return;
      }
      if (NV.u) return;
      if (OP.m === 2 && sideOn(e)) return;
      if (S.tour && S.gr < 0) {
        if (S.tt > 1.2 && Math.abs(e.deltaY) > 2) {
          S.tq = (S.tq || 0) + Math.abs(e.deltaY) * (e.deltaMode === 1 ? 30 : 1);
          if (S.tq > 60) setOff();
        }
        return;
      }
      if (S.tourE > 0) return;
      if (map_() > 0.3) {
        const d = (e.ctrlKey ? -e.deltaY * 6 : e.deltaY) * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 500 : 1);
        if (S.gr >= 0 && E3.on) E3.gd = cl(E3.gd + cl(d, -160, 160) * 0.003, 0.8, 4);
        else if (S.gr >= 0) S.goz = cl(S.goz - cl(d, -160, 160) * 0.0042, -5, 3.2);
        else deep(cl(d, -160, 160) * 0.0042);
        return;
      }
      if (e.ctrlKey) {
        if (inWorld()) bendS(-e.deltaY * 0.012, S.sx * VW, S.sy * VH);
        S.bm = 0;
        return;
      }
      let d = e.deltaY || e.deltaX;
      if (e.deltaMode === 1) d *= 30;
      if (e.deltaMode === 2) d *= 500;
      push(cl(d, -160, 160) / 620);
    },
    { passive: false },
  );
  listen(window, "touchmove", (e) => e.preventDefault(), { passive: false });
  listen(window, "keydown", (e) => {
    if (/^Arrow|^Page/.test(e.key)) S.keys = 1;
    if (OP.m < 2) {
      if (OP.m === 0 && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        begin();
      } else if (OP.m === 0 && /^(Arrow|Page)/.test(e.key)) begin();
      return;
    }
    if (e.target.closest && e.target.closest("button,label,input,a") && (e.key === " " || e.key === "Enter")) return;
    if (e.key === "Shift") {
      S.sh = 1;
      return;
    }
    if (NV.end) {
      if (/^(Arrow|Page| $)/.test(e.key)) {
        e.preventDefault();
        nvPush(/Up|Left/.test(e.key) ? -0.6 : 0.35);
      }
      return;
    }
    if (NV.u) return;
    if (["ArrowDown", "ArrowRight", "PageDown", " ", "Enter"].includes(e.key) && onEnd()) {
      e.preventDefault();
      ZR.go = 1;
      return;
    }
    if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key) && lastStar()) {
      e.preventDefault();
      endGo();
      return;
    }
    if (S.tour && /^Arrow(Left|Right)$/.test(e.key)) S.tour = 0;
    if (S.m3 && !S.tour && /^Arrow(Up|Down)$/.test(e.key)) {
      e.preventDefault();
      deep(e.key === "ArrowUp" ? 0.7 : -0.7);
      return;
    }
    if (S.tour && ["Escape", "Enter", " ", "ArrowDown", "PageDown"].includes(e.key)) {
      e.preventDefault();
      setOff();
      return;
    }
    if (e.key === "Escape" && S.m3) {
      map3(0);
      return;
    }
    const c = Math.round(S.T);
    if (e.key === "Enter" && S.m3) {
      map3(0);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat && tid == null) {
        start();
        S.kb = 1;
        tid = "key";
        moved = 0;
        S.wd = -1;
        S.gl = 0;
        S.dn = S.t || 0.001;
      }
      return;
    }
    if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key)) {
      e.preventDefault();
      if (endAt() && c + 1 > endK()) {
        if (endNow()) {
          S.p = endK();
          endGo();
          return;
        }
        S.T = S.home = S.jump = endK();
        return;
      }
      S.T = c + 1;
      S.home = c + 1;
      S.jump = c + 1;
    } else if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) {
      e.preventDefault();
      S.T = c - 1;
      S.home = c - 1;
      S.jump = c - 1;
    } else if (e.key === "Home") go(0);
  });
  const keyUp = () => {
    if (!S.kb) return;
    S.kb = 0;
    const f = S.pf;
    S.dn = 0;
    S.pf = 0;
    tid = null;
    if (!f && ZR.o > 0.9 && ZR.k > 0.97 && S.map < 0.05) {
      ZR.go = 1;
      return;
    }
    if (!f) dive(0);
  };
  listen(window, "keyup", (e) => {
    if (e.key === "Shift") S.sh = 0;
    if (e.key === "Enter") keyUp();
  });
  listen(window, "blur", () => {
    if (S.kb) {
      S.kb = 0;
      tid = null;
    }
    S.sh = 0;
    S.pf = 0;
    S.dn = 0;
  });
  listen(window, "contextmenu", (e) => e.preventDefault());
  listen($("d3"), "click", () => {
    if (NV.u || NV.end) return;
    if (S.tour) {
      setOff();
      return;
    }
    S.used = 1;
    map3(!S.m3, 1);
    S.tiltT = 0.34;
    if (S.map < 0.02) S.tilt = 0.34;
  });
  const EB = [...env.el("el").querySelectorAll("button")];
  const EI = [0, 1, 3];
  let pid = -1,
    pvw = "",
    eg = null;
  const show_ = (b, x) => {
    b.style.setProperty("--a", x.toFixed(3));
    b.classList.toggle("up", x > 0.01);
    b.setAttribute("aria-valuenow", Math.round(x * 100));
  };
  function panel(id) {
    const on = S.in >= 1 && OP.m === 2 && OP.ti > 4 && S.map < 0.1 && (id !== 4 || S.born) && Math.abs(S.v) < 0.4;
    if (pid !== id && on) {
      pid = id;
      const e = ELS[id],
        K = [WD[id].c, e[1][1], e[2][2], WD[id].c, "#efe8dc"];
      EB.forEach((b, j) => {
        const i = EI[j];
        b.lastChild.textContent = e[i][0];
        b.setAttribute("aria-label", e[i][0]);
        b.style.setProperty("--k", K[i]);
        show_(b, elOf(id)[i]);
      });
      S.pt = S.t;
    }
    const near_ = (S.touch && S.sx < -0.62) || eg || S.t - S.pt < 4.5 || (S.fing && S.t - (S.ptap || -9) < 4);
    const v =
      (on && pid === id ? "on" : "") +
      (near_ && !S.pf && S.lt < 0.1 ? " near" : "") +
      (S.pf || S.lt > 0.1 ? " away" : "");
    if (v !== pvw) {
      pvw = v;
      $("el").className = "bh__dots " + v;
    }
  }
  const setE = (i, x) => {
    const q = elOf(here().id);
    q[i] = cl(x);
    show_(EB[EI.indexOf(i)], q[i]);
    S.ptap = S.t;
    S.slid = 1;
  };
  EB.forEach((b, j) => {
    const i = EI[j];
    listen(b, "pointerdown", (e) => {
      e.stopPropagation();
      start();
      eg = { i, x: e.clientX, v: elOf(here().id)[i], m: 0 };
      EB.forEach((q) => q.classList.toggle("act", q === b));
      try {
        b.setPointerCapture(e.pointerId);
      } catch (_) {}
    });
    listen(b, "pointermove", (e) => {
      if (!eg || eg.i !== i) return;
      const d = e.clientX - eg.x;
      if (Math.abs(d) > 4) eg.m = 1;
      if (eg.m) {
        const o = elOf(here().id)[i];
        setE(i, eg.v + d / 124);
        const n = elOf(here().id)[i];
        if (((n * 8) | 0) !== ((o * 8) | 0))
          Snd.bell(Snd.SC[cl((n * 8) | 0, 0, 9)], 0.045, -0.6, i === 1 || i === 4 ? 1 : 0);
      }
    });
    const off = (e) => {
      if (!eg || eg.i !== i) return;
      if (!eg.m && e.type === "pointerup") {
        const q = elOf(here().id),
          v = q[i] > 0.01 ? 0 : 0.6;
        setE(i, v);
        Snd.bell(Snd.SC[2 + i] - (v ? 0 : 12), 0.1, -0.6, i === 1 ? 1 : 0);
        if (v) pulse(0, 0, 0.6);
      }
      eg = null;
      setTimeout(() => {
        if (!eg) b.classList.remove("act");
      }, 1400);
    };
    listen(b, "pointerup", off);
    listen(b, "pointercancel", off);
    listen(b, "keydown", (e) => {
      const k = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 }[e.key],
        q = elOf(here().id);
      if (k) {
        e.preventDefault();
        e.stopPropagation();
        setE(i, q[i] + k);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        setE(i, q[i] > 0.01 ? 0 : 0.6);
      }
    });
  });
  let started = false;
  function start() {
    if (started) return;
    started = true;
    if (!S.quiet) snd(true);
  }
  function snd(x) {
    const o = Snd.toggle(x);
    if (OP.g) OP.g.gain.setTargetAtTime(o ? 0.9 * Snd.vol : 0, Snd.C.currentTime, 0.08);
    Sonic.turned();
    if (S.cur >= 0) Snd.age(wid(S.cur));
  }
  function pace(ms) {
    if (Q.lock || document.hidden) return;
    Q.avg = mix(Q.avg, Math.min(ms, 80), PHONE ? 0.1 : 0.04);
    if (++Q.n < (PHONE ? 24 : 80)) return;
    if (Q.avg > 21 * TG && (Q.q > 0.28 || (PHONE && DC > 1.2))) {
      if (Q.dn > (PHONE ? 1 : 0) && Q.was < 36 && Q.avg > 31 && Q.avg < 36 && Math.abs(Q.avg - Q.was) < 1.2) {
        TG = 1.75;
        Q.n = 0;
        Q.q = PHONE ? 0.5 : 0.62;
        DC = PHONE ? 1.7 : 1.75;
        IQ.k = PHONE ? 0.78 : 1;
        size();
        return;
      }
      Q.dn = (Q.dn || 0) + 1;
      Q.was = Q.avg;
      const q0 = Q.q;
      Q.q = Math.max(0.28, Q.q * 0.84);
      Q.n = PHONE ? 0 : 36;
      if (!((OP.m === 0 || q0 <= 0.36) && coarser())) sizeBg();
    } else if (Q.avg < 11.5 && Q.q < 0.8) {
      Q.q = Math.min(0.8, Q.q * 1.08);
      Q.n = 0;
      sizeBg();
    }
  }
  let shown = SOFT ? 1 : 0;
  function rehearse() {
    if (shown || OP.m !== 0 || (NXT.on && (NXT.got < NXT.all || NXT.q.length)) || !D.walk) return shown;
    if (PAR && ![PG.bub, DU.p, PG.win].every((p) => gl.getProgramParameter(p.p, PAR.COMPLETION_STATUS_KHR))) return 0;
    shown = 1;
    const keep = {},
      want = { map: 1, me: 1, m3: 1, p: 1, T: 1, tour: 1, tilt: 0.34, tl: 0.34, dz: 0, vz: 1, vx: 0, vy: 0, fo: 0 },
      was = ["ho", "hp", "hf", ...Object.keys(want)];
    for (const k of was) keep[k] = S[k];
    const gr = DM.map((m) => m && m.gr);
    Object.assign(S, want);
    DM.forEach((m) => {
      if (m) m.gr = 1;
    });
    try {
      draw();
    } finally {
      for (const k of was) S[k] = keep[k];
      DM.forEach((m, i) => {
        if (m) m.gr = gr[i];
      });
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
    }
    MK("rehearsed");
    return 1;
  }
  const T_ = (o) => (o && o.tx ? NXT.T[o.tx] || (NXT.T[o.tx] = gl.createTexture()) : o),
    mend = (r) => {
      if (r && r.tx) return T_(r);
      if (r) for (const k in r) if (r[k] && r[k].tx) r[k] = T_(r[k]);
      return r;
    };
  let wn = 0;
  const calmNow = (n) => {
    if (
      OP.m !== 2 ||
      wi >= WARM.length ||
      (S.since || 0) < 3500 ||
      n < wn ||
      S.trv ||
      S.pf ||
      S.F > 0 ||
      Math.abs(S.v) > 0.05
    )
      return false;
    wn = n + (PHONE ? 1600 : 300);
    return true;
  };
  function unpack(ms) {
    if (!NXT.q.length) return;
    const t0 = performance.now();
    gl.activeTexture(gl.TEXTURE12);
    while (NXT.q.length && performance.now() - t0 < ms) {
      const o = NXT.q.shift();
      if (typeof o === "function") {
        o();
        continue;
      }
      const a = o[1].map((v) => (typeof v === "string" ? gl[v] : T_(v)));
      if (o[0] === "texImage3D" && a[9] && a[5] > 4) {
        const [k, l, f, w, h, d, b, F, ty, D_] = a;
        gl.texImage3D(k, l, f, w, h, d, b, F, ty, null);
        const bind = NXT.b3;
        NXT.q.unshift(
          ...Array.from({ length: d }, (_, z) => () => {
            gl.bindTexture(k, bind);
            gl.texSubImage3D(k, l, 0, 0, z, w, h, 1, F, ty, D_, z * w * h * 4);
          }),
        );
        continue;
      }
      if (o[0] === "bindTexture") NXT.b3 = a[1];
      gl[o[0]](...a);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  function next() {
    return new Promise((ok, no) => {
      let w;
      try {
        w = env.worker();
        WORKER.w = w;
        w.postMessage({ phone: PHONE, soft: SOFT, width: innerWidth });
      } catch (e) {
        no(e);
        return;
      }
      w.onerror = (e) => {
        e.preventDefault && e.preventDefault();
        no(e);
      };
      NXT.go = () => {
        NXT.go = null;
        w.postMessage("more");
      };
      w.onmessage = (e) => {
        const { k, r, ops } = e.data;
        if (k === "fail") {
          no(r);
          return;
        }
        if (k === "end") {
          w.terminate();
          return;
        }
        NXT.q.push(...ops, () => {
          const x = mend(r);
          if (k === "walk") D.walk = x;
          else if (k === "wall") base.ARTX = x;
          else if (k[0] === "c") CB[+k[1]] = x;
          else if (k[0] === "f") {
            FTX[+k[1]] = x;
            if (k === "f5") D.folk = 1;
          } else TX[k] = x;
          NXT.got++;
        });
        ok();
      };
    });
  }
  (async () => {
    MK("all js");
    const J = (u) => env.json(u.replace(".json", ""));
    build(4);
    MK("build4");
    if (OP.m === 0) OP.fetch();
    let todo = [],
      all = NXT.all,
      mk1,
      p;
    const ftd = [1, 0, 2, 4, 3, 5];
    const here_ = async () => {
      NXT.on = 0;
      NXT.q = [];
      const r = await Promise.all([J("naledi.json"), J("earth.json"), J("people.json")]);
      p = r[2];
      faceD(r[0]);
      earthD(r[1]);
      walkers(p);
      const fj = J("faces.json")
        .then(folk)
        .catch(() => {});
      if (CAP) await fj;
      todo = [5, 7, 16, 8, 9, 20, 21, 11, 12, 13, 0, 3, "c0", "c1", "c2", "c3", "c4"].filter((i) => !TX[i]);
      mk1 = (i) => (typeof i === "string" ? cityBake(p, +i[1]) : build(i));
      all = todo.length;
      if (CAP) while (todo.length) mk1(todo.shift());
    };
    if (CAP && !QS.has("wk")) await here_();
    else {
      build(5);
      NXT.on = 1;
      next().catch(() => here_());
    }
    if (PAR && !CAP) {
      const t = performance.now();
      while (
        performance.now() - t < 4000 &&
        !["bg", "pts", "down", "up", "fin", "sim"].every((k) =>
          gl.getProgramParameter(PG[k].p, PAR.COMPLETION_STATUS_KHR),
        )
      )
        await new Promise(raf);
    }
    MK(
      "shaders waited " +
        ["bg", "pts", "down", "up", "fin", "sim", "win", "bub"].filter(
          (k) => PAR && !gl.getProgramParameter(PG[k].p, PAR.COMPLETION_STATUS_KHR),
        ),
    );
    if (OP.m === 2) ROOT.classList.add("on");
    if (CAP && !NXT.on) {
      OP.load = 1;
      return;
    }
    let q = performance.now();
    const loop = (n) => {
      const ms = n - q;
      if (SOFT && OP.m === 0 && ms < 200) {
        raf(loop);
        return;
      }
      q = n;
      const hid = held(),
        sh_ = shown;
      if (!hid) (S.F > 0 ? ipace : pace)(ms);
      if (OP.m === 2 && (S.since = (S.since || 0) + ms) > 4500 && NXT.go) NXT.go();
      unpack(OP.m === 0 ? (hid ? 14 : 7) : OP.m === 1 ? 1 : PHONE ? 2 : 4);
      const wr_ = D.walk && (OP.m === 0 || calmNow(n)) ? warm() : false,
        wd_ = wr_ && (OP.m !== 0 || rehearse());
      step(Math.min(SOFT ? 0.25 : 0.05, Math.max(0.001, ms / 1000)));
      if (!hid || shown !== sh_ || !loop.b) {
        loop.b = 1;
        draw();
      }
      if (COLD && OP.m === 0) {
        const e_ = performance.now();
        if (e_ - n > 60 || !loop.c)
          MK(
            "frame took " +
              ((e_ - n) | 0) +
              " gap " +
              (ms | 0) +
              " got " +
              NXT.got +
              " q " +
              NXT.q.length +
              " wh " +
              wh +
              " wi " +
              wi +
              " in " +
              S.in.toFixed(2),
          );
        loop.c = 1;
        if (OP.load >= 1 && !loop.d) {
          loop.d = 1;
          MK("loaded");
        }
      }
      if (OP.m === 0) {
        OP.load =
          1 -
          ((NXT.on ? Math.max(0, NXT.all - NXT.got) : todo.length + (D.walk ? 0 : 9)) + (wd_ || S.t > 22 ? 0 : 2)) /
            (all + 2);
        if (OP.load >= 1) Snd.pre();
      }
      if (mk1 && todo.length && (OP.m === 0 || S.in >= 1 || S.in < 0.05)) mk1(todo.shift());
      else if (!NXT.on && !todo.length && OP.m === 2 && OP.ti > 4 && ftd.length && D.folk && n % 3 < 1)
        faceT(ftd.shift());
      raf(loop);
    };
    raf(loop);
  })();
  listen($("go"), "click", () => begin());
  const Sonic = (() => {
    const b = $("snd"),
      cv = b.querySelector("canvas"),
      lab = b.querySelector("span"),
      c = cv.getContext("2d"),
      Z = 60,
      N = 84,
      ca = (x, a) => `rgba(${x[0] | 0},${x[1] | 0},${x[2] | 0},${a})`;
    let fr = null,
      wv = null,
      m = 0,
      hv = 0,
      hT = 0,
      t = 0,
      pop = 9,
      bass = 0,
      mx = 0,
      my = 0,
      tx = 0,
      ty = 0,
      held = null,
      lT = 0,
      dpr = 0;
    const band = new Float32Array(24);
    const say = () => {
      const o = Snd.on,
        v = Math.round(Snd.vol * 100);
      lab.textContent = o ? (Snd.doze ? TXT.hint.soundTap : TXT.hint.sound + " " + v) : TXT.hint.soundOff;
      b.setAttribute("aria-pressed", !!o);
      b.setAttribute(
        "aria-label",
        o ? TXT.hint.soundLabel(v) : ROOT.classList.contains("gate") ? TXT.hint.soundGate : TXT.hint.soundOff,
      );
    };
    const level = (v) => {
      v = cl(v, 0, 1);
      if (v < 0.03) {
        if (Snd.on) {
          S.quiet = true;
          snd(false);
        }
        Snd.level(0.03);
      } else {
        Snd.level(v);
        started = true;
        S.quiet = false;
        if (!Snd.on) snd(true);
      }
      if (OP.g && Snd.on) OP.g.gain.setTargetAtTime(0.95 * Snd.vol, Snd.C.currentTime, 0.06);
      lT = 1.6;
      say();
    };
    const hear = (dt) => {
      const a = Snd.an;
      if (a && Snd.on) {
        fr = fr || new Uint8Array(a.frequencyBinCount);
        wv = wv || new Uint8Array(a.fftSize);
        a.getByteFrequencyData(fr);
        a.getByteTimeDomainData(wv);
      }
      for (let i = 0; i < 24; i++) {
        let v = 0;
        if (fr && Snd.on) {
          const p = Math.pow(2, (i / 24) * 7.2),
            lo = p | 0,
            hi = Math.max(lo + 1, Math.pow(2, ((i + 1) / 24) * 7.2) | 0);
          for (let j = lo; j < hi; j++) v = Math.max(v, fr[Math.min(fr.length - 1, j)] / 255);
          v = Math.max(0, v - 0.3 + i * 0.01) * 1.5;
        }
        band[i] += (v - band[i]) * Math.min(1, dt * (v > band[i] ? 22 : 5));
      }
      bass += ((band[1] + band[3] + band[5]) / 3 - bass) * Math.min(1, dt * 9);
    };
    function draw(dt) {
      t += dt;
      pop += dt;
      lT -= dt;
      const on = Snd.on,
        w = Math.min(devicePixelRatio || 1, 3);
      if (w !== dpr) {
        dpr = w;
        cv.width = cv.height = Z * w;
      }
      m += ((on ? 1 : 0) - m) * (1 - Math.exp(-dt * 5));
      hv += ((hT || held || lT > 0 ? 1 : 0) - hv) * (1 - Math.exp(-dt * 8));
      mx += (tx * hT - mx) * Math.min(1, dt * 7);
      my += (ty * hT - my) * Math.min(1, dt * 7);
      hear(dt);
      const e = m * m * (3 - 2 * m),
        L = (S.lc || [1, 0.85, 0.66]).map((x) => x * 255),
        R = 10.5 + 1.3 * bass + hv * 1.2;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, Z, Z);
      c.translate(Z / 2 + mx * 2.5, Z / 2 + my * 2.5);
      c.lineJoin = "round";
      const sh = c.createRadialGradient(0, 0, 2, 0, 0, 26);
      sh.addColorStop(0, "rgba(0,0,0,.42)");
      sh.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = sh;
      c.fillRect(-30, -30, 60, 60);
      c.globalCompositeOperation = "lighter";
      if (e > 0.02) {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, R + 7);
        g.addColorStop(0, ca(L, (0.07 + 0.42 * bass) * e));
        g.addColorStop(0.5, ca(L, 0.07 * e));
        g.addColorStop(1, ca(L, 0));
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, R + 7, 0, 7);
        c.fill();
      }
      const M = 7;
      for (let s = 0; s < M; s++) {
        const k = s / (M - 1),
          ph = s * 0.42,
          col = k < 0.5 ? v3.mix(L, [255, 248, 238], k * 2) : v3.mix([255, 248, 238], [130, 150, 255], k * 2 - 1);
        c.beginPath();
        for (let i = 0; i <= N; i++) {
          const u = i / N,
            a = u * TAU,
            f = Math.abs(mod((a * 2) / TAU + s * 0.06, 2) - 1) * 22,
            i0 = f | 0,
            q_ = f - i0,
            bd = mix(band[i0], band[i0 + 1], q_ * q_ * (3 - 2 * q_)),
            wa = wv && on ? (wv[(Math.abs(u - 0.5) * 2 * 150 + s * 9) | 0] - 128) / 128 : 0;
          const d =
            (Math.sin(a * 3 + t * 0.9 + ph) * 1.25 + Math.sin(a * 2 - t * 0.6 - ph * 1.3) * 0.9) * (0.75 + 0.45 * hv) +
            bd * 5 * (0.6 + 0.4 * Math.sin(a * 4 - t * 1.7 + ph)) +
            wa * (1.5 + k * 2);
          const r = R + d,
            A = a + t * 0.16 - Math.PI / 2,
            px = Math.cos(A) * r,
            py = Math.sin(A) * r;
          const lx = (u * 2 - 1) * 13,
            q = u - mod(t * 0.3 + k * 0.05, 1.9),
            ly = Math.exp(-q * q * 190) * (k * 2 - 1) * 3.4;
          const x = mix(lx, px, e),
            y = mix(ly, py, e) + Math.sin(u * Math.PI) * Math.sin(m * Math.PI) * 5;
          i ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.shadowColor = ca(col, 0.9);
        c.shadowBlur = e * 5 * dpr * 0.5;
        c.strokeStyle = ca(col, mix(0.17, 0.5, e));
        c.lineWidth = mix(0.9, 0.6, e);
        c.stroke();
      }
      c.shadowBlur = 0;
      if (pop < 0.9) {
        const k = pop / 0.9;
        c.strokeStyle = ca(L, 0.8 * (1 - k) * (1 - k));
        c.lineWidth = 1;
        c.beginPath();
        c.arc(0, 0, R + 15 * (1 - Math.pow(1 - k, 3)), 0, 7);
        c.stroke();
      }
      if (hv > 0.02) {
        const v = on ? Snd.vol : 0,
          r = 22,
          a0 = Math.PI * 0.75,
          sw = Math.PI * 1.5;
        c.lineWidth = 1;
        c.strokeStyle = `rgba(239,232,220,${0.2 * hv})`;
        c.beginPath();
        c.arc(0, 0, r, a0, a0 + sw);
        c.stroke();
        if (v > 0) {
          c.strokeStyle = ca(L, 0.95 * hv);
          c.beginPath();
          c.arc(0, 0, r, a0, a0 + sw * v * hv);
          c.stroke();
        }
        const a = a0 + sw * v * hv,
          x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        c.fillStyle = ca(L, 0.3 * hv);
        c.beginPath();
        c.arc(x, y, 4, 0, 7);
        c.fill();
        c.fillStyle = `rgba(255,250,242,${hv})`;
        c.beginPath();
        c.arc(x, y, 1.7, 0, 7);
        c.fill();
      }
      c.globalCompositeOperation = "source-over";
      b.classList.toggle("open", hv > 0.4 || Snd.doze);
    }
    listen(b, "pointerenter", (e) => {
      if (e.pointerType === "mouse") hT = 1;
    });
    listen(b, "pointerleave", () => {
      hT = 0;
    });
    listen(b, "pointerdown", (e) => {
      if (e.button) return;
      e.stopPropagation();
      held = { y: e.clientY, x: e.clientX, v: Snd.on ? Snd.vol : 0, m: 0 };
      try {
        b.setPointerCapture(e.pointerId);
      } catch (_) {}
    });
    listen(b, "pointermove", (e) => {
      const r = b.getBoundingClientRect();
      tx = cl(((e.clientX - r.left - r.width / 2) / r.width) * 2, -1, 1);
      ty = cl(((e.clientY - r.top - r.height / 2) / r.height) * 2, -1, 1);
      if (!held) return;
      const d = held.y - e.clientY + (e.clientX - held.x) * 0.6;
      if (Math.abs(d) > 5) held.m = 1;
      if (held.m) level(held.v + d / 130);
    });
    let skip = 0;
    const off = () => {
      if (held && held.m) skip = performance.now();
      held = null;
    };
    listen(b, "pointerup", off);
    listen(b, "pointercancel", off);
    listen(b, "click", () => {
      if (performance.now() - skip < 250 || Snd.doze) return;
      started = true;
      S.quiet = Snd.on;
      if (!Snd.on && Snd.vol < 0.05) Snd.level(1);
      snd();
      lT = 1.2;
    });
    listen(
      b,
      "wheel",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        level((Snd.on ? Snd.vol : 0) - e.deltaY * 0.0012);
      },
      { passive: false },
    );
    listen(b, "keydown", (e) => {
      const k = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key];
      if (k) {
        e.preventDefault();
        e.stopPropagation();
        level((Snd.on ? Snd.vol : 0) + k);
      }
    });
    say();
    return {
      draw,
      turned() {
        pop = 0;
        say();
      },
    };
  })();
  if (!CAP) {
    let q = performance.now();
    const f = (n) => {
      const d = Math.min(0.05, (n - q) / 1000);
      if (d > 0.014 && OP.m > 0) {
        q = n;
        Sonic.draw(d);
      } else if (!OP.m) q = n;
      raf(f);
    };
    raf(f);
  }

  return {
    begin,
    enterNow: () => env.onEnter(WD[wid(mod(OP.last || 1, NA))].id),
    dispose() {
      STOP.abort();
      WORKER.w?.terminate();
      const C = Snd.C;
      if (C) setTimeout(() => void C.close().catch(() => undefined), 600);
      if (C && Snd.on) Snd.toggle(false);
      if (OP.g && C) OP.g.gain.setTargetAtTime(0, C.currentTime, 0.1);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
    /* 시험과 대조에서 상태를 읽는 창구 */
    probe: {
      S,
      DM,
      NV,
      ZR,
      Q,
      E3,
      RV,
      LS,
      WI,
      cen3,
      px,
      world3,
      nearF,
      foW,
      now,
      dateAt,
      map3,
      push,
      go,
      Snd,
      get VW() {
        return VW;
      },
      get VH() {
        return VH;
      },
      get idle() {
        return idle;
      },
      set idle(v) {
        idle = v;
      },
    },
  };
}
