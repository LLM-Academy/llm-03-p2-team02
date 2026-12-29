"""앱에 넣을 타자 자료(src/data/players.ts)를 만든다. 실행: npm run data  (pandas, pyarrow 필요)

메이저리그 공개 WAR(FanGraphs 방식) 가운데 공개 투구 데이터로 계산할 수 있는 부분을 모두 따른다.
  1. 타격 점수: KBO 기대 득점표(아웃·주자 24가지 상황)를 직접 만들어, 타석마다 "상황이 좋아진 만큼 + 들어온 점수"를 더한다 (RE24)
  2. 구장 보정: 홈과 원정 경기의 득점 차이로 구한 구장 계수의 절반을 적용한다
  3. 예측: 최근 3년을 5:4:3으로 섞고 리그 평균 1,200타석을 섞는다. 나이는 29세를 기준으로 보정한다 (Marcel)
  4. 포지션 보정: 포수 +12.5점 ~ 1루수 −12.5점 (162경기 기준, 144경기로 줄여 씀)
  5. 대체 선수 기준 600타석당 20점, 1승에 필요한 점수는 그해 KBO 득점 환경으로 계산
빠진 것: 수비 실력 점수(타구 위치 자료가 없음), 주루 점수, 지명타자 구분(명단의 주 포지션만 앎).
팀원 폴더는 읽기만 한다. 투구 데이터가 없으면 내려받는다(CC BY 4.0, slothman3878/kbo_playbyplay).
"""
import collections, csv, json, pathlib, re, sys, urllib.request
import pandas as pd

sys.stdout.reconfigure(encoding='utf-8')
HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[2]
PBP = HERE.parents[1] / 'research/사직 상권 가설 검증/data'
ROSTER = REPO / '이성한/KBO자료/선수명단_v10_2026-12-29 시점.csv'
CHECK = REPO / '송성민/research/야구 WAR 예측 비교/선수가치평가_선수별_데이터_2026-12-29.md'
REG_PA, REP, MIN_PA, YEARS, C = 1200, 20 / 600, 100, [2026, 2025, 2024], [5, 4, 3]
POS = {'C': 12.5, 'SS': 7.5, '2B': 2.5, '3B': 2.5, 'CF': 2.5, 'LF': -7.5, 'RF': -7.5, 'OF': -7.5, '1B': -12.5}   # 600타석(한 시즌)당 점수, 162경기 기준
POS_NAME = {'C': '포수', 'SS': '유격수', '2B': '2루수', '3B': '3루수', 'CF': '중견수', 'LF': '좌익수', 'RF': '우익수', 'OF': '외야수', '1B': '1루수'}
age_factor = lambda age: (29 - age) * (0.006 if age < 29 else 0.003)   # Marcel의 나이 보정
TEAM = {'HH': '한화', 'HT': 'KIA', 'KT': 'KT', 'LG': 'LG', 'LT': '롯데', 'NC': 'NC', 'OB': '두산', 'SK': 'SSG', 'SS': '삼성', 'WO': '키움'}


def season(y):
    f = PBP / f'kbo_pbp_{y}.parquet'
    if not f.exists():
        PBP.mkdir(parents=True, exist_ok=True); print('내려받는 중:', f.name)
        urllib.request.urlretrieve(f'https://huggingface.co/datasets/slothman3878/kbo_playbyplay/resolve/main/v0/{f.name}', f)
    cols = ['game_pk', 'at_bat_number', 'game_date', 'home_team', 'away_team', 'inning', 'inning_topbot', 'batter', 'batter_name', 'events',
            'outs_when_up', 'on_1b', 'on_2b', 'on_3b', 'post_outs', 'post_on_1b', 'post_on_2b', 'post_on_3b', 'runs_scored']
    d = pd.read_parquet(f, columns=cols)
    d = d[d.events.notna() & (d.events != '')].drop_duplicates(['game_pk', 'at_bat_number'], keep='last').sort_values(['game_pk', 'at_bat_number'])   # 타석당 한 줄
    on = lambda c: d[c].notna() & (d[c].astype(str) != '')
    d['s0'] = d.outs_when_up.astype(int) * 8 + on('on_1b') + 2 * on('on_2b') + 4 * on('on_3b')
    d['s1'] = d.post_outs.astype(int) * 8 + on('post_on_1b') + 2 * on('post_on_2b') + 4 * on('post_on_3b')
    d['runs'] = d.runs_scored.fillna(0).astype(float)
    half = [d.game_pk, d.inning, d.inning_topbot]
    d['rest'] = d.runs[::-1].groupby([h[::-1] for h in half]).cumsum()[::-1]   # 이 타석부터 이닝 끝까지 들어온 점수
    re = d.groupby('s0').rest.mean()                                            # 기대 득점표
    d['v'] = d.s1.map(re).where(d.post_outs < 3, 0).fillna(0) - d.s0.map(re) + d.runs   # 이 타석이 만든 점수 (리그 평균 = 0)
    d['team'] = (d.away_team.where(d.inning_topbot == 'top', d.home_team)).map(TEAM)
    return d


def park(S):
    """구장 계수: 그 팀 홈경기의 경기당 득점 ÷ 원정경기의 경기당 득점 (3년). 타자에게는 절반만 적용한다."""
    g = pd.concat(S.values()).groupby(['game_pk', 'home_team', 'away_team']).runs.sum().reset_index()
    out = {}
    for t in g.home_team.unique():
        out[TEAM[t]] = (g[g.home_team == t].runs.mean() / g[g.away_team == t].runs.mean() + 1) / 2
    return out


def table(text, head):
    i = text.index(head); rest = text[i + len(head):]; m = re.search(r'\n#{2,3} ', rest)
    rows = [l for l in (rest[:m.start()] if m else rest).split('\n') if l.startswith('|')][2:]
    return [[c.strip() for c in r.split('|')[1:-1]] for r in rows]


S = {y: season(y) for y in YEARS}
PF = park(S)
rpa = {y: S[y].runs.sum() / len(S[y]) for y in YEARS}                                     # 타석당 득점
rpw = {y: 9 * S[y].runs.sum() / (S[y].post_outs - S[y].outs_when_up).sum() * 3 * 1.5 + 3 for y in YEARS}   # 1승에 필요한 점수 (FanGraphs 식)
for y in YEARS: S[y]['adj'] = S[y].v - (S[y].team.map(PF) - 1) * rpa[y]                   # 구장 보정
per = {y: S[y].groupby('batter').agg(n=('adj', 'size'), v=('adj', 'sum')) for y in YEARS}
last = S[2026].sort_values('game_date').groupby('batter').agg(name=('batter_name', 'last'), team=('team', 'last'))
players = []
for pid, r in last.join(per[2026]).query('n >= @MIN_PA').iterrows():
    s, w, years = 0.0, float(REG_PA), 0
    for y, c in zip(YEARS, C):
        if pid in per[y].index:
            q = per[y].loc[pid]; s += c * q.v; w += c * q.n; years += 1
    players.append({'id': str(pid), 'name': r['name'], 'team': r['team'], 'pa': int(r['n']), 'rate': s / w, 'years': years})
by_name = {}
for p in players: by_name.setdefault(p['name'], []).append(p)
one = lambda name: by_name[name][0] if len(by_name.get(name, [])) == 1 else None   # 이름이 겹치면 붙이지 않는다

# 검산: 타석 수가 송성민 표(2026년 규정타석 타자)와 같은가
bad = [(n, pa, one(n) and one(n)['pa']) for _, n, _, pa, *_ in table(CHECK.read_text('utf-8'), '## 2027년 예측') if one(n) and one(n)['pa'] != int(pa)]
assert len(bad) <= 5 and all(abs(int(pa) - mine) <= 2 for _, pa, mine in bad), f'타석 수가 송성민 표와 다릅니다: {bad}'   # 공식 기록과 1타석 차이는 투구 데이터의 알려진 오차

# 이성한 선수명단 v10: 겨울 이동을 구단과 메모에 반영한다. 이름이 같으면 11월 구단이 같은 사람을 고른다
short = lambda club: club if club.startswith('FA') else club.split(' ')[0]
rows, n_move, left = collections.defaultdict(list), 0, []
for r in csv.DictReader(ROSTER.open(encoding='utf-8-sig')): rows[r['이름']].append(r)
for p in players[:]:
    c = rows.get(p['name'], [])
    c = [r for r in c if short(r['구단_2026-11-16']) == p['team']] or (c if len(c) == 1 else [])
    if len(c) != 1: continue
    r = c[0]; old, new, deal = short(r['구단_2026-11-16']), short(r['구단']), r['계약2027']
    if new == 'KBO': players.remove(p); left.append(p['name']); continue   # 리그를 떠난 선수
    p['team'] = new; p['pos'] = r['위치']; p['age'] = int(r['나이2027'])
    if r['변동']:
        p['move'] = r['변동'] + (f': {old} → {new}' if old and old != new and not new.startswith('FA') else '') + (f', {deal}' if deal else ''); n_move += 1

RPW = rpw[2026]
for p in players:
    pos, age = p.pop('pos', None), p.pop('age', None); rate = p.pop('rate')
    if age: rate += age_factor(age) * (rpa[2026] + rate)                 # 나이 보정은 타석당 득점 전체에 건다
    adj = POS.get(pos, 0) * 144 / 162
    p['per600'] = round((600 * (rate + REP) + adj) / RPW, 2)
    p['how'] = f"{POS_NAME.get(pos, '포지션 모름')} {adj / RPW:+.1f}승" + (f', {age}세' if age else '')
players.sort(key=lambda p: (p['team'] != '롯데', p['team'], -p['pa']))
assert len(players) > 140 and one('구자욱')['team'] == 'SSG' and one('박민')['team'] == 'LG', '자료가 이상합니다'
body = ',\n'.join(' ' + json.dumps(p, ensure_ascii=False) for p in players)
print('구장 계수', {k: round(v, 3) for k, v in PF.items()}, '1승당 점수 %.2f' % RPW)
(HERE.parent / 'src/data/players.ts').write_text(f'''// 자동 생성 파일. 직접 고치지 말고 `npm run data`로 다시 만든다. (scripts/build_data.py)
export interface Player {{ id: string; name: string; team: string; /** 2026년 타석 */ pa: number; /** 600타석 기준 2027년 예상 기여승수: 타격 + 포지션·구장·나이 보정. 수비 실력과 주루는 빠짐 */ per600: number; /** 포지션 보정과 나이 */ how: string; /** 예측에 쓴 기록의 햇수 */ years: number; /** 2026-12-29 기준 계약·이적 */ move?: string }}
export const DATA_DATE = '2026-12-29'
export const PLAYERS: Player[] = [
{body}
]
''', encoding='utf-8', newline='\n')
dup = sorted(n for n, v in by_name.items() if len(v) > 1)
print(f'타자 {len(players)}명 (롯데 {sum(p["team"] == "롯데" for p in players)}명), 이동 메모 {n_move}건, 이름이 같은 선수: {dup or "없음"}, 리그를 떠나 뺀 선수: {left}')
print('타석 불일치:', bad or '없음')
xs = [(one(n)['per600'] * one(n)['pa'] / 600, float(w)) for _, n, _, pa, _, w, *_ in table(CHECK.read_text('utf-8'), '## 2027년 예측') if one(n) and 'per600' in one(n)]
print('송성민 2027 예측 WAR과의 상관 %.2f, 평균 %.2f (송성민 %.2f), %d명' % (pd.Series([a for a, _ in xs]).corr(pd.Series([b for _, b in xs])), sum(a for a, _ in xs) / len(xs), sum(b for _, b in xs) / len(xs), len(xs)))
