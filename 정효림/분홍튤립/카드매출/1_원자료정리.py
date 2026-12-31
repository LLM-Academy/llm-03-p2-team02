"""1단계: 받은 엑셀 4개를 점검하고, 부산 206개 동 전체를 같은 모양의 CSV로 정리합니다.
입력 원자료/*.xlsx -> 출력 정리본/*.csv (둘 다 git에 올리지 않음), 원자료_목록.csv (올림)
필요: pandas, openpyxl"""
import hashlib, pathlib
from concurrent.futures import ProcessPoolExecutor
import pandas as pd

here = pathlib.Path(__file__).resolve().parent
SRC = {"업종": ("업종대분류", "DATA_202411250233191510"), "시간": ("시간대", "DATA_202411250232503760"),
       "성별": ("성별", "DATA_202411250233190910"), "연령": ("연령대", "DATA_202411250233031060")}

def clean(kind):
    col, page = SRC[kind]
    f = here / "원자료" / f"{kind}.xlsx"
    d = pd.read_excel(f, dtype={"행정동코드": str, "기준년월": str})
    raw = len(d)
    assert d.행정동코드.str.fullmatch(r"\d{8}00").all()
    d["행정동코드"] = d.행정동코드.str[:8]
    d["기준년월"] = d.기준년월.str[:4] + "-" + d.기준년월.str[4:]
    typo = int((d[col] == "음식료픔").sum())
    d[col] = d[col].replace("음식료픔", "음식료품")
    d = d.rename(columns={col: "구분", "평균이용금액": "금액_일평균", "평균이용건수": "건수_일평균"})
    key = ["행정동코드", "기준년월", "구분"]
    info = {"파일": f.name, "구분": col, "출처": f"https://data.busan.go.kr/bdip/opendata/{page}", "내려받은 날짜": "2026-12-31",
            "행 수": raw, "동 수": d.행정동코드.nunique(), "첫 달": d.기준년월.min(), "마지막 달": d.기준년월.max(), "달 수": d.기준년월.nunique(),
            "구분 값 수": d.구분.nunique(), "빈칸": int(d.isna().sum().sum()), "겹친 행": int(d.duplicated(key).sum()),
            "0 이하 금액": int((d.금액_일평균 <= 0).sum()), "고친 오타(음식료픔)": typo, "sha256 앞 12자리": hashlib.sha256(f.read_bytes()).hexdigest()[:12]}
    (here / "정리본").mkdir(exist_ok=True)
    d.sort_values(key).to_csv(here / "정리본" / f"{kind}.csv", index=False, encoding="utf-8-sig")
    return info

if __name__ == "__main__":
    with ProcessPoolExecutor(4) as p:
        t = pd.DataFrame(p.map(clean, SRC))
    t.to_csv(here / "원자료_목록.csv", index=False, encoding="utf-8-sig")
    print(t.drop(columns="출처").T.to_string())
