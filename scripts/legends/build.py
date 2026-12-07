"""
ZERO 전설 확장 데이터를 만듭니다.

    python3 scripts/legends/build.py

- data.py의 영어 위키백과 제목이 실제로 있는지 위키백과 API로 확인하고,
  한국어 문서가 있으면 그 주소를, 없으면 영어 문서 주소를 wiki로 씁니다.
- 기존 계열에 더하는 인물은 그 계열의 Ark 인물 뒤 순서로 붙입니다.
- 결과: scripts/legends/legends.json (원본). 게임이 쓰는 것만 담은 파일은 pnpm legends(또는 pnpm sync:ark)가 만듭니다.
"""
# 표준 라이브러리만 씁니다: json(읽고 쓰기), pathlib(경로), sys(인수·종료), urllib(주소 만들기·요청)
import json
import pathlib
import sys
import urllib.parse
import urllib.request

# 저장소 맨 위 폴더(이 파일에서 두 단계 위). 같은 폴더의 data.py를 가져올 수 있게 찾는 길에 이 폴더를 더합니다.
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import data  # noqa: E402

# 위키백과 API는 누가 부르는지 밝힌 User-Agent를 요구합니다.
UA = {"User-Agent": "ZERO-legends-build/1.0 (https://github.com/ryushin01/ZERO)"}


def wiki_links(titles):
    """영어 제목 → (정규화된 제목, 한국어 제목 또는 None). 없는 문서는 결과에 없습니다."""
    out = {}
    # 한 번에 40개씩 묻습니다(API가 한 요청에 받는 제목 수에 한도가 있음).
    for i in range(0, len(titles), 40):
        batch = titles[i : i + 40]
        q = urllib.parse.urlencode({
            "action": "query", "format": "json", "redirects": 1, "prop": "langlinks",
            "lllang": "ko", "lllimit": "max", "titles": "|".join(batch),
        })
        req = urllib.request.Request(f"https://en.wikipedia.org/w/api.php?{q}", headers=UA)
        res = json.load(urllib.request.urlopen(req, timeout=30))
        q_ = res["query"]
        # 물어본 제목 → 위키백과가 고쳐 준 제목. 정규화(normalized: 대소문자·밑줄)와 넘겨주기(redirects)를 차례로 따라갑니다.
        mapping = {t: t for t in batch}
        for n in q_.get("normalized", []):
            mapping = {k: (n["to"] if v == n["from"] else v) for k, v in mapping.items()}
        for r in q_.get("redirects", []):
            mapping = {k: (r["to"] if v == r["from"] else v) for k, v in mapping.items()}
        pages = {p["title"]: p for p in q_["pages"].values()}
        for orig, final in mapping.items():
            page = pages.get(final)
            if not page or "missing" in page:
                continue
            # 그 문서의 한국어판 제목(없으면 None). next(…, None): 조건에 맞는 첫 값을 꺼내고 없으면 None
            ko = next((l["*"] for l in page.get("langlinks", []) if l["lang"] == "ko"), None)
            out[orig] = (final, ko)
    return out


# 한국어 위키백과에 그 제목의 문서가 있는지('ko:제목'으로 바로 가리킨 것을 확인)
def ko_exists(title):
    q = urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "titles": title})
    req = urllib.request.Request(f"https://ko.wikipedia.org/w/api.php?{q}", headers=UA)
    pages = json.load(urllib.request.urlopen(req, timeout=30))["query"]["pages"].values()
    return all("missing" not in p for p in pages)


# 위키백과 문서 주소. 띄어쓰기는 밑줄로, 한글은 %로 바꿉니다(quote).
def url(lang, title):
    return f"https://{lang}.wikipedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}"


def main():
    # Ark에서 가져온 인물 목록. 계열마다 가장 큰 순서 번호를 구해, 새 인물을 그 뒤에 붙입니다.
    ark = json.loads((ROOT / "src/entities/figure/data/figures.json").read_text())
    next_order = {}
    for f in ark:
        next_order[f["pantheonSlug"]] = max(next_order.get(f["pantheonSlug"], 0), f["order"])

    # 확인할 영어 제목(인물의 열 번째 칸과 계열의 en). 'ko:'로 시작하는 것은 한국어 문서를 바로 가리키므로 따로 확인합니다.
    titles = [t for t in [f[9] for f in data.FIGURES] + [p["en"] for p in data.PANTHEONS] if not t.startswith("ko:")]
    links = wiki_links(titles)
    ko_titles = [t[3:] for t in [f[9] for f in data.FIGURES] if t.startswith("ko:")]
    ko_missing = [t for t in ko_titles if not ko_exists(t)]
    # 없는 제목이 있으면 무엇이 없는지 알려 주고 멈춥니다(틀린 링크를 데이터에 남기지 않으려고).
    if ko_missing:
        print("한국어 위키백과에 없는 제목:", ko_missing)
        sys.exit(1)
    missing = [t for t in titles if t not in links]
    if missing:
        print("위키백과에 없는 제목:", missing)
        sys.exit(1)

    # 한국어 문서가 있으면 그 주소를, 없으면 영어 문서 주소를 씁니다.
    def wiki(title):
        if title.startswith("ko:"):
            return url("ko", title[3:])
        final, ko = links[title]
        return url("ko", ko) if ko else url("en", final)

    pantheons = []
    # 계열: 확인용 칸(en)을 빼고 wiki 주소를 더합니다.
    for p in data.PANTHEONS:
        item = {k: v for k, v in p.items() if k != "en"}
        item["wiki"] = wiki(p["en"])
        pantheons.append(item)

    figures = []
    # 인물: data.py의 한 줄(튜플)을 이름 붙은 칸으로 풀어, 순서 번호와 wiki 주소를 더합니다.
    for slug, pantheon, name, name_en, epithet, domains, summary, description, rarity, en in data.FIGURES:
        next_order[pantheon] = next_order.get(pantheon, 0) + 1
        figures.append({
            "slug": slug, "pantheonSlug": pantheon, "name": name, "nameEn": name_en, "epithet": epithet,
            "domains": domains, "summary": summary, "description": description, "order": next_order[pantheon],
            "rarity": rarity, "wiki": wiki(en),
        })

    out = ROOT / "scripts/legends/legends.json"
    # ensure_ascii=False: 한글을 \uXXXX로 바꾸지 않고 그대로 씁니다. 끝에 줄바꿈을 둡니다.
    out.write_text(json.dumps({"pantheons": pantheons, "figures": figures}, ensure_ascii=False, indent=2) + "\n")
    ko = sum(1 for f in figures if "ko.wikipedia" in f["wiki"])
    print(f"계열 {len(pantheons)}, 인물 {len(figures)} (한국어 위키 {ko}, 영어 위키 {len(figures) - ko})")
    print("게임이 쓰는 파일은 pnpm legends로 다시 만듭니다.")


# 이 파일을 직접 실행했을 때만 main()을 부릅니다(다른 파일이 가져올 때는 부르지 않음).
if __name__ == "__main__":
    main()
