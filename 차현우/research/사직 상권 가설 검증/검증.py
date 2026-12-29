"""가설: 롯데가 많이 이길수록 사직 상권에 좋은 영향이 있다.
실행: python 검증.py   (pandas, numpy, pyarrow, openpyxl 필요. 자료가 없으면 data/ 폴더에 내려받는다. 약 90MB)

A. 지하철(일별, 2026년 1~10월): 사직역·종합운동장역 하차 인원 = 경기일에 사직에 온 사람 수의 대리 지표
B. 카드 매출(월별, 2023년 1월~2026년 7월, 부산 206개 행정동): 사직1·2·3동의 일평균 이용금액
두 자료 모두 (1) 홈경기가 있으면 느는가 (2) 경기 수가 같을 때 성적이 좋으면 더 느는가를 본다.
p값은 분포 가정 없이 구한다: 성적 변수를 무작위로 섞은 값(시간 순열)과, 다른 동을 사직동인 척 계산한 값(가짜 처치)과 비교한다.
"""
import json, pathlib, sys, urllib.request
import numpy as np, pandas as pd

sys.stdout.reconfigure(encoding='utf-8')
HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE / 'data'
SRC = {
    'card_time.xlsx': 'https://data.busan.go.kr/bdip/opendata/DATA_202411250232503760',    # 일별 행정동 시간 소비매출 월별 일평균
    'card_upjong.xlsx': 'https://data.busan.go.kr/bdip/opendata/DATA_202411250233191510',  # 일별 행정동 업종 소비매출 월별 일평균
    'subway_2026.csv': 'https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000007769730&fileDetailSn=1',  # 부산교통공사 시간대별 승하차인원
    **{f'kbo_pbp_{y}.parquet': f'https://huggingface.co/datasets/slothman3878/kbo_playbyplay/resolve/main/v0/kbo_pbp_{y}.parquet' for y in range(2023, 2027)},
}
RNG = np.random.default_rng(20261229)
N_PERM = 10000
SAJIK = ['동래구 사직1동', '동래구 사직2동', '동래구 사직3동']
OUT = {}


def fetch():
    DATA.mkdir(exist_ok=True)
    for name, url in SRC.items():
        f = DATA / name
        if not f.exists():
            print('내려받는 중:', name)
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://data.busan.go.kr/'})
            f.write_bytes(urllib.request.urlopen(req, timeout=300).read())


def games():
    """롯데 경기별 결과. 투구 자료의 마지막 투구에 최종 점수가 있다."""
    cols = ['game_pk', 'game_date', 'home_team', 'away_team', 'post_home_score', 'post_away_score', 'at_bat_number', 'pitch_number']
    g = pd.concat(pd.read_parquet(DATA / f'kbo_pbp_{y}.parquet', columns=cols) for y in range(2023, 2027))
    g = g.sort_values(['game_pk', 'at_bat_number', 'pitch_number']).groupby('game_pk').tail(1)
    g = g[(g.home_team == 'LT') | (g.away_team == 'LT')].sort_values(['game_date', 'game_pk']).reset_index(drop=True)
    g['home'] = g.home_team == 'LT'
    diff = np.where(g.home, g.post_home_score - g.post_away_score, g.post_away_score - g.post_home_score)
    g['win'] = (diff > 0).astype(float)
    g['tie'] = diff == 0
    g['year'] = g.game_date.str[:4]
    assert g[g.year == '2026'].win.sum() == 64 and g[g.year == '2026'].tie.sum() == 3, '2026년 64승 3무와 다름'
    # 그 경기 전까지의 성적 (같은 시즌 안에서)
    by = g.groupby('year').win
    g['last10'] = by.transform(lambda s: s.shift().rolling(10).sum())          # 직전 10경기 승수
    g['season_wp'] = by.transform(lambda s: s.shift().expanding(10).mean())    # 시즌 승률 (10경기 이후)
    g['prev_win'] = by.shift()                                                 # 직전 경기 승리
    return g


def ols(X, y):
    b, *_ = np.linalg.lstsq(X, y, rcond=None)
    return b


def resid(v, Z):
    return v - Z @ ols(Z, v)


def perm_test(y, x, Z, n=N_PERM):
    """통제 변수 Z를 뺀 뒤 x의 계수와 순열 p값(양쪽). 통제 변수를 뺀 x를 섞는다(Freedman–Lane)."""
    yr, xr = resid(y, Z), resid(x, Z)
    b = xr @ yr / (xr @ xr)
    sims = np.array([RNG.permutation(xr) @ yr for _ in range(n)]) / (xr @ xr)
    lo, hi = np.quantile(b + (sims - sims.mean()), [.05, .95])  # 순열 분포로 본 대략의 90% 범위
    return float(b), float((np.abs(sims) >= abs(b)).mean()), float(lo), float(hi)


def dummies(s):
    return pd.get_dummies(s, drop_first=True).to_numpy(float)


# ───────────────────────── A. 지하철 (일별) ─────────────────────────
def subway(g):
    s = pd.read_csv(DATA / 'subway_2026.csv', encoding='cp949')
    s = s[s['구분'] == '하차']
    near = s[s['역명'].isin(['사직', '종합운동장'])].groupby('년월일')['합계'].sum()
    rest = s[~s['역명'].isin(['사직', '종합운동장'])].groupby('년월일')['합계'].sum()   # 날씨·공휴일처럼 부산 전체에 걸리는 요인
    d = pd.DataFrame({'near': near, 'rest': rest})
    d['wd'] = s.drop_duplicates('년월일').set_index('년월일')['요일']
    d['month'] = d.index.str[5:7]
    h = g[g.home & (g.year == '2026')].drop_duplicates('game_date', keep='last').set_index('game_date')
    d = d.join(h[['win', 'last10', 'season_wp', 'prev_win', 'away_team']])
    d['game'] = d.win.notna().astype(float)
    d = d[(d.index >= '2026-03-01')]
    y = np.log(d.near.to_numpy(float))
    Z = np.column_stack([np.ones(len(d)), np.log(d.rest), dummies(d.wd), dummies(d.month)])

    print('\n[A] 지하철 하차 인원 (사직역 + 종합운동장역, 2026-03-01 ~ 2026-10-31,', len(d), '일)')
    b, p, lo, hi = perm_test(y, d.game.to_numpy(), Z)
    print(f'  A1 홈경기가 있는 날: 하차 {100 * (np.exp(b) - 1):+.1f}%  (p={p:.4f}, 홈경기 {int(d.game.sum())}일)')
    base = d[d.game == 0].groupby('wd').near.median()
    extra = (d.near - d.wd.map(base))[d.game == 1]
    print(f'     같은 요일의 경기 없는 날보다 하차 인원이 중앙값 {extra.median():,.0f}명 많음')
    OUT['A1_game_day'] = {'pct': 100 * (np.exp(b) - 1), 'p': p, 'days': len(d), 'game_days': int(d.game.sum()), 'extra_median': float(extra.median())}

    # 경기일 안에서: 성적이 좋을 때 더 많이 오는가
    gd = d[d.game == 1]
    for key, label, unit in [('last10', '직전 10경기 승수', '1승'), ('season_wp', '경기 전 시즌 승률', '0.1'), ('prev_win', '직전 경기 승리', '승리')]:
        q = gd.dropna(subset=[key])
        yy = np.log(q.near.to_numpy(float))
        ZZ = np.column_stack([np.ones(len(q)), np.log(q.rest), dummies(q.wd), dummies(q.month)])
        x = q[key].to_numpy(float) * (10 if key == 'season_wp' else 1)   # 승률은 0.1 단위로
        b, p, lo, hi = perm_test(yy, x, ZZ)
        f = lambda v: 100 * (np.exp(v) - 1)
        print(f'  A2 {label} {unit} ↑: 하차 {f(b):+.2f}%  (90% 범위 {f(lo):+.2f}% ~ {f(hi):+.2f}%, p={p:.3f}, 경기 {len(q)}일)')
        OUT['A2_' + key] = {'pct': f(b), 'lo': f(lo), 'hi': f(hi), 'p': p, 'n': len(q)}
    d.reset_index().rename(columns={'index': '년월일'})[['년월일', 'wd', 'near', 'rest', 'game', 'win', 'last10', 'season_wp', 'prev_win']].to_csv(HERE / '결과_지하철_일별.csv', index=False, encoding='utf-8-sig')


# ───────────────────────── B. 카드 매출 (월별) ─────────────────────────
def months(g):
    g = g.assign(ym=g.game_date.str[:4] + g.game_date.str[5:7])
    m = pd.DataFrame({
        'home_games': g[g.home].groupby('ym').size(), 'home_wins': g[g.home].groupby('ym').win.sum(),
        'games': g.groupby('ym').size(), 'wins': g.groupby('ym').win.sum(),
    })
    idx = [f'{y}{mo:02d}' for y in range(2023, 2027) for mo in range(1, 13) if f'{y}{mo:02d}' <= '202607']
    m = m.reindex(idx).fillna(0)
    days = pd.to_datetime(pd.Series(idx, index=idx) + '01').dt.days_in_month
    m['hg_day'], m['hw_day'] = m.home_games / days, m.home_wins / days   # 카드 자료가 일평균이라 하루당으로 맞춘다
    m['wp'] = (m.wins / m.games).where(m.games >= 10)                    # 월간 승률(홈+원정). 10경기 미만인 달은 뺀다
    return m


def panel(df, mask=None):
    """행정동 × 월의 log(일평균 이용금액). 43개월이 모두 있는 동만 쓴다."""
    if mask is not None:
        df = df[mask]
    p = df.groupby(['행정동명', '기준년월'])['평균이용금액'].sum().unstack()
    p.columns = p.columns.astype(str)
    p = p.dropna()
    return np.log(p[(p > 0).all(axis=1)])


def card_test(name, P, m, xcol, ctrl, keep):
    """동별로 [동 고정효과 + 월 고정효과]를 뺀 매출을 xcol에 회귀한다(ctrl은 통제). 사직동 계수를 두 가지 귀무분포와 비교한다."""
    P = P.loc[:, keep]
    W = P.sub(P.mean(axis=1), axis=0).sub(P.mean(axis=0), axis=1) + P.to_numpy().mean()   # 이원 고정효과 제거
    Z = np.column_stack([np.ones(len(keep))] + [m.loc[keep, c].to_numpy(float) for c in ctrl])
    xr = resid(m.loc[keep, xcol].to_numpy(float), Z)
    Y = W.to_numpy().T                      # (월, 동)
    Yr = Y - Z @ ols(Z, Y)
    beta = pd.Series(xr @ Yr / (xr @ xr), index=P.index)
    rows = []
    for d in [d for d in SAJIK if d in beta.index] + ['사직 3개 동 평균']:
        if d.startswith('사직 3개'):
            b = beta[[s for s in SAJIK if s in beta.index]].mean()
            yr = Yr[:, [P.index.get_loc(s) for s in SAJIK if s in P.index]].mean(axis=1)
        else:
            b, yr = beta[d], Yr[:, P.index.get_loc(d)]
        others = beta.drop([s for s in SAJIK if s in beta.index])
        p_space = float((np.abs(others) >= abs(b)).mean())                                # 다른 동에서 이만큼 큰 값이 나오는 비율
        sims = np.array([RNG.permutation(xr) @ yr for _ in range(N_PERM)]) / (xr @ xr)
        p_time = float((np.abs(sims) >= abs(b)).mean())                                   # 성적을 달끼리 섞었을 때
        rows.append({'자료': name, '동': d, 'x': xcol, 'b': float(b), 'p_가짜처치': p_space, 'p_순열': p_time, '월수': len(keep), '비교동수': len(others)})
    return rows


def card(g):
    m = months(g)
    t = pd.read_excel(DATA / 'card_time.xlsx')
    u = pd.read_excel(DATA / 'card_upjong.xlsx')
    u['업종대분류'] = u['업종대분류'].replace('음식료픔', '음식료품')   # 원자료 오타
    hour = t['시간대'].str[:2].astype(int)
    # 주 자료는 시간대 파일이다. 업종 파일은 같은 동·같은 달의 합계가 시간대 파일과 크게 달라(사직2동 약 3배, 부전1동 약 0.4배)
    # 집계 기준이 다른 것으로 보여 참고로만 둔다.
    panels = {
        '전체 (시간대 파일)': panel(t),
        '경기 시간대 14~19시': panel(t, hour.between(14, 19)),
        '(대조) 아침 6~10시': panel(t, hour.between(6, 10)),
        '(참고) 업종 파일 음식/주점': panel(u, u['업종대분류'] == '음식/주점'),
        '(참고) 업종 파일 의료': panel(u, u['업종대분류'] == '의료'),
    }
    allm = list(m.index)
    season = list(m.index[m.wp.notna()])
    print('\n[B] 카드 매출 (월별 일평균, 2023-01 ~ 2026-07)')
    print('  월 수', len(allm), '| 승률을 쓸 수 있는 시즌 월', len(season), '| 홈경기', int(m.home_games.sum()), '경기')
    rows = []
    for name, P in panels.items():
        rows += [dict(r, 검정='B1 홈경기 수') for r in card_test(name, P, m, 'hg_day', [], allm)]
        rows += [dict(r, 검정='B2 홈 승수 (홈경기 수 통제)') for r in card_test(name, P, m, 'hw_day', ['hg_day'], allm)]
        rows += [dict(r, 검정='B3 월간 승률 (시즌 월, 홈경기 수 통제)') for r in card_test(name, P, m, 'wp', ['hg_day'], season)]
    R = pd.DataFrame(rows)
    # 읽기 쉬운 단위: B1·B2는 한 달에 홈 1경기(1승) 늘 때, B3는 승률 0.1 오를 때의 매출 변화(%)
    R['효과_%'] = np.where(R.x == 'wp', 100 * (np.exp(R.b * 0.1) - 1), 100 * (np.exp(R.b / 30.4) - 1))
    R['단위'] = np.where(R.x == 'wp', '월간 승률 0.1 ↑', np.where(R.x == 'hg_day', '한 달 홈경기 1경기 ↑', '한 달 홈 승리 1승 ↑'))
    R = R[['검정', '자료', '동', '단위', '효과_%', 'p_순열', 'p_가짜처치', '월수', '비교동수']]
    pd.set_option('display.width', 250); pd.set_option('display.max_rows', 200)
    for k, q in R.groupby('검정', sort=False):
        print('\n ', k); print(q.drop(columns='검정').to_string(index=False, float_format=lambda v: f'{v:.3f}'))
    R.to_csv(HERE / '결과_카드매출.csv', index=False, encoding='utf-8-sig')
    m.to_csv(HERE / '결과_월별_롯데성적.csv', encoding='utf-8-sig')
    OUT['B'] = R.to_dict('records')


if __name__ == '__main__':
    fetch()
    G = games()
    subway(G)
    card(G)
    (HERE / '결과.json').write_text(json.dumps(OUT, ensure_ascii=False, indent=1), encoding='utf-8')
