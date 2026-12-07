// 피규어 게임의 판 결과 집계. 판이 끝날 때마다 놀이 방식·시나리오별로 판 수와 이긴 수(대전은 플레이어 1이 이긴 수)를 더합니다.
// 백오피스의 「피규어 게임」 화면이 같은 브라우저 저장소를 읽어 보여 줍니다(서버 없음).
import { STORAGE_KEYS } from "#shared/config/index.js";
import { storage } from "#shared/lib/index.js";

/** @typedef {Record<string, { played: number, won: number }>} SkirmishStats 열쇠는 "놀이 방식:시나리오"(예: expedition:hunt) */

/** 저장된 집계(없거나 모양이 틀리면 빈 집계) @returns {SkirmishStats} */
export function readStats() {
  const saved = storage.read(STORAGE_KEYS.skirmishStats, {});
  /** @type {SkirmishStats} */
  const out = {};
  if (!saved || typeof saved !== "object") return out;
  for (const [key, value] of Object.entries(saved))
    if (value && Number.isInteger(value.played) && Number.isInteger(value.won))
      out[key] = { played: value.played, won: value.won };
  return out;
}

/**
 * 끝난 판 하나를 더합니다.
 * @param {{ mode: string, scenario?: string, winner: 0 | 1 | null }} state
 */
export function recordResult(state) {
  const stats = readStats();
  const key = `${state.mode}:${state.scenario ?? (state.mode === "versus" ? "duel" : "hunt")}`;
  const entry = stats[key] ?? { played: 0, won: 0 };
  stats[key] = { played: entry.played + 1, won: entry.won + (state.winner === 0 ? 1 : 0) };
  storage.write(STORAGE_KEYS.skirmishStats, stats);
}
