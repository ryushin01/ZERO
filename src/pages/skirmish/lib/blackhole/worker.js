// 입자 만들기를 화면과 떨어진 곳(웹 워커)에서 합니다. 그리는 쪽이 멎지 않아, 기다리는 동안에도 원이 매끄럽게 돕니다.
// 여기의 gl은 가짜입니다: 부탁받은 일을 적기만 하고, 화면 쪽이 나중에 한 장면에 조금씩 진짜로 합니다.
import { createBase } from "./base.js";

const earthUrl = new URL("./data/earth.json", import.meta.url).href;
const facesUrl = new URL("./data/faces.json", import.meta.url).href;
const nowUrl = new URL("./data/naledi.json", import.meta.url).href;
const peopleUrl = new URL("./data/people.json", import.meta.url).href;

/** @type {[string, any[]][]} */
let jobs = [];
let textures = 0;
const fakes = { createTexture: () => ({ tx: ++textures }), getExtension: () => null, getParameter: () => 0 };
// 대문자 이름은 WebGL의 상수라 이름째 적어 두고(화면 쪽이 값으로 바꿈), 나머지는 부른 일로 적습니다.
const recorder = new Proxy(
  {},
  {
    get: (_, name) =>
      fakes[name] ?? (/^[A-Z]/.test(String(name)) ? name : (...args) => void jobs.push([String(name), args])),
  },
);

/** 지금까지 적은 일과 결과를 화면 쪽에 넘깁니다. @param {string | number} key @param {any} [result] */
function send(key, result) {
  const moved = new Set();
  for (const [, args] of jobs) for (const a of args) if (ArrayBuffer.isView(a)) moved.add(a.buffer);
  self.postMessage({ k: key, r: result, ops: jobs }, { transfer: [...moved] });
  jobs = [];
}
/** @param {string} url */
const json = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${url}: ${r.status}`))));

/** @type {() => void} */
let more = () => undefined;
const asked = new Promise((resolve) => (more = () => resolve(undefined)));

async function make({ phone, soft, width }) {
  const base = createBase({ gl: recorder, phone, soft, calm: false, width, canvas: () => new OffscreenCanvas(8, 8) });
  jobs = [];
  const [face, earth, people] = await Promise.all([json(nowUrl), json(earthUrl), json(peopleUrl)]);
  base.faceD(face);
  base.earthD(earth);
  send("walk", base.walkers(people));
  for (const i of [7, 16, 8, 9, 20, 21, 11]) send(i, base.build(i));
  base.wallT();
  send("wall", base.ARTX);
  for (const i of [12, 13, 0, 3]) send(i, base.build(i));
  // 나머지(도시의 사람들과 다른 얼굴)는 들어와 둘러본 뒤에 만듭니다.
  await asked;
  base.CREW.forEach((_, i) => send(`c${i}`, base.cityBake(people, i)));
  send("f1", base.faceT(1));
  const faces = await json(facesUrl).catch(() => null);
  if (faces) {
    base.folk(faces);
    for (const i of [0, 2, 4, 3, 5]) send(`f${i}`, base.faceT(i));
  }
  self.postMessage({ k: "end" });
}

self.onmessage = ({ data }) => {
  if (data === "more") more();
  else make(data).catch((error) => self.postMessage({ k: "fail", r: String(error) }));
};
