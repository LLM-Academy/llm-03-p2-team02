"""5개 구·군 업종별 카드 소비매출. 입력: ../원자료/부산_행정동_업종_소비매출.xlsx"""
import calendar, collections, csv, json, pathlib
from xlsx import rows
here = pathlib.Path(__file__).parent
GU = ['해운대구', '수영구', '동래구', '금정구', '기장군']
app = json.loads((here / '../../../../../../차현우/길잡이/data/dong_table.json').resolve().read_text())

S = collections.defaultdict(lambda: [0.0, 0.0])   # (구, 업종, 연도) -> [1~7월 매출, 건수]
full = collections.defaultdict(float)             # (업종, 연도) -> 연간 매출
dongs, months = set(), set()
odd = collections.Counter()
for r in rows(here / '../원자료/부산_행정동_업종_소비매출.xlsx'):
    p = r['행정동명'].split()
    if len(p) < 2:
        odd[r["행정동명"]] += 1; continue
    gu, dong = p[-2], p[-1]
    if gu not in GU:
        continue
    ym = int(r['기준년월']); y, m = ym // 100, ym % 100
    days = calendar.monthrange(y, m)[1]
    ind = r['업종대분류'].replace('음식료픔', '음식료품')
    amt, cnt = float(r['평균이용금액'] or 0) * days, float(r['평균이용건수'] or 0) * days
    dongs.add((gu, dong)); months.add(ym)
    full[ind, y] += amt
    if m <= 7:
        for g in (gu, '5개 구·군'):
            S[g, ind, y][0] += amt; S[g, ind, y][1] += cnt

out = []
for (g, ind, y), (a, c) in sorted(S.items()):
    prev = S.get((g, ind, y - 1))
    out.append([g, ind, y, round(a / 1e8, 1), round(c / 1e4, 1), round(a / c) if c else '',
                round((a / prev[0] - 1) * 100, 1) if prev and prev[0] else ''])
with open(here / '구군_업종_1-7월.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f); w.writerow(['구', '업종', '연도', '매출(억원)', '건수(만건)', '건당금액(원)', '전년 같은 기간 대비(%)']); w.writerows(out)

print('월', len(months), '동', len(dongs), 'app', len(app['dongs']))
names = {(v['gu'], v['dong_name']) for v in app['dongs']}
print('앱에만', names - dongs, '파일에만', dongs - names)
tot = sum(S['5개 구·군', i, 2026][0] for i in {k[1] for k in S})
for (g, i, y), (a, c) in sorted(S.items(), key=lambda kv: -kv[1][0]):
    if g == '5개 구·군' and y == 2026:
        b, d = S[g, i, 2025], S[g, i, 2023]
        print(i, round(a / 1e8), f'{a/tot*100:.1f}%', f'yoy {(a/b[0]-1)*100:+.1f}', f'23대비 {(a/d[0]-1)*100:+.1f}', f'건수yoy {(c/b[1]-1)*100:+.1f}', round(a / c))
print('총 1~7월', {y: round(sum(v[0] for k, v in S.items() if k[0] == '5개 구·군' and k[2] == y) / 1e8) for y in (2023, 2024, 2025, 2026)})
for g in GU:
    l = sorted(((i, S[g, i, 2026][0], (S[g, i, 2026][0] / S[g, i, 2025][0] - 1) * 100) for i in {k[1] for k in S}), key=lambda x: -x[1])
    print(g, '규모', [(i, round(a / 1e8)) for i, a, _ in l[:3]], '증가', [(i, round(x, 1)) for i, _, x in sorted(l, key=lambda x: -x[2])[:3]], '감소', [(i, round(x, 1)) for i, _, x in sorted(l, key=lambda x: x[2])[:2]])
print("구 이름 없는 행", odd)
