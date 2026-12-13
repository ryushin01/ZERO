import { ASPECT_DOMAINS, ASPECTS, KEYWORDS } from "#entities/card/index.js";
import { ARMAMENTS, ARMAMENT_SLOTS } from "#entities/armament/index.js";
import { BATTLEFIELDS } from "#entities/battlefield/index.js";
import { ARK_FIGURE_COUNT, FIGURES, PANTHEONS } from "#entities/figure/index.js";
import { dailyKey, OBLIVION_MAX, OBLIVION_RULES, readRecordsFile, recordsFile } from "#features/run/index.js";
import { ARK_URL, CREDITS_URL } from "#shared/config/index.js";
import { BEATS, ELEMENTS, h } from "#shared/lib/index.js";

import "./guide-page.css";

// 도움말 화면: 게임 규칙 설명, 용어 풀이, 설정(움직임), 기록 내보내기·불러오기·지우기.
// 대부분이 글이라 코드는 "절(section) 하나를 만드는 도우미"와 맨 아래의 동작들이 전부입니다.
// 절 하나: id는 목차 링크가 가리킬 곳, title은 절 제목(h2)
/** @param {string} id @param {string} title @param {...any} body */
const section = (id, title, ...body) =>
  h(
    "section",
    { class: "guide__section", "aria-labelledby": id },
    h("h2", { id, class: "guide__title serif" }, title),
    ...body,
  );

/** @param {import("#app/render/app.js").PageContext} ctx */
function view(ctx) {
  const motionOn = ctx.settings.motion === "on";
  return h(
    "article",
    { class: "guide" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "display", lang: "en" }, "How to play"),
      h("h1", null, "도움말"),
      h(
        "p",
        null,
        "한 판은 세 장으로 나뉘고, 장마다 보스가 기다립니다. 마지막 보스는 모든 신화가 시작되기 전의 공허, 영(零)입니다.",
      ),
    ),
    h(
      "nav",
      { class: "guide__toc", "aria-label": "도움말 차례" },
      h(
        "ol",
        null,
        [
          ["story", "이야기"],
          ["flow", "한 판의 흐름"],
          ["battle", "전투"],
          ["card", "카드 읽는 법"],
          ["aspects", "여섯 계열"],
          ["elements", "속성과 상성"],
          ["armaments", "신화 무구"],
          ["factions", "세력"],
          ["battlefields", "전장"],
          ["duel", "2인 듀얼"],
          ["skirmish", "피규어 게임"],
          ["records", "서가 복원과 오늘의 신화"],
          ["terms", "용어"],
          ["sources", "자료와 출처"],
          ["settings", "설정"],
        ].map(([id, label]) =>
          h("li", null, h("a", { href: `#/guide`, "data-action": "jump", "data-target": id }, label)),
        ),
      ),
    ),
    section(
      "story",
      "이야기",
      h(
        "p",
        null,
        `세계 신화 도서관 Ark에는 다섯 대륙의 신과 영웅, 아더왕 전설과 천일야화의 인물까지 ${ARK_FIGURE_COUNT}명이 기록되어 있습니다.${FIGURES.length > ARK_FIGURE_COUNT ? ` ZERO는 Ark에 아직 없는 전설의 영웅 ${FIGURES.length - ARK_FIGURE_COUNT}명을 더했습니다.` : ""} 어느 날부터 혼돈의 괴물들이 서가를 갉아먹기 시작했습니다. 기록이 지워진 신은 아무도 기억하지 못하게 되고, 모든 것이 지워지면 세계는 처음의 공허로 돌아갑니다.`,
      ),
      h(
        "p",
        null,
        "당신은 Ark의 사서입니다. 붓(필봉)과 책장(서가)만 들고 시작해, 길에서 만나는 신과 영웅의 기록을 카드로 모아 괴물에 맞섭니다.",
      ),
    ),
    section(
      "flow",
      "한 판의 흐름",
      h(
        "ol",
        { class: "guide__steps" },
        h(
          "li",
          null,
          h("strong", null, "길잡이 신화를 고릅니다. "),
          "그 신화의 신 둘이 처음 덱에 들어오고, 보상에서도 자주 나옵니다.",
        ),
        h(
          "li",
          null,
          h("strong", null, "지도에서 칸을 고릅니다. "),
          "전투, 정예, 사건, 쉼터, 성소가 있습니다. 선으로 이어진 다음 층 칸으로만 갈 수 있습니다.",
        ),
        h(
          "li",
          null,
          h("strong", null, "이기면 카드를 하나 얻습니다. "),
          "정예와 보스는 유물도 줍니다. 덱이 너무 두꺼워지면 원하는 카드가 늦게 나오니 고르는 것도 전략입니다.",
        ),
        h(
          "li",
          null,
          h("strong", null, "세 장의 보스를 모두 물리치면 승리합니다. "),
          "장이 바뀔 때 잃은 체력의 60%를 되찾습니다. 진행은 브라우저에 자동으로 저장됩니다.",
        ),
      ),
    ),
    section(
      "battle",
      "전투",
      h(
        "p",
        null,
        "턴마다 에너지 3과 카드 5장을 받습니다. 카드 왼쪽 위 숫자만큼 에너지를 써서 냅니다. 다 냈으면 ‘턴 끝내기’를 누르세요. 손에 남은 카드는 버려지고, 적이 행동합니다.",
      ),
      h(
        "p",
        null,
        "적 이름 위의 ‘다음 행동’을 보고 막을지 칠지 정하세요. 적을 겨누는 카드를 고르면 적마다 ‘~에게 내기’ 버튼이 나타납니다. 적이 하나뿐이면 바로 냅니다. Esc 키나 ‘취소’로 고르기를 그만둘 수 있습니다.",
      ),
      h(
        "p",
        null,
        "모든 조작은 키보드로 할 수 있습니다. Tab으로 카드와 버튼을 옮겨 다니고, Enter나 Space로 고릅니다. 일어난 일은 화면 낭독기로도 알려 드립니다.",
      ),
    ),
    section(
      "card",
      "카드 읽는 법",
      h(
        "dl",
        { class: "guide__terms" },
        h("dt", null, "비용"),
        h("dd", null, "왼쪽 위 원 안의 숫자. 내는 데 드는 에너지입니다."),
        h("dt", null, "희귀도"),
        h(
          "dd",
          null,
          "Ark에서 그 신화의 첫 번째로 소개된 신은 전설, 두세 번째는 희귀, 나머지는 일반입니다. 전설 카드는 겹선 테두리로 구분합니다.",
        ),
        h("dt", null, "효과"),
        h("dd", null, "가운데 문장. 손에 든 카드는 힘, 약화, 공명을 반영한 실제 수치를 보여 줍니다."),
        h("dt", null, "계열·속성"),
        h(
          "dd",
          null,
          "아래쪽 한자와 낱말. 앞의 계열은 효과의 종류를, 뒤의 속성은 상성을 정합니다. 둘 다 신이 관장하는 영역에서 나옵니다.",
        ),
      ),
    ),
    section(
      "aspects",
      "여섯 계열",
      h(
        "p",
        null,
        "카드 효과는 손으로 정한 것이 아니라, Ark에 적힌 신의 관장 영역에서 계산합니다. 맨 앞에 적힌 영역이 주 계열, 다음으로 다른 계열의 영역이 보조 계열이 됩니다. 번개·천둥의 신은 모든 적을, 폭풍·바람의 신은 두 번 치고, 속임수의 신은 비용이 0이며, 부활·불사의 신은 손에 남습니다.",
      ),
      h(
        "div",
        { class: "guide__table-wrap", role: "region", "aria-labelledby": "aspect-caption", tabindex: "0" },
        h(
          "table",
          { class: "guide__table" },
          h("caption", { id: "aspect-caption" }, "계열별 효과와 해당 영역의 예"),
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", { scope: "col" }, "계열"),
              h("th", { scope: "col" }, "효과"),
              h("th", { scope: "col" }, "영역의 예"),
            ),
          ),
          h(
            "tbody",
            null,
            Object.entries(ASPECTS).map(([key, a]) =>
              h(
                "tr",
                null,
                h(
                  "th",
                  { scope: "row" },
                  h("span", { "aria-hidden": "true", class: "guide__mark" }, a.mark),
                  ` ${a.label}`,
                ),
                h("td", null, a.summary),
                h("td", null, ASPECT_DOMAINS[/** @type {keyof typeof ASPECT_DOMAINS} */ (key)].slice(0, 8).join(", ")),
              ),
            ),
          ),
        ),
      ),
    ),
    // 속성(상성): 공격하는 쪽과 받는 쪽의 속성으로 피해 배율이 정해집니다(shared/lib/element.js).
    section(
      "elements",
      "속성과 상성",
      h(
        "p",
        null,
        "신·영웅·괴물은 모두 속성을 하나씩 가집니다. 신이 관장하는 영역에서 정해지며(바다는 물, 번개는 뇌전, 저승은 어둠), 공격하는 쪽과 받는 쪽의 속성에 따라 피해가 늘거나 줄어듭니다. 피규어 게임에서는 공격 주사위 수가 그만큼 늘거나 줄어듭니다. 사서의 기본 카드와 무구는 속성이 없어 그대로입니다.",
      ),
      h(
        "ul",
        { class: "guide__steps guide__steps--bullets" },
        h("li", null, "무속성(1티어): 유신만 가집니다. 빛·어둠에게 2배, 그 밖의 속성에게 3배를 줍니다."),
        h("li", null, "빛·어둠(2티어): 서로에게 1.5배, 여덟 속성에게 1.5배를 줍니다."),
        h("li", null, "여덟 속성(3티어): 저마다 강한 상대 둘에게 1.5배, 약한 상대 둘에게 0.75배를 줍니다."),
        h("li", null, "낮은 티어가 높은 티어를 치면 한 등급 차이 0.75배, 두 등급 차이 0.5배입니다."),
      ),
      h(
        "div",
        { class: "guide__table-wrap", role: "region", "aria-labelledby": "element-caption", tabindex: "0" },
        h(
          "table",
          { class: "guide__table", "aria-describedby": "element-caption" },
          h("caption", { id: "element-caption" }, "여덟 속성의 상성"),
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", { scope: "col" }, "속성"),
              h("th", { scope: "col" }, "강한 상대(1.5배)"),
              h("th", { scope: "col" }, "약한 상대(0.75배)"),
            ),
          ),
          h(
            "tbody",
            null,
            Object.entries(BEATS).map(([key, wins]) => {
              const info = ELEMENTS[/** @type {keyof typeof ELEMENTS} */ (key)];
              const name = (/** @type {string} */ e) => ELEMENTS[/** @type {keyof typeof ELEMENTS} */ (e)].label;
              const losses = Object.keys(BEATS).filter((other) => BEATS[other].includes(/** @type {any} */ (key)));
              return h(
                "tr",
                null,
                h(
                  "th",
                  { scope: "row" },
                  h("span", { class: "guide__mark", "aria-hidden": "true" }, info.mark),
                  ` ${info.label}`,
                ),
                h("td", null, wins.map(name).join(", ")),
                h("td", null, losses.map(name).join(", ")),
              );
            }),
          ),
        ),
      ),
    ),
    section(
      "armaments",
      "신화 무구",
      h(
        "p",
        null,
        `묠니르, 엑스칼리버, 여의봉처럼 신화와 전설 속 무구 ${ARMAMENTS.length}점이 전투에 나옵니다. 길잡이 신화에 전해지는 무구 하나를 들고 떠나고, 정예를 물리치면 둘 가운데 하나를 더 고를 수 있습니다. 최대 ${ARMAMENT_SLOTS}점까지 듭니다.`,
      ),
      h(
        "p",
        null,
        "무구는 카드처럼 에너지를 써서 휘두르고, 쓰고 나면 몇 턴 쉬어야 다시 쓸 수 있습니다. 지도의 ‘장착하기’로 무구를 신·영웅의 카드에 끼우면, 그 카드를 낼 때 에너지 없이 함께 터집니다. 슬레이프니르·페가수스 같은 탈것과 후긴과 무닌 같은 동반자도 카드에 끼울 수 있고, 오딘과 슬레이프니르처럼 신화 속 짝이면 결속 효과가 붙습니다. 그 턴에 주인 신의 카드를 냈다면 효과가 50% 늘어납니다. 묠니르는 토르와 함께라면 던져도 바로 손으로 돌아옵니다. 바사비 샥티처럼 전투마다 한 번만 쓰는 무구도 있습니다.",
      ),
    ),
    section(
      "factions",
      "세력",
      h(
        "p",
        null,
        "같은 신화의 신을 덱에 3장 모으면 그 신화의 세력이 깨어나고, 5장이면 더 강해집니다. 한국 신화의 ‘홍익인간’은 매 턴 체력을 되찾고, 북유럽 신화의 ‘아스가르드’는 전투를 힘을 얻은 채 시작합니다.",
      ),
      h(
        "p",
        null,
        `지도의 ‘사서의 상태’에서 지금 덱의 세력을, 도감의 ‘세력’ 탭에서 신화 ${PANTHEONS.length}곳의 세력을 모두 볼 수 있습니다.`,
      ),
    ),
    section(
      "battlefields",
      "전장",
      h(
        "p",
        null,
        "한 판은 성역(1장), 신역(2장), 아우터 유니버스(3장)를 지납니다. 장마다 그 영역의 전장 하나에서 싸우는데, 성역은 아발론·아틀란티스처럼 사람의 땅에 남은 전설의 장소, 신역은 올림포스·발할라·하데스의 명계처럼 신들의 거처와 낙원·저승, 아우터 유니버스는 긴눙가가프·카오스처럼 세계가 생기기 전의 공간입니다.",
      ),
      h(
        "p",
        null,
        "전장마다 효과가 하나 있습니다. 발할라에서는 힘을 얻은 채 시작하고, 아틀란티스에서는 턴이 끝날 때마다 바다가 사서와 적을 모두 덮칩니다. 그 전장이 속한 신화권의 카드는 ‘지형 공명’으로 피해·방어·회복·침식이 25% 늘고(공명과 같은 범위), 손에 든 카드에 ‘지형’이라고 표시됩니다.",
      ),
      h(
        "p",
        null,
        `지도 곳곳에 드물게 열리는 균열(裂)은 이차원으로 이어집니다. 다른 영역의 전장이 겹친 곳에서 정예와 싸우고, 이기면 유물 둘 가운데 하나를 고릅니다. 도감의 ‘전장’ 탭에서 전장 ${BATTLEFIELDS.length}곳을 모두 볼 수 있습니다.`,
      ),
    ),
    section(
      "duel",
      "2인 듀얼",
      h(
        "p",
        null,
        "처음 화면의 ‘2인 듀얼’에서 한 기기로 두 사람이 번갈아 둡니다. 각자 전사·도적·마법사·성직자 같은 클래스를 고르면 그 클래스의 계열에 맞는 신·영웅 카드로 덱이 무작위로 짜이고, 클래스마다 능력이 하나씩 붙습니다.",
      ),
      h(
        "p",
        null,
        "공격은 상대에게, 방어와 회복은 자신에게 걸립니다. 차례를 끝내면 상대의 패를 가리는 넘기기 화면이 나오니, 기기를 넘긴 뒤 ‘패 보기’를 누르세요. 상대의 체력을 먼저 0으로 만든 쪽이 이깁니다.",
      ),
    ),
    // 피규어 게임은 처음 화면의 「피규어 게임」으로 들어갑니다(시험 중이라 비밀번호를 묻습니다). 자세한 규칙은 docs/skirmish-rules.md
    section(
      "skirmish",
      "피규어 게임",
      h(
        "p",
        null,
        "육각 판 위에서 신화의 인물들을 움직여 겨루는 두 번째 게임입니다. 신위 24점 안에서 지휘관과 유닛을 골라 군단을 짜고, 혼자서 괴물과 싸우는 원정이나 둘이서 겨루는 대전을 둡니다. 대전은 봇을 상대로 둘 수도 있고, 같은 후보를 놓고 번갈아 뽑는 드래프트로 군단을 짤 수도 있습니다.",
      ),
      h(
        "ul",
        { class: "guide__steps guide__steps--bullets" },
        h(
          "li",
          null,
          "원정은 차례마다 받은 명령으로 유닛을 움직이고, 대전은 유닛을 하나씩 번갈아 움직입니다. 유닛은 이동 한 번과 공격(또는 회복) 한 번을 합니다.",
        ),
        h(
          "li",
          null,
          "공격은 주사위 승부입니다. 4·5는 명중, 6은 막을 수 없는 명중이고, 방어 주사위의 5·6이 명중을 막습니다. 다른 아군과 함께 붙어 치면 협공, 멀리서 달려와 치면 돌격으로 주사위가 늘어납니다.",
        ),
        h(
          "li",
          null,
          "옆 칸에 적이 있으면 교전 중이라 덜 움직이고 붙은 적만 칠 수 있습니다. 숲은 원거리 공격을 막아 주고, 높은 곳은 사거리를 늘리며, 용암은 체력을 깎습니다.",
        ),
        h(
          "li",
          null,
          "신앙은 차례마다, 신전마다, 적을 쓰러뜨릴 때 모입니다. 독려로 명령을 늘리거나, 지휘관의 계열에 따른 권능(돌파·방패의 벽·묘책·소생·저주·천벌)을 씁니다.",
        ),
        h(
          "li",
          null,
          "유닛마다 무구를 다섯 점까지 들고, 늘 붙는 효과는 모두 쌓입니다(무구마다 신위가 듦). 무구는 에너지만큼 신앙을 써서 휘두를 수 있습니다(행동 하나). 피해 무구는 막을 수 있는 명중, 방어 무구는 수호가 되며, 휘두른 무구만 쉬는 라운드가 지나야 다시 휘두릅니다.",
        ),
        h(
          "li",
          null,
          "판을 고를 때 「명령 카드 덱」을 켜면, 유닛을 깨울 때마다 그 유닛의 명령 카드나 전술 카드를 냅니다. 손은 차례마다 5장까지 채우고, 쓰지 않을 카드는 버려 신앙 1로 바꿉니다.",
        ),
        h("li", null, "상대 지휘관을 쓰러뜨리면 이깁니다. 원정은 우두머리 괴물을, 대전은 신전 셋을 차지해도 이깁니다."),
      ),
      h(
        "p",
        null,
        "판은 칸마다 버튼이라 화살표로 칸을 옮기고 Enter로 고르며 Esc로 풉니다. 그 위의 입체 판에서는 인물을 색이 다른 막대로 보이며, 움직임을 끄면 입체 판 없이 둡니다.",
      ),
    ),
    section(
      "records",
      "서가 복원과 오늘의 신화",
      h(
        "p",
        null,
        "판을 거듭하며 덱에 넣은 신은 Ark의 서가에 복원됩니다. 도감에서 복원한 신에는 ‘복원’ 표시가 붙고, 모두 가운데 몇 명을 되찾았는지 볼 수 있습니다. 판이 끝나면 이번에 새로 복원한 신을 알려 드립니다.",
      ),
      h(
        "p",
        null,
        "‘오늘의 신화’는 한국 시간 날짜로 정한 같은 길잡이 후보와 같은 지도로 모두가 겨루는 도전입니다. 하루에 여러 번 도전할 수 있고 가장 좋은 결과가 남습니다. 결과 화면의 ‘결과 복사하기’로 기록을 나눌 수 있습니다.",
      ),
      h(
        "p",
        null,
        `자유 도전에서 이기면 다음 ‘망각 단계’가 열립니다(최고 ${OBLIVION_MAX}단계). 새 기록을 시작할 때 고르고, 단계가 오를수록 아래 규칙이 하나씩 쌓입니다. 오늘의 신화는 모두 같은 조건으로 겨루므로 늘 0단계입니다.`,
      ),
      // 번호가 곧 단계입니다.
      h(
        "ol",
        { class: "guide__steps", "aria-label": "망각 단계별 규칙" },
        OBLIVION_RULES.slice(1).map((rule) => h("li", null, rule)),
      ),
    ),
    section(
      "terms",
      "용어",
      h(
        "dl",
        { class: "guide__terms" },
        KEYWORDS.map((k) => [h("dt", null, k.term), h("dd", null, k.text)]),
      ),
    ),
    section(
      "sources",
      "자료와 출처",
      h(
        "p",
        null,
        "신과 영웅, 신화의 소개는 ",
        h(
          "a",
          { href: ARK_URL, target: "_blank", rel: "noopener" },
          "세계 신화 도서관 Ark",
          h("span", { class: "sr-only" }, " (새 창)"),
        ),
        "에서 가져왔습니다. 카드·괴물·전장·무구 그림은 그 신화를 그린 옛 회화·판화·삽화로, 모두 Wikimedia Commons의 퍼블릭 도메인 또는 CC 라이선스 자료입니다. 그림과 글꼴, 참고한 글의 저작자·사용 허락·원본은 화면 대신 ",
        h(
          "a",
          { href: CREDITS_URL, target: "_blank", rel: "noopener" },
          "README의 출처",
          h("span", { class: "sr-only" }, " (새 창)"),
        ),
        "에 모았습니다.",
      ),
      h("p", null, "괴물과 유물, 사건은 여러 신화와 민담에서 가져온 이야기를 게임에 맞게 다시 쓴 것입니다."),
    ),
    section(
      "settings",
      "설정",
      h(
        "p",
        { class: "guide__setting" },
        h(
          "button",
          {
            type: "button",
            class: "button",
            "data-action": "toggle-motion",
            "aria-pressed": motionOn ? "true" : "false",
          },
          "움직임 효과",
          h("span", { "aria-hidden": "true" }, motionOn ? " · 켜짐" : " · 꺼짐"),
        ),
        h(
          "span",
          { class: "muted" },
          "처음 화면의 도는 고리와 카드 등장 효과를 멈춥니다. 운영체제에서 동작 줄이기를 켜 두었다면 처음부터 꺼져 있습니다.",
        ),
      ),
      h(
        "p",
        { class: "guide__setting" },
        h("button", { type: "button", class: "button", "data-action": "export-records" }, "기록 파일로 저장"),
        h("button", { type: "button", class: "button", "data-action": "import-records" }, "기록 불러오기"),
        // 파일 고르기 창은 위의 버튼이 엽니다. (보이지 않는 입력이라 초점을 받지 않음)
        h("input", {
          type: "file",
          id: "records-file",
          accept: "application/json,.json",
          hidden: true,
          "aria-label": "기록 파일",
          "data-input": "records-file",
        }),
        h(
          "span",
          { class: "muted" },
          "진행은 이 브라우저에만 저장됩니다. 기기를 바꾸거나 사이트 데이터를 지우기 전에 기록(서가 복원, 판 수, 망각 단계, 지난 판, 오늘의 신화)을 파일로 저장해 두고 새 브라우저에서 불러오세요. 진행 중인 판은 담지 않습니다.",
        ),
      ),
      h(
        "p",
        null,
        "브라우저의 ‘홈 화면에 추가’(또는 ‘앱 설치’)로 ZERO를 앱처럼 열 수 있습니다. iPhone·iPad에서는 홈 화면 앱이 Safari와 따로 저장하므로, 설치하기 전에 진행 중인 판을 끝내고 ‘기록 파일로 저장’한 뒤 앱에서 ‘기록 불러오기’로 옮기세요.",
      ),
      h(
        "p",
        { class: "guide__setting" },
        h("button", { type: "button", class: "button", "data-action": "reset-records" }, "기록 지우기"),
        h(
          "span",
          { class: "muted" },
          `지금까지 ${ctx.records.runs}판, 승리 ${ctx.records.wins}, 서가 복원 ${ctx.records.seen.length}명. 진행 중인 판과 기록을 이 브라우저에서 지웁니다.`,
        ),
      ),
    ),
  );
}

/** @type {import("#app/render/app.js").Page} */
// 도움말 화면의 규약 객체. actions는 클릭, inputs는 입력(파일 고르기)을 받습니다.
export const guidePage = {
  title: () => "도움말",
  surface: () => "light",
  context: () => "도움말",
  view,
  actions: {
    jump: (_ctx, el) => {
      const target = document.getElementById(/** @type {string} */ (el.dataset.target));
      if (!target) return;
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: document.body.dataset.motion === "on" ? "smooth" : "auto", block: "start" });
    },
    "toggle-motion": (ctx) => {
      const motion = ctx.settings.motion === "on" ? "off" : "on";
      ctx.setSettings({ motion });
      ctx.announce(motion === "on" ? "움직임 효과를 켰습니다." : "움직임 효과를 껐습니다.");
    },
    "reset-records": (ctx) => {
      if (!window.confirm("진행 중인 판과 지금까지의 기록을 지울까요? 되돌릴 수 없습니다.")) return;
      ctx.setRun(null);
      ctx.resetRecords();
      ctx.announce("기록을 지웠습니다.");
    },
    "export-records": (ctx) => {
      // 기록 내보내기: 기록을 보기 좋은 JSON 글자로 만들고(들여쓰기 2칸), 그것을 담은 임시 파일 주소(Blob URL)를 만들어
      // 보이지 않는 링크를 눌러 내려받게 합니다. 서버 없이 브라우저만으로 파일을 만드는 표준 방법입니다.
      const text = JSON.stringify(recordsFile(ctx.records, ctx.settings), null, 2);
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `zero-records-${dailyKey()}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      // 브라우저가 받기를 시작할 시간을 둔 뒤 주소를 거둡니다.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      ctx.announce("기록을 파일로 저장했습니다.");
    },
    "import-records": () => {
      /** @type {HTMLInputElement | null} */ (document.getElementById("records-file"))?.click();
    },
  },
  inputs: {
    "records-file": (ctx, el, event) => {
      // 파일을 고르면 input과 change가 함께 오므로 change에서 한 번만 읽습니다.
      if (event.type !== "change") return;
      // 기록 불러오기: 고른 파일을 글자로 읽어(file.text()는 Promise) 검사한 뒤, 바꿔도 되는지 물어보고 바꿉니다.
      const file = el.files?.[0];
      el.value = "";
      if (!file) return;
      const failed = () =>
        ctx.announce(
          "기록 파일을 읽지 못했습니다. ZERO의 ‘기록 파일로 저장’으로 만든 .json 파일인지 확인한 뒤 다시 불러와 주세요.",
        );
      file
        .text()
        .then((text) => {
          const loaded = readRecordsFile(text);
          if (!loaded) return failed();
          const r = loaded.records;
          const question = `지금 기록을 파일의 기록(${r.runs}판, 승리 ${r.wins}, 서가 복원 ${r.seen.length}명, 망각 ${r.oblivion}단계)으로 바꿉니다. 진행 중인 판은 그대로 둡니다. 계속할까요?`;
          if (!window.confirm(question)) return;
          ctx.batch(() => {
            ctx.setRecords(r);
            if (loaded.settings) ctx.setSettings(loaded.settings);
          });
          ctx.announce("기록을 불러왔습니다.");
        })
        .catch(failed);
    },
  },
};
