// 출처 전체 목록(docs/credits.md)을 데이터에서 만듭니다.
//
//   pnpm credits
//
// 화면에는 출처를 적지 않고 README의 출처 표와 이 목록에 모읍니다.
// 게임 그림(scripts/illustrations/credits.json), Ark 소장 그림(art.json), 무구의 고증 자료(sources)와 Ark 유물의 출전(lore.json),
// 전장의 소개 자료(source)가 바뀌면 다시 만들어야 하며, `pnpm illustrations`와 `pnpm sync:ark`도 끝에서 이 목록을 다시 씁니다.
// 데이터와 목록이 어긋나면 credits.test.js가 실패합니다.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// 저장소 맨 위 폴더
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// 만드는 파일과, 게임 그림의 출처 원본
export const CREDITS_FILE = join(root, "docs/credits.md");
const ILLUSTRATION_CREDITS = "scripts/illustrations/credits.json";

// 저장소 기준 경로의 JSON 파일을 읽습니다.
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

/** @param {unknown} text */
// 표 칸에 넣을 글: 줄바꿈과 여러 칸 띄어쓰기를 한 칸으로 줄이고, 세로 막대(|)는 칸 구분으로 읽히지 않게 \|로 바꿉니다.
// String(text ?? ""): 값이 없으면 빈 글로
const cell = (text) =>
  String(text ?? "")
    .replace(/\s+/g, " ")
    .replace(/\|/g, "\\|")
    .trim();

// 사용 허락 이름의 한글 표기. 여기 없는 것(CC BY-SA 4.0 등)은 원래 이름 그대로 씁니다.
const LICENSE_LABEL = {
  "Public domain": "퍼블릭 도메인",
  "No restrictions": "제한 없음",
  "Copyrighted free use": "자유 이용 허락",
};

/** @param {{ license: string, licenseUrl: string | null }} credit */
// 사용 허락 칸. 허락 문서 주소가 있으면 링크로 만듭니다.
const license = ({ license, licenseUrl }) => {
  const label = LICENSE_LABEL[license] ?? license;
  return licenseUrl ? `[${cell(label)}](${licenseUrl})` : cell(label);
};

/** @param {string | null} name */
// 저작자를 알 수 없는 자료("Unknown author" 등)는 '작자 미상'으로 적습니다.
const artist = (name) => (!name || /^unknown/i.test(name) ? "작자 미상" : cell(name));

/** @param {string} url */
// 참고 글의 주소를 보고 링크 이름을 정합니다.
const referenceLabel = (url) =>
  url.includes("namu.wiki") ? "나무위키" : url.includes("en.wikipedia") ? "영어 위키백과" : "위키백과";

/** @param {string[]} urls */
// 참고 링크들을 " · "로 잇습니다. decodeURI 뒤 encodeURI: 한글 주소가 이미 %로 바뀌어 있든 아니든 같은 모양으로 맞춥니다.
const references = (urls) => urls.map((url) => `[${referenceLabel(url)}](${encodeURI(decodeURI(url))})`).join(" · ");

// 출처 목록 Markdown을 만듭니다(파일로 쓰지 않고 글로 돌려줌 — 테스트가 지금 파일과 견줌).
export async function renderCredits() {
  const figures = readJson("src/entities/figure/data/figures.json");
  const art = readJson("src/entities/figure/data/art.json");
  const { ARMAMENTS, HIDDEN_ARMAMENTS } = await import("../src/entities/armament/model/armaments.js");
  const { BATTLEFIELDS } = await import("../src/entities/battlefield/model/battlefields.js");
  // slug → 한글 이름. Map은 열쇠로 값을 찾는 묶음입니다.
  const nameOf = new Map(figures.map((f) => [f.slug, f.name]));

  // ① Ark 소장 그림: 인물마다 한 줄
  const artRows = Object.entries(art).map(
    ([slug, a]) =>
      `| ${cell(nameOf.get(slug) ?? slug)} | ${cell(a.title)} | ${artist(a.credit.artist)} | ${license(a.credit)} | [Wikimedia Commons](${a.credit.sourceUrl}) |`,
  );
  const { TUNED_LORE } = await import("../src/entities/armament/model/tuned-lore.js");
  // ② 무구 고증 자료: 무구에 직접 적힌 것이 없으면 손으로 쓴 이야기(TUNED_LORE)의 것을 씁니다.
  const sourcesOf = (arm) => arm.sources ?? TUNED_LORE[arm.id]?.sources ?? [];
  const arms = [...ARMAMENTS, ...HIDDEN_ARMAMENTS].filter((arm) => sourcesOf(arm).length);
  const armRows = arms.map((arm) => `| ${cell(arm.name)} | ${references(sourcesOf(arm))} |`);

  // ③ Ark 유물에서 온 무구: 이야기는 Ark의 기록을 그대로 쓰고, Ark가 적은 출전을 함께 적습니다.
  const relicLore = readJson("src/entities/armament/data/lore.json");
  const arkArms = ARMAMENTS.filter((arm) => arm.ark && relicLore[arm.ark]);
  const arkArmRows = arkArms.map(
    (arm) => `| ${cell(arm.name)} | ${cell(relicLore[/** @type {string} */ (arm.ark)].source)} |`,
  );
  // ④ 전장 소개 자료
  const fieldRows = BATTLEFIELDS.map((field) => `| ${cell(field.name)} | ${references([field.source])} |`);

  // ⑤ 카드·괴물·전장·무구 그림 (pnpm illustrations가 만든 credits.json)
  const { ENEMIES } = await import("../src/entities/enemy/model/enemies.js");
  const { BASIC_CARDS } = await import("../src/entities/card/model/build.js");
  // 그림 열쇠("figure:zeus", "enemy:hydra" 등)의 종류마다 id → 이름 표
  const subject = {
    figure: nameOf,
    enemy: new Map(ENEMIES.map((e) => [e.id, e.name])),
    field: new Map(BATTLEFIELDS.map((f) => [f.id, f.name])),
    arm: new Map([...ARMAMENTS, ...HIDDEN_ARMAMENTS].map((a) => [a.id, a.name])),
    card: new Map(BASIC_CARDS.map((c) => [c.id, c.name])),
  };
  // 종류의 한글 이름
  const KIND = { figure: "카드", enemy: "괴물", field: "전장", arm: "무구", card: "기본 카드" };
  // credits.json이 아직 없으면(그림을 받기 전) 빈 목록으로 둡니다.
  const illustrations = existsSync(join(root, ILLUSTRATION_CREDITS)) ? readJson(ILLUSTRATION_CREDITS) : {};
  const illustrationRows = Object.entries(illustrations).map(([key, a]) => {
    // "figure:zeus" → kind "figure", id "zeus"
    const [kind, id] = key.split(":");
    const name = `${KIND[kind]} ${subject[kind]?.get(id) ?? id}`;
    return `| ${cell(name)} | ${cell(a.title)}${a.date ? ` (${cell(a.date)})` : ""} | ${artist(a.artist)} | ${license(a)} | [Wikimedia Commons](${a.page}) |`;
  });

  // ⑥ 교체 그림(art/custom): 옆 JSON에 출처를 적지 않았으면 허락을 받아 실은 그림으로 적습니다.
  const { scanCustom } = await import("./custom-art.mjs");
  const customRows = scanCustom().map(({ key, meta }) => {
    const [kind, id] = key.split(":");
    const name = `${KIND[kind]} ${subject[kind]?.get(id) ?? id}`;
    const source = meta.source ? `[원본](${meta.source})` : "";
    return `| ${cell(name)} | ${cell(meta.title)} | ${cell(meta.artist ?? "작가")} | ${cell(meta.license ?? "허락을 받아 실은 그림")} | ${source} |`;
  });
  // 교체 그림이 없으면 절을 만들지 않습니다.
  const customSection = customRows.length
    ? [
        `## 교체 그림 (${customRows.length}점)`,
        "",
        "같은 대상의 Commons 그림 대신 쓰는 그림입니다(`art/custom/`, `pnpm art`).",
        "",
        "| 대상 | 작품 | 저작자 | 사용 허락 | 원본 |",
        "| --- | --- | --- | --- | --- |",
        ...customRows,
        "",
      ]
    : [];

  // ⑦ 3D 모델(public/models/<인물>/, public/tiles/<지형>/): 폴더의 credit.json을 읽습니다. 폴더째 바꿔 넣으면 출처도 함께 바뀝니다.
  const modelRows = [
    ["public/models", "인물"],
    ["public/tiles", "육각 칸"],
  ].flatMap(([dir, kind]) =>
    existsSync(join(root, dir))
      ? readdirSync(join(root, dir), { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && existsSync(join(root, dir, entry.name, "credit.json")))
          .toSorted((a, b) => a.name.localeCompare(b.name))
          .map((entry) => {
            const m = readJson(`${dir}/${entry.name}/credit.json`);
            const note = m.note ? ` (${cell(m.note)})` : "";
            return `| ${kind} ${cell(entry.name)} | ${cell(m.title)}${note} | ${cell(m.artist)} | ${cell(m.license)} | ${m.source ? `[원본](${m.source})` : ""} |`;
          })
      : [],
  );
  const modelSection = modelRows.length
    ? [
        `## 3D 모델 (${modelRows.length}점)`,
        "",
        "피규어 게임의 3D 판에 쓰는 모델입니다(`docs/assets.md`).",
        "",
        "| 대상 | 모델 | 저작자 | 사용 허락 | 원본 |",
        "| --- | --- | --- | --- | --- |",
        ...modelRows,
        "",
      ]
    : [];

  // 문서 한 편을 줄 목록으로 만들고 줄바꿈으로 잇습니다. ...rows 는 표의 내용 줄을 그 자리에 펼쳐 넣습니다.
  return [
    "# 출처",
    "",
    "ZERO가 쓰는 외부 자료의 전체 목록입니다. 화면에는 출처를 적지 않고 [README의 출처](../README.md#출처)와 이 목록에 모읍니다.",
    "",
    "> 이 파일은 `pnpm credits`가 데이터에서 만듭니다. 직접 고치지 말고 데이터를 고친 뒤 다시 만드세요.",
    "",
    `## 카드·괴물·전장·무구 그림 (${illustrationRows.length}점)`,
    "",
    "게임 화면의 그림입니다. 그 신화를 그린 옛 회화·판화·삽화와 박물관 소장품을 Wikimedia Commons에서 골라 `pnpm illustrations`로 받아 줄였습니다(`scripts/illustrations/picks.json`). CC BY-SA 그림을 줄인 파일은 같은 라이선스를 따릅니다.",
    "",
    "| 대상 | 작품 | 저작자 | 사용 허락 | 원본 |",
    "| --- | --- | --- | --- | --- |",
    ...illustrationRows,
    "",
    ...customSection,
    ...modelSection,
    `## Ark 소장 그림 (${artRows.length}점)`,
    "",
    "카드 상세의 'Ark 소장 자료'입니다. [Ark](https://ark-ryushin01.ryushin01.workers.dev)가 Wikimedia Commons에서 고른 자료를 그대로 받아 씁니다.",
    "",
    "| 신·영웅 | 자료 | 저작자 | 사용 허락 | 원본 |",
    "| --- | --- | --- | --- | --- |",
    ...artRows,
    "",
    `## 무구 고증 자료 (${armRows.length}점)`,
    "",
    "무구의 이야기와 생김새를 쓸 때 참고한 글입니다. 글은 게임에 맞게 새로 썼습니다.",
    "",
    "| 무구 | 참고 |",
    "| --- | --- |",
    ...armRows,
    "",
    `## Ark 유물에서 온 무구 (${arkArmRows.length}점)`,
    "",
    "이야기(유래·힘·대가)는 [Ark](https://ark-ryushin01.ryushin01.workers.dev)의 유물 기록을 그대로 받아 쓰고(`pnpm sync:ark`), 수치는 유물의 생김새와 주인의 관장 영역에서 계산합니다. 아래는 Ark가 밝힌 출전입니다.",
    "",
    "| 무구 | 출전 |",
    "| --- | --- |",
    ...arkArmRows,
    "",
    `## 전장 소개 자료 (${fieldRows.length}곳)`,
    "",
    "| 전장 | 참고 |",
    "| --- | --- |",
    ...fieldRows,
    "",
  ].join("\n");
}

// docs/credits.md를 다시 씁니다.
export async function writeCredits() {
  writeFileSync(CREDITS_FILE, await renderCredits());
}

// 이 파일을 직접 실행했을 때만 파일을 씁니다.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeCredits();
  console.log("docs/credits.md를 다시 만들었습니다.");
}
