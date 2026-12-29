"""롯데 성적 -> 사직 관중 -> 사직 주변 방문(지하철 승하차) 분석. 입력: data/ (README 참고)"""
import json, pathlib
import numpy as np, pandas as pd, holidays

D = pathlib.Path(__file__).parent / "data"
rng = np.random.default_rng(0)

# ---------- 경기 결과 ----------
pbp = pd.concat([pd.read_parquet(D / f"pbp_{y}.parquet", columns=[
    "game_pk", "game_date", "home_team", "away_team", "at_bat_number", "pitch_number",
    "post_home_score", "post_away_score"]) for y in range(2023, 2027)])
last = pbp.sort_values(["game_pk", "at_bat_number", "pitch_number"]).groupby("game_pk").tail(1)
lt = last[(last.home_team == "LT") | (last.away_team == "LT")].copy()
home = lt.home_team == "LT"
lt["diff"] = np.where(home, lt.post_home_score - lt.post_away_score, lt.post_away_score - lt.post_home_score)
lt["date"] = pd.to_datetime(lt.game_date)
lt["season"] = lt.date.dt.year
lt = lt.sort_values(["date", "game_pk"])
lt["w"] = (lt["diff"] > 0).astype(float).where(lt["diff"] != 0)
g = lt.groupby("season").w
# 경기 '전' 시점의 값만 쓴다 (그날 결과는 제외)
lt["last10"] = g.transform(lambda s: s.shift().rolling(10, min_periods=5).mean())
lt["season_pct"] = g.transform(lambda s: s.shift().expanding(min_periods=10).mean())
record = lt.groupby("season")["diff"].agg(승=lambda s: (s > 0).sum(), 패=lambda s: (s < 0).sum(), 무=lambda s: (s == 0).sum())
print("[검산] 롯데 성적\n", record, "\n")

crowd = pd.read_csv(D / "games.csv", parse_dates=["date"])
crowd = crowd[(crowd.stadium == "사직") & (crowd.season >= 2023)].groupby("date").agg(
    crowd=("crowd", "sum"), home=("home", "first"), away=("away", "first"))

# ---------- 지하철 ----------
def read_ride(y):
    raw = (D / f"ride_{y}.csv").read_bytes()
    for enc in ("utf-8-sig", "cp949"):
        try:
            text = raw.decode(enc); break
        except UnicodeDecodeError:
            pass
    from io import StringIO
    r = pd.read_csv(StringIO(text), thousands=",")
    r.columns = [c.replace("시", "") if "-" in c else c for c in r.columns]
    return r
ride = pd.concat([read_ride(y) for y in range(2023, 2027)])
ride["date"] = pd.to_datetime(ride["년월일"])
ride["near"] = ride["역번호"].isin([307, 308])      # 종합운동장, 사직
off = ride[ride["구분"] == "하차"]; on = ride[ride["구분"] == "승차"]
night = ["20-21", "21-22", "22-23", "23-24"]
day = pd.DataFrame({
    "near_off": off[off.near].groupby("date")["합계"].sum(),
    "city_off": off[~off.near].groupby("date")["합계"].sum(),
    "near_on_night": on[on.near].groupby("date")[night].sum().sum(axis=1),
    "city_on_night": on[~on.near].groupby("date")[night].sum().sum(axis=1),
})
print("[자료 기간]", day.index.min().date(), "~", day.index.max().date(), f"{len(day)}일")

rain = json.loads((D / "weather.json").read_text())["daily"]
day["rain"] = pd.Series(rain["precipitation_sum"], index=pd.to_datetime(rain["time"])).reindex(day.index)
kr = holidays.KR(years=range(2023, 2027))
day["holiday"] = [d.date() in kr for d in day.index]
day = day.join(crowd)
day["game"] = day.crowd.notna()
day["dow"] = day.index.day_of_week
day["season"] = day.index.year
day["ym"] = day.index.strftime("%Y-%m")

# ---------- 회귀 ----------
def design(df, nums, cats):
    X = [pd.Series(1.0, index=df.index, name="const")]
    X += [df[c].astype(float) for c in nums]
    X += [pd.get_dummies(df[c], prefix=c, drop_first=True, dtype=float) for c in cats]
    return pd.concat(X, axis=1)

def ols(df, y, nums, cats, show, B=2000):
    """계수와 90% 구간. 구간은 '주' 단위로 다시 뽑아 계산(같은 주 경기끼리 닮은 것을 반영)."""
    df = df.dropna(subset=[y, *nums])
    X = design(df, nums, cats); Xv, yv = X.values, df[y].values.astype(float)
    beta = np.linalg.lstsq(Xv, yv, rcond=None)[0]
    wk = df.index.strftime("%G-%V").values
    groups = [np.flatnonzero(wk == w) for w in np.unique(wk)]
    boot = []
    for _ in range(B):
        i = np.concatenate([groups[k] for k in rng.integers(0, len(groups), len(groups))])
        boot.append(np.linalg.lstsq(Xv[i], yv[i], rcond=None)[0])
    lo, hi = np.percentile(boot, [5, 95], axis=0)
    return {s: (beta[X.columns.get_loc(s)], lo[X.columns.get_loc(s)], hi[X.columns.get_loc(s)]) for s in show}, len(df)

day["ly"] = np.log(day.near_off); day["lc"] = np.log(day.city_off)
day["ln"] = np.log(day.near_on_night); day["lcn"] = np.log(day.city_on_night)
opening = pbp.groupby(pd.to_datetime(pbp.game_date).dt.year).game_date.min()
season_days = day[day.index.month.isin(range(3, 11)) & (day.index >= pd.to_datetime(day.season.map(opening)))]
res = []
def add(q, r, n, scale=lambda v: v, unit=""):
    for k, v in r.items():
        a, b, c = (scale(x) for x in v)
        res.append(dict(질문=q, 변수=k, 값=a, 하한90=b, 상한90=c, 단위=unit, 표본=n))

pct = lambda v: (np.exp(v) - 1) * 100
# 1. 홈경기일 vs 비경기일
r, n = ols(season_days, "ly", ["game", "lc", "rain", "holiday"], ["dow", "ym"], ["game"])
add("1 홈경기일의 하차 증가", r, n, pct, "%")
# 2. 관중 1명이 늘 때 하차 증가 (경기일 안에서)
base = season_days[~season_days.game]
Xb = design(season_days, ["lc", "rain", "holiday"], ["dow", "ym"])
bb = np.linalg.lstsq(Xb.loc[base.index].values, base.ly.values, rcond=None)[0]
day["excess"] = day.near_off - np.exp(pd.Series(Xb.values @ bb, index=Xb.index))
season_days = day.loc[season_days.index]
games = season_days[season_days.game].copy()
print(f"[경기일] {len(games)}일, 평균 관중 {games.crowd.mean():,.0f}, 평소보다 더 내린 인원 {games.excess.mean():,.0f}명")
r, n = ols(games, "excess", ["crowd", "rain", "holiday"], ["dow", "season"], ["crowd"])
add("2 관중 1000명당 추가 하차", r, n, lambda v: v * 1000, "명")

# 3. 경기 전 성적 -> 관중, 하차
lg = games[games.home == "롯데"].join(lt.drop_duplicates("date").set_index("date")[["last10", "season_pct", "w"]])
lg["opp"] = lg.away; lg["season"] = lg.index.year; lg["month"] = lg.index.month
lg["lcrowd"] = np.log(lg.crowd)
for v in ["last10", "season_pct"]:
    for y, label, sc in [("lcrowd", "관중", lambda x: (np.exp(x / 10) - 1) * 100),
                         ("ly", "역 하차", lambda x: (np.exp(x / 10) - 1) * 100)]:
        nums = [v, "rain", "holiday"] + (["lc"] if y == "ly" else [])
        r, n = ols(lg, y, nums, ["dow", "month", "season", "opp"], [v])
        add(f"3 경기 전 승률 10%p↑ → {label}", r, n, sc, "%")

# 3-검증. 승률 효과가 '시즌이 흘러간 탓'이나 우연은 아닌지
lg["gameno"] = lg.groupby("season").cumcount()
lg["gameno2"] = lg.gameno ** 2
# 가짜 시험: 아직 치르지 않은 '앞으로' 10경기 승률. 관중의 원인일 수 없으므로 0에 가까워야 정상
fut = lt.groupby("season").w.transform(lambda s: s[::-1].shift().rolling(10, min_periods=5).mean()[::-1])
lg["next10"] = pd.Series(fut.values, index=lt.date.values).groupby(level=0).first().reindex(lg.index)
start = lt.groupby("season").cumcount()
lg["played"] = pd.Series(start.values, index=lt.date.values).groupby(level=0).first().reindex(lg.index)
ten = lambda x: (np.exp(x / 10) - 1) * 100
for v, label in [("last10", "직전 10경기"), ("season_pct", "시즌 누적"), ("next10", "[가짜] 앞으로 10경기")]:
    r, n = ols(lg, "lcrowd", [v, "gameno", "gameno2", "rain", "holiday"], ["dow", "month", "season", "opp"], [v])
    add(f"3검증 {label} 승률 10%p↑ → 관중 (시즌 진행 통제)", r, n, ten, "%")
r, n = ols(lg[lg.played >= 30], "lcrowd", ["season_pct", "gameno", "gameno2", "rain", "holiday"], ["dow", "month", "season", "opp"], ["season_pct"])
add("3검증 시즌 누적 승률 10%p↑ → 관중 (30경기 이후만)", r, n, ten, "%")

for v, label in [("season_pct", "시즌 누적"), ("last10", "직전 10경기")]:
    r, n = ols(lg, "lcrowd", [v, "next10", "gameno", "gameno2", "rain", "holiday"], ["dow", "month", "season", "opp"], [v, "next10"])
    add(f"3검증 {label}+앞으로 10경기를 함께 → 관중", r, n, ten, "%")

# 4. 이긴 날 경기 후 밤 승차
lg["win"] = lg.w
r, n = ols(lg, "ln", ["win", "lcrowd", "lcn", "rain", "holiday"], ["dow", "month", "season"], ["win", "lcrowd"])
add("4 이긴 날의 20시 이후 승차(관중 같을 때)", {"win": r["win"]}, n, pct, "%")

out = pd.DataFrame(res)
out.to_csv(D.parent / "결과.csv", index=False, encoding="utf-8-sig", float_format="%.3f")
print(out.to_string(index=False, float_format=lambda v: f"{v:,.2f}"))

by = games.groupby("season")[["crowd", "excess"]].mean()
print("\n[연도별 경기일 평균]\n", by)
q = lg.dropna(subset=["last10"]).copy()
q["구간"] = pd.cut(q.last10, [-0.01, 0.35, 0.5, 0.65, 1], labels=["~35%", "35~50%", "50~65%", "65%~"])
print("\n[직전 10경기 승률 구간별, 통제 없음]\n", q.groupby("구간", observed=True)[["crowd", "excess"]].agg(["mean", "count"]))
