// 자동 동기화(.github/workflows/sync-ark.yml)가 바뀐 내용을 CHANGELOG.md의 오늘 날짜 항목에 한 줄로 남깁니다.
//
//   node scripts/changelog-sync.mjs <동기화 요약 파일> <Ark 커밋>
//
// 요약(pnpm sync:ark의 SYNC_SUMMARY)에서 새로 들어온 것('새 N: …')만 골라 적고, 없으면 기존 기록을 고쳤다고 적습니다.
// 버전은 1.2.3에 고정되어 있으므로 날짜 제목(## YYYY-MM-DD, 한국 시각) 아래에 붙입니다(scripts/version.test.js).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// 저장소 맨 위 폴더. 이 파일(scripts/…)의 폴더에서 한 단계 위입니다.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHANGELOG = join(root, "CHANGELOG.md");

/** @param {string} summary */
// 요약 줄에서 새로 들어온 것만 골라 한 줄로 만듭니다.
// 요약 줄의 모양: "- 인물 475명 (새 2: 가, 나)" → "인물 2(가, 나)"
export function changelogLine(summary, arkCommit) {
  const added = summary
    .split("\n")
    // match: 정규식에 맞으면 [전체, 괄호 1, 괄호 2, …] 배열을, 아니면 null을 돌려줍니다.
    // (.+?): 종류 이름 / \d+\S*: 전체 수와 단위 / (\d+): 새로 들어온 수 / (.+): 이름 목록
    .map((line) => line.match(/^- (.+?) \d+\S* \(새 (\d+): (.+)\)$/))
    // 새로 들어온 것이 없는 줄(맞지 않은 줄)은 뺍니다.
    .filter((match) => match !== null)
    .map((match) => `${match[1]} ${match[2]}(${match[3]})`);
  // 새로 들어온 것이 하나도 없으면 "있던 기록을 고친 동기화"입니다.
  const what = added.length ? `새로 들어옴 — ${added.join("; ")}` : "기존 기록을 Ark에 맞춤";
  return `- Ark 자동 동기화(ryushin01/Ark@${arkCommit}): ${what}`;
}

// 오늘(한국 시각) 날짜 제목 아래에 줄을 붙입니다. 제목이 없으면 맨 위 항목 앞에 만듭니다.
export function addToChangelog(text, line, today) {
  const heading = `## ${today}`;
  // 오늘 제목이 이미 있으면 그 바로 아래(가장 위)에 줄을 넣습니다.
  if (text.includes(`${heading}\n`)) return text.replace(`${heading}\n\n`, `${heading}\n\n${line}\n`);
  // 없으면 첫 날짜 제목 앞에 오늘 제목을 새로 만듭니다(최신 항목이 위).
  const first = text.indexOf("\n## ");
  return `${text.slice(0, first + 1)}${heading}\n\n${line}\n\n${text.slice(first + 1)}`;
}

// 이 파일을 직접 실행했을 때만 CHANGELOG.md를 고칩니다(테스트가 함수만 가져다 쓸 수 있게).
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [summaryFile, arkCommit] = process.argv.slice(2);
  // "sv-SE"(스웨덴) 형식은 YYYY-MM-DD라 날짜 제목에 그대로 쓸 수 있습니다. timeZone으로 한국 날짜를 구합니다.
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
  const line = changelogLine(readFileSync(summaryFile, "utf8"), arkCommit);
  writeFileSync(CHANGELOG, addToChangelog(readFileSync(CHANGELOG, "utf8"), line, today));
  console.log(line);
}
