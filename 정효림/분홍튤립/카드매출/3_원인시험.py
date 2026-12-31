"""3단계: 업종 파일이 다른 까닭의 가설 시험. 「업종 파일은 사는 곳 기준, 시간 파일은 가게 위치 기준인가?」
두 파일의 동별 하루 평균 금액(2026-07)을 주민등록 인구(2026-11), 점포 수(2026-09), 방문인구(2026-09)와 비교합니다."""
import json, pathlib
import pandas as pd
here = pathlib.Path(__file__).resolve().parent
root = here.parents[2]
c = pd.read_csv(here / "합계비교_동별.csv", dtype={"행정동코드": str}).set_index("행정동코드")
p = pd.read_csv(here.parent / "상가자료" / "동별_인구_연령_성별_학생_62개동.csv", dtype={"행정동코드": str}).set_index("행정동코드")
a = pd.DataFrame(json.load(open(root / "차현우/길잡이/data/dong_table.json"))["dongs"]).set_index("dong_code")
d = pd.DataFrame({"동": c.동, "업종파일": c["업종파일_2026-07"], "시간파일": c["시간파일_2026-07"], "주민등록 인구": p["주민등록 인구"],
                  "점포 수": a.total_stores, "음식점·주점 수": a.mid_counts.map(lambda m: sum(m.get(k, 0) for k in ["한식", "일식", "중식", "서양식", "동남아시아", "기타 간이", "비알코올 ", "주점"])),
                  "방문인구": a.visit_pop})
assert len(d) == 62 and d.notna().all().all()
num = d.drop(columns="동").astype(float)
out = pd.DataFrame({f: num[["주민등록 인구", "점포 수", "음식점·주점 수", "방문인구"]].rank().corrwith(num[f].rank()) for f in ["업종파일", "시간파일"]}).round(2)
out.index.name = "비교 대상"
out.reset_index().to_csv(here / "원인시험_순위상관.csv", index=False, encoding="utf-8-sig")
print(out)
if __name__ == "__main__":
    import numpy as np
    i = pd.read_csv(here / "결과표_주민소비_업종별.csv", dtype={"행정동코드": str})
    j = i[i.기준년월 == "2026-07"].pivot(index="행정동코드", columns="업종", values="금액")
    X = num.rank()
    print("1인당 금액(업종) 최소·중앙·최대", (num.업종파일 / num["주민등록 인구"]).quantile([0, .1, .5, .9, 1]).round(0).tolist())
    print("1인당 금액(시간)", (num.시간파일 / num["주민등록 인구"]).quantile([0, .1, .5, .9, 1]).round(0).tolist())
    print("점포당(업종)", (num.업종파일 / num["점포 수"]).quantile([0, .1, .5, .9, 1]).round(0).tolist())
    print("점포당(시간)", (num.시간파일 / num["점포 수"]).quantile([0, .1, .5, .9, 1]).round(0).tolist())
    print("업종별 금액 vs 인구/점포 순위상관\n", pd.DataFrame({"인구": j.rank().corrwith(X["주민등록 인구"]), "점포": j.rank().corrwith(X["점포 수"])}).round(2))
    s = j.div(j.sum(axis=1), axis=0); print("동별 업종 비중의 최소~최대\n", s.agg(["min", "median", "max"]).round(3).T)
    L = np.log(num); A = np.c_[np.ones(62), L["주민등록 인구"], L["점포 수"]]
    for f in ["업종파일", "시간파일"]:
        b, r, *_ = np.linalg.lstsq(A, L[f], rcond=None); print(f, "log 회귀 계수 인구,점포", b[1:].round(2), "R2", round(1 - r[0] / ((L[f] - L[f].mean()) ** 2).sum(), 2))
    print("건수 비교: 음식/주점", i[(i.기준년월 == '2026-07') & (i.업종 == '음식/주점')].set_index("행정동코드").건수.rank().corr(X["음식점·주점 수"]).round(2))
