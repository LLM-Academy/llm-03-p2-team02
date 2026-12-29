"""홈경기 전후 시간대별 사직·종합운동장역 승하차. analyze.py의 자료 준비를 그대로 쓴다."""
import io, contextlib, pathlib
here = pathlib.Path(__file__).parent
src = (here / "analyze.py").read_text().split("# 1. 홈경기일")[0]
with contextlib.redirect_stdout(io.StringIO()):
    exec(src)

sch = pd.read_csv(D / "schedule.csv", parse_dates=["date"])
sch = sch[(sch.stadium == "사직") & sch.home_score.notna()]
start = sch.groupby("date").start.min()

hours = [f"{h:02d}-{h+1:02d}" for h in range(5, 24)] + ["24-01"]
prof = {}
for label, src_df in [("하차", off), ("승차", on)]:
    near = src_df[src_df.near].groupby("date")[hours].sum()
    city = src_df[~src_df.near].groupby("date")[hours].sum()
    for i, h in enumerate(hours):
        # 시간대마다 비경기일로 '평소값'을 만든다
        d = season_days[["rain", "holiday", "dow", "ym", "game"]].copy()
        d["y"] = np.log(near[h].reindex(d.index).clip(lower=1))
        d["lc"] = np.log(city[h].reindex(d.index).clip(lower=1))
        d = d.dropna(subset=["y", "lc", "rain"])
        X = design(d, ["lc", "rain", "holiday"], ["dow", "ym"])
        b = np.linalg.lstsq(X[~d.game].values, d.y[~d.game].values, rcond=None)[0]
        prof[(label, i)] = near[h].reindex(d.index) - np.exp(X.values @ b)

games = pd.DataFrame({"start": start}).join(day.crowd).dropna()
games = games[games.index.isin(prof[("하차", 0)].index)]
hour_of = [int(h[:2]) for h in hours]
rows = []
for (label, i), s in prof.items():
    for d, v in s.reindex(games.index).items():
        rows.append((d, games.start[d], label, hour_of[i], v))
long = pd.DataFrame(rows, columns=["date", "start", "구분", "시", "초과"])
n = games.start.value_counts()
main = [t for t in n.index if n[t] >= 20]
table = long[long.start.isin(main)].groupby(["start", "구분", "시"]).초과.mean().round()
table.reset_index().to_csv(here / "시간대별_결과.csv", index=False, encoding="utf-8-sig")
print("시작 시각별 경기 수:", n.to_dict())
for t in sorted(main):
    print(f"\n== {t} 시작 ({n[t]}경기, 평균 관중 {games[games.start == t].crowd.mean():,.0f}) : 평소보다 늘어난 인원")
    print(table[t].unstack(0).loc[10:].astype(int).T.to_string())

# 경기 전(시작 시각 3시간 전~시작 시각이 속한 시간), 경기 후(시작 2시간 뒤~)
def window(label, lo, hi):
    h = long[long.구분 == label].copy()
    rel = h.시 - h.start.str[:2].astype(int)
    return h[(rel >= lo) & (rel <= hi)].groupby("date").초과.sum()
games["전_하차"] = window("하차", -3, 0)
games["후_승차"] = window("승차", 2, 9)
print("\n== 시작 시각별 경기 전 하차 / 경기 후 승차 (관중 대비)")
g = games[games.start.isin(main)].groupby("start")[["crowd", "전_하차", "후_승차"]].mean()
g["전_비율%"] = g.전_하차 / g.crowd * 100
g["후_비율%"] = g.후_승차 / g.crowd * 100
print(g.round(1).to_string())
