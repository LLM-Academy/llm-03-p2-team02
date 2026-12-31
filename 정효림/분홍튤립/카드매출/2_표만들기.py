"""2단계: 1단계의 정리본에서 앱의 62개 동 표와 합계 비교표를 만듭니다.
입력: 정리본/*.csv (1_원자료정리.py가 만듦). 필요: pandas
값은 원자료의 「월별 일평균」 그대로이며, 달의 날수를 곱하지 않습니다."""
import pathlib
import pandas as pd

here = pathlib.Path(__file__).resolve().parent
dongs = pd.read_csv(here.parent / "상가자료" / "동네와_상권_연결_62개동.csv", dtype=str)
name = dict(zip(dongs.행정동코드, dongs.구 + " " + dongs.동))
assert len(name) == 62

def load(kind):
    d = pd.read_csv(here / "정리본" / f"{kind}.csv", dtype={"행정동코드": str})
    d = d[d.행정동코드.isin(name)].copy()
    assert (d.행정동코드.map(name) == d.행정동명).all()          # 코드와 이름이 모두 맞는지
    return d.rename(columns={"금액_일평균": "금액", "건수_일평균": "건수", "구분": "업종"})

def save(d, f):
    d.to_csv(here / f, index=False, encoding="utf-8-sig")

ind = load("업종")
key = ["행정동코드", "기준년월", "업종"]
assert not ind.duplicated(key).any() and len(ind) == 62 * 43 * 11
save(ind[key + ["금액", "건수"]].sort_values(key), "결과표_주민소비_업종별.csv")

k = ["행정동코드", "기준년월"]
total = {n: load(n).groupby(k).금액.sum() for n in ["시간", "성별", "연령"]}
for n in ["성별", "연령"]:                                      # 세 파일은 반올림 차이만 있음
    assert ((total[n] - total["시간"]).abs() / total["시간"]).max() < 1e-5
c = pd.DataFrame({"업종파일": ind.groupby(k).금액.sum(), "시간파일": total["시간"]}).reset_index()
assert len(c) == 62 * 43 and c.notna().all().all()
c["비율"] = c.업종파일 / c.시간파일

# 가게 위치 기준으로 보이는 세 파일: 동·월 합계와 최근 12개월의 시간대·성별·연령대
h = load("시간").groupby(k)[["금액", "건수"]].sum().reset_index()
assert len(h) == 62 * 43
save(h, "결과표_동네가게_합계.csv")
months = sorted(h.기준년월.unique())[-12:]
b = pd.concat([load(n).assign(종류=t) for n, t in [("시간", "시간대"), ("성별", "성별"), ("연령", "연령대")]])
b = b[b.기준년월.isin(months)].rename(columns={"업종": "구분"})[k + ["종류", "구분", "금액", "건수"]]
save(b.sort_values(k + ["종류", "구분"]), "결과표_동네가게_시간성별연령_최근12개월.csv")

g = c.groupby("행정동코드").비율.agg(["median", "min", "max"]).round(2).reset_index()
g.insert(1, "동", g.행정동코드.map(name))
last = c[c.기준년월 == c.기준년월.max()].set_index("행정동코드")
g["업종파일_2026-07"] = g.행정동코드.map(last.업종파일)
g["시간파일_2026-07"] = g.행정동코드.map(last.시간파일)
save(g.rename(columns={"median": "비율_중앙값", "min": "비율_최소", "max": "비율_최대"}).sort_values("비율_중앙값"), "합계비교_동별.csv")

c["구"], c["연도"] = c.행정동코드.map(name).str.split().str[0], c.기준년월.str[:4]
y = c.groupby(["구", "연도"])[["업종파일", "시간파일"]].sum()
a = c.groupby("연도")[["업종파일", "시간파일"]].sum().assign(구="5개 구·군").set_index("구", append=True).swaplevel()
y = pd.concat([y, a]); y["비율"] = (y.업종파일 / y.시간파일).round(2)
save(y[["비율"]].unstack()["비율"].reset_index(), "합계비교_구_연도별.csv")

r = c.groupby("행정동코드").비율
print("전체 비율:", (c.업종파일.sum() / c.시간파일.sum()).round(2), "| 동·월 비율 중앙값", c.비율.median().round(2), "최소", c.비율.min().round(2), "최대", c.비율.max().round(2))
print("비율 1 미만:", (c.비율 < 1).sum(), "/", len(c), "| 늘 1 미만인 동", (r.max() < 1).sum(), "| 1.5~2.5 사이", c.비율.between(1.5, 2.5).sum())
print("두 파일의 동 순위 상관(2026-07):", round(last.업종파일.rank().corr(last.시간파일.rank()), 2))
