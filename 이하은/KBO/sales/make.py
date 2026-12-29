"""부산시 행정동 소비매출 -> 사직1·2·3동 업종별·시간대별 표. 입력: data/*.xlsx (README 참고)"""
import calendar, pathlib
import pandas as pd
here = pathlib.Path(__file__).parent
def load(kind):
    d = pd.read_excel(here / "data" / f"부산_행정동_{kind}_소비매출.xlsx")
    d["연도"] = d.기준년월 // 100
    d["일수"] = [calendar.monthrange(y // 100, y % 100)[1] for y in d.기준년월]
    d["매출"] = d.평균이용금액 * d.일수          # 일평균 x 그 달 일수
    d["건수"] = d.평균이용건수 * d.일수
    return d
ind = load("업종")
ind["업종대분류"] = ind.업종대분류.replace("음식료픔", "음식료품")   # 원자료 오타
s = ind[ind.행정동명.str.contains("동래구 사직")]
def save(df, name):
    df.to_csv(here / name, index=False, encoding="utf-8-sig")
save(s[["기준년월", "행정동명", "업종대분류", "평균이용금액", "평균이용건수", "매출", "건수"]].sort_values(["기준년월", "행정동명", "업종대분류"]), "사직동_업종_월별.csv")
months = s.groupby("연도").기준년월.nunique()
y = s.groupby(["연도", "업종대분류"])[["매출", "건수"]].sum()
y["월평균매출"] = y.매출 / months.reindex(y.index.get_level_values(0)).values
save(y.reset_index(), "사직동_업종_연도별.csv")

t = load("시간")
print("시간 파일 열:", list(t.columns))
tc = [c for c in t.columns if "시간" in c][0]
ts = t[t.행정동명.str.contains("동래구 사직")]
save(ts[["기준년월", "행정동명", tc, "평균이용금액", "평균이용건수", "매출", "건수"]].sort_values(["기준년월", "행정동명", tc]), "사직동_시간_월별.csv")

# 검산과 요약 (억 원)
print("월 수:", months.to_dict())
print("빠진 (월,동):", s.기준년월.nunique() * 3 - len(s[["기준년월", "행정동명"]].drop_duplicates()))
print((y.매출.unstack(0) / 1e8).round(1))
print("\n합계\n", (s.groupby("연도").매출.sum() / 1e8).round(1))
print("\n1~7월끼리\n", (s[s.기준년월 % 100 <= 7].groupby(["업종대분류", "연도"]).매출.sum().unstack() / 1e8).round(1))
print("1~7월 합계", (s[s.기준년월 % 100 <= 7].groupby("연도").매출.sum() / 1e8).round(1).to_dict())
print("동별", (s.groupby(["연도", "행정동명"]).매출.sum().unstack() / 1e8).round(1))
city = ind.groupby("연도").매출.sum(); print("부산 전체 대비 %", (s.groupby("연도").매출.sum() / city * 100).round(3).to_dict())
tot = s.groupby("기준년월").매출.sum(); print("월별(억)", (tot / 1e8).round(0).to_dict())
