// 장면이 쓰는 자료의 주소와 읽는 방법. 파일은 인트로를 볼 때만 받습니다.
import { storage } from "#shared/lib/index.js";
import { STORAGE_KEYS } from "#shared/config/index.js";

const earthUrl = new URL("./data/earth.json", import.meta.url).href;
const facesUrl = new URL("./data/faces.json", import.meta.url).href;
const nowUrl = new URL("./data/naledi.json", import.meta.url).href;
const peopleUrl = new URL("./data/people.json", import.meta.url).href;
const scoreUrl = new URL("./data/score.mp3", import.meta.url).href;

const URLS = { earth: earthUrl, faces: facesUrl, naledi: nowUrl, people: peopleUrl };

/** score.mp3는 원본 곡의 이 자리(초)부터 잘라 두었습니다(앞부분은 쓰지 않음). */
export const SCORE_CUT = (359 * 1152) / 44100;

/** @param {string} url */
const get = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
};
/** @param {keyof typeof URLS} name */
export const json = (name) => get(URLS[name]).then((r) => r.json());
export const score = () => get(scoreUrl).then((r) => r.arrayBuffer());
export const createWorker = () => new Worker(new URL("./worker.js", import.meta.url), { type: "module" });

/** 동굴 벽에 남긴 내 손자국. 이 브라우저에만 저장합니다(글자 그대로 주고받음). */
export const hands = {
  read: () => JSON.stringify(storage.read(STORAGE_KEYS.skirmishHands, [])),
  /** @param {string} text */
  write: (text) => storage.write(STORAGE_KEYS.skirmishHands, JSON.parse(text)),
};
