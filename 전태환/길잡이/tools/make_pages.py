"""문서의 글을 쪽마다 옮겨 시험/문서/쪽별글/<문서ID>.json을 만든다. 글자를 새로 읽거나 고치지 않는다.
사용: uv run --no-project --with pymupdf python make_pages.py [파일이나 폴더 ...]   (안 적으면 시험/문서/가상과 시험/문서/실제)
글자 정보가 없는 쪽은 "글자 없음"으로 적는다. 파일 이름은 D01_, V01_처럼 문서ID로 시작해야 한다.
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

DOCS = Path(__file__).resolve().parent.parent / "시험/문서"
OUT = DOCS / "쪽별글"
# D01은 팀 저장소에 이미 있는 파일을 그대로 읽는다.
D01 = DOCS.parents[3] / "정효림/중동5구역_자료/중동5_정비구역지정_고시문_2022-05-25.pdf"


def pages_of(path):
    if path.suffix.lower() != ".pdf":
        return {"글자 없음": True}
    out = []
    for n, page in enumerate(pymupdf.open(path), 1):
        text = "\n".join(line.rstrip() for line in page.get_text(sort=True).splitlines() if line.strip())
        out.append({"쪽수": n, "글": text} if text else {"쪽수": n, "글자 없음": True})
    return {"쪽": out} if any("글" in p for p in out) else {"글자 없음": True}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    targets = [Path(a) for a in sys.argv[1:]] or [DOCS / "가상", DOCS / "실제"] + ([] if list((DOCS / "실제").glob("D01*.pdf")) else [D01])
    files = [f for t in targets for f in (sorted(t.iterdir()) if t.is_dir() else [t] if t.is_file() else [])]
    done = {}
    OUT.mkdir(parents=True, exist_ok=True)
    for f in files:
        m = re.match(r"([DV]\d{2})(?!\d)", "D01" if f == D01 else f.name)
        if not m or f.suffix.lower() not in (".pdf", ".jpg"):
            print(f"건너뜀  {f.name}")
            continue
        if m[1] in done:
            sys.exit(f"같은 문서ID가 두 번 있습니다: {done[m[1]]}, {f.name}")
        done[m[1]] = f.name
        data = pages_of(f)
        (OUT / f"{m[1]}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        print(f"{m[1]}  {'글자 없음' if '쪽' not in data else str(len(data['쪽'])) + '쪽'}  {f.name}")
    if not done:
        sys.exit("옮길 문서가 없습니다")
