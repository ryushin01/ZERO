"""OFL 예약 이름이 있는 글꼴을 줄인 파일의 이름표(name 표)를 새 이름으로 바꿉니다.
build-fonts.mjs가 설정에 "rename": true인 글꼴을 만든 뒤 부릅니다.

    pip install fonttools brotli
    python3 scripts/fonts/rename-font.py <새 이름> <woff2 파일...>
"""

# sys.argv: [이 파일 경로, 새 이름, 파일 1, 파일 2, …]
import sys

# fontTools: 글꼴 파일을 읽고 고치는 파이썬 라이브러리
from fontTools.ttLib import TTFont


def main() -> None:
    # 첫 인수는 새 글꼴 이름, 나머지는 고칠 파일들
    family, files = sys.argv[1], sys.argv[2:]
    for path in files:
        # 저장 시각을 새로 적지 않아, 다시 만들어도 같은 파일이 나오게 함
        font = TTFont(path, recalcTimestamp=False)
        # name 표의 2번 칸은 모양 이름(Regular, Bold 등)입니다. 없으면 Regular로 봅니다.
        style = font["name"].getDebugName(2) or "Regular"
        for record in font["name"].names:
            # name 표의 칸 번호: 1 글꼴 이름, 4 전체 이름, 16·21 묶음 이름 → 새 이름으로
            # 6 PostScript 이름(띄어쓰기 없이 "이름-모양"), 3 고유 식별 글
            if record.nameID in (1, 4, 16, 21):
                record.string = family
            elif record.nameID == 6:
                record.string = f"{family}-{style}".replace(" ", "")
            elif record.nameID == 3:
                record.string = f"{family} subset"
        # 다시 woff2로 저장합니다(같은 파일에 덮어씀).
        font.flavor = "woff2"
        font.save(path)
    print(f"{family}: {len(files)}개 파일의 이름을 바꿨습니다")


if __name__ == "__main__":
    main()
