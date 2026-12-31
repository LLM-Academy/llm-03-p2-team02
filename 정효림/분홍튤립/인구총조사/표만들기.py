"""KOSIS 인구총조사 원자료(부산, 2025) -> 행정동별 인구 CSV.
KOSIS의 동 코드는 앱의 행정동코드와 달라서 「구 + 동 이름」으로 잇습니다. X(5명 미만)는 그대로 둡니다."""
import csv, pathlib
here = pathlib.Path(__file__).resolve().parent
rows = list(csv.reader(open(here / "원자료/연령_성별_인구_읍면동_부산_2025.csv", encoding="cp949")))[2:]
code = {}                                                        # 구 동 -> 앱의 행정동코드(8자리)
for r in csv.DictReader(open(here.parent / "카드매출/정리본/성별.csv", encoding="utf-8-sig")):
    code[r["행정동명"].replace("·", ".")] = r["행정동코드"]
app = {r["행정동코드"] for r in csv.DictReader(open(here.parent / "상가자료/동네와_상권_연결_62개동.csv", encoding="utf-8-sig"))}
data, name, gu = {}, {}, None
for a, b, t, m, w in rows:
    k, n = a.split(" ", 1); name[k] = n.strip(); data.setdefault(k, {})[b.split(" ", 1)[1].strip()] = (t, m, w)
gus = {k: n for k, n in name.items() if len(k) == 5 and n[-1] in "구군"}
ages = list(next(iter(data.values())))
head = ["행정동코드", "구", "동", "앱 62개 동", "KOSIS 코드"]
SAME = {"부산진구 당감제1동": "부산진구 당감1동", "부산진구 가야제1동": "부산진구 가야1동"}   # 표기만 다른 같은 동
def write(f, cols, pick):
    out = []
    for k in sorted(data):
        if len(k) != 8: continue
        g = gus[k[:5]]; q = f"{g} {name[k]}".replace("·", "."); c = code.get(SAME.get(q, q), "")
        out.append([c, g, name[k], "예" if c in app else "아니오", k] + pick(data[k]))
    with open(here / f, "w", newline="", encoding="utf-8-sig") as h:
        w = csv.writer(h); w.writerow(head + cols); w.writerows(out)
    return out
five = [a for a in ages if a not in ("합계", "15세미만", "15~64세", "65세이상", "85세이상", "평균연령", "중위연령")]
s = write("부산_행정동별_인구_요약_2025.csv", ["총인구", "남", "여", "15세미만", "15~64세", "65세이상", "평균연령", "중위연령"],
          lambda d: list(d["합계"]) + [d[a][0] for a in ["15세미만", "15~64세", "65세이상", "평균연령", "중위연령"]])
cols = [f"{a} {g}".strip() for a in five for g in ("", "남", "여")]
write("부산_행정동별_인구_5세별_성별_2025.csv", cols, lambda d: [v for a in five for v in d[a]])
# 확인
I = int
print("동 수", len(s), "| 코드 못 이은 동", [r[1:3] for r in s if not r[0]], "| KOSIS에 없는 동", sorted(set(code) - {f"{r[1]} {r[2]}".replace("·", ".") for r in s}), "| 앱 동", sum(r[3] == "예" for r in s))
print("동 합", sum(I(r[5]) for r in s), "부산", data["21"]["합계"][0], "| 구별 합 다름", [n for k, n in gus.items() if sum(I(data[x]["합계"][0]) for x in data if len(x) == 8 and x[:5] == k) != I(data[k]["합계"][0])])
print("남+여 다름", sum(I(r[5]) != I(r[6]) + I(r[7]) for r in s), "| 요약의 X", sum("X" in r for r in s))
bad = [name[k] for k, d in data.items() if len(k) == 8 and all(d[a][0] != "X" for a in five) and sum(I(d[a][0]) for a in five) != I(d["합계"][0])]
print("연령 합 다름", bad, "| X 있는 동", sum(any("X" in d[a] for a in five) for k, d in data.items() if len(k) == 8))
j = {r["행정동코드"]: r for r in csv.DictReader(open(here.parent / "상가자료/동별_인구_연령_성별_학생_62개동.csv", encoding="utf-8-sig"))}
q = sorted((round(I(r[5]) / I(j[r[0]]["주민등록 인구"]), 3), r[2], I(r[5]), I(j[r[0]]["주민등록 인구"])) for r in s if r[0] in j)
print("총조사÷주민등록", q[:4], q[31], q[-4:])
