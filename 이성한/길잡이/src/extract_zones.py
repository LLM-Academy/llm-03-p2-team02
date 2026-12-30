"""구역 현황 PDF에서 재개발 구역만 뽑아 data/구역_행정동.csv 를 만들고 점검한다 (지시서 프롬프트 3).

쓰는 법: python src/extract_zones.py <구역현황.pdf> <모집대상_재개발구역.csv>   (pymupdf 필요)
주의: 사람이 행정동을 채운 뒤 다시 돌리면 덮어쓰므로, 파일이 이미 있으면 멈춘다.
"""
import csv
import re
import sys
from collections import Counter
from pathlib import Path

import pymupdf

OUT = Path(__file__).resolve().parent.parent / "data" / "구역_행정동.csv"
SOURCE = "https://dynamice.busan.go.kr"  # PDF 첫 쪽에 적힌 자료 출처
CHECKED = "2026-12-30"
TYPES = ["재개발", "재건축", "가로주택정비", "소규모재건축"]
STAGES = ["정비구역 지정", "추진위원회 구성", "조합설립인가", "건축·통합심의", "사업시행계획인가",
          "관리처분계획", "착공", "준공", "이전고시", "조합해산", "해제"]

pdf_path, target_path = sys.argv[1:3]
lines = []
with pymupdf.open(pdf_path) as pdf:
    for page in pdf:
        lines += [s.strip() for s in page.get_text().splitlines() if s.strip()]
lines = [s for s in lines if not re.fullmatch(r"- \d+ -", s)]

# 1쪽 합계표: 구 이름 뒤에 숫자 5개
summary = {}
for i, s in enumerate(lines):
    nums = lines[i + 1:i + 6]
    if re.fullmatch(r"\S+[구군]", s) and len(nums) == 5 and all(n.isdigit() for n in nums):
        summary.setdefault(s, dict(zip(TYPES + ["합계"], map(int, nums))))

# 구역별 목록: "○○구 (N곳)" 아래에 번호, 구역명(여러 줄일 수 있음), 사업유형, 추진단계
rows, gu, i = [], None, lines.index("3. 구역별 목록") + 1
leftover = []
while i < len(lines):
    head = re.fullmatch(r"(\S+[구군]) \((\d+)곳\)", lines[i])
    if head:
        gu, number, i = head[1], 1, i + 1
        continue
    if gu and lines[i] == str(number):
        j = i + 1
        while j < len(lines) and lines[j] not in TYPES:
            j += 1
        if j + 1 < len(lines) and lines[j + 1] in STAGES:
            rows.append((gu, " ".join(lines[i + 1:j]), lines[j], lines[j + 1]))
            number, i = number + 1, j + 2
            continue
    if lines[i] not in ("번호", "구역명", "사업유형", "추진단계"):
        leftover.append(lines[i])
    i += 1

redev = [r for r in rows if r[2] == "재개발"]
out = [{
    "구역": name, "구": g, "행정동": "미확인",
    "근거": f"구역 현황 PDF(조회일 2026-12-28)에 구역명만 있고 위치 칸 없음. PDF의 추진단계: {stage}",
    "출처주소": SOURCE, "확인한날짜": CHECKED,
} for g, name, _, stage in redev]

with open(target_path, encoding="utf-8-sig", newline="") as f:
    targets = [(r["구"], r["구역"]) for r in csv.DictReader(f)]
have = {(r["구"], r["구역"]) for r in out}
missing = [t for t in targets if t not in have]
by_gu = {g: Counter(r[2] for r in rows if r[0] == g) for g in summary if g != "합계"}
bad_gu = {g: (dict(c), summary[g]) for g, c in by_gu.items() if any(c[t] != summary[g][t] for t in TYPES)}
dups = [k for k, n in Counter((r["구"], r["구역"]) for r in out).items() if n > 1]
blanks = sum(1 for r in out for v in r.values() if not v.strip())

print("전체 구역 수:", len(rows), "(PDF 합계표 351)")
print("재개발 구역 수:", len(out), "(기획안 175)")
print("합계표와 다른 구:", bad_gu or "없음")
print("모집대상", len(targets), "곳 중 이름이 그대로 없는 곳:", missing or "없음")
print("구 안에서 겹치는 이름:", dups or "없음")
print("빈 칸:", blanks, "개")
print("읽지 못하고 남은 줄:", leftover or "없음")
print("구별 재개발 구역 수:", dict(Counter(r["구"] for r in out)))
print("단계별:", dict(Counter(r[3] for r in redev)))
print("행정동 미확인:", sum(r["행정동"] == "미확인" for r in out), "곳")

if OUT.exists():
    sys.exit(f"{OUT.name} 이 이미 있어 쓰지 않았습니다.")
with open(OUT, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(out[0]))
    w.writeheader()
    w.writerows(out)
print("저장:", OUT.name)
