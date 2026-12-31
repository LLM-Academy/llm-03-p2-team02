"""상권 구획도(한국부동산원 2026년 3분기)와 행정동 경계(2026-10-01)를 겹쳐
동네와_상권_연결_62개동.csv 의 연결이 맞는지 봅니다. 연결표는 고치지 않습니다.
필요: shapely, pyproj, pyshp. 원자료/ 아래 두 파일."""
import csv, json, sys
import shapefile
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform
from shapely.validation import make_valid

A = Transformer.from_crs(3857, 5179, always_xy=True).transform
B = Transformer.from_crs(4326, 5179, always_xy=True).transform
상권 = {}
r = shapefile.Reader('원자료/상권구획도/상권구획도2026.shp', encoding='utf-8')
for s in r.iterShapeRecords():
    d = s.record.as_dict()
    if d['시도'] != '26' or 'O' not in (d['중대형'], d['집합'], d['소규모']):
        continue
    g = make_valid(transform(A, shape(s.shape.__geo_interface__)))
    종류 = [k for k in ('소규모', '중대형', '집합') if d[k] == 'O']
    if d['상권명'] in 상권:
        sys.exit('같은 이름의 상권이 두 번: ' + d['상권명'])
    상권[d['상권명']] = (g, 종류)
동 = {}
for f in json.load(open('원자료/행정동경계/HangJeongDong_ver20261001.geojson', encoding='utf-8'))['features']:
    p = f['properties']
    if p['sido'] == '26':
        동[p['adm_cd2'][:8]] = (p['adm_nm'], make_valid(transform(B, shape(f['geometry']))))
표 = list(csv.DictReader(open('동네와_상권_연결_62개동.csv', encoding='utf-8-sig')))
임대 = [x['상권'] for x in csv.DictReader(open('부산상권_임대료_공실률_2026년3분기.csv', encoding='utf-8-sig'))][1:]
print('부산 상가 상권', len(상권), '표와 이름 차이', set(상권) ^ set(임대))
out = []
for t in 표:
    c = t['행정동코드']
    if c not in 동: sys.exit('경계 없는 동 ' + c + t['동'])
    nm, g = 동[c]
    if not nm.endswith(t['동']): print('이름 다름', nm, t['동'])
    for n, (sg, k) in 상권.items():
        a = g.intersection(sg).area
        참고 = t['참고 상권'] == n
        if a < 1 and not 참고: continue
        out.append({'행정동코드': c, '구': t['구'], '동': t['동'], '지금 연결한 상권': t['참고 상권'],
            '비교한 상권': n, '상가 종류': '·'.join(k), '겹친 넓이(㎡)': round(a),
            '동에서 상권이 차지하는 비율(%)': round(a / g.area * 100, 1),
            '상권에서 이 동이 차지하는 비율(%)': round(a / sg.area * 100, 1),
            '동과 상권 사이 거리(m)': round(g.distance(sg))})
with open('상권범위_겹침_62개동.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, out[0]); w.writeheader(); w.writerows(out)
for o in out:
    print(*list(o.values())[1:], sep=' | ')
print('--- 연결된 상권이 놓인 모든 행정동')
for n in dict.fromkeys(t['참고 상권'] for t in 표 if t['참고 상권'] in 상권):
    sg = 상권[n][0]
    print(n, round(sg.area), sorted(((round(g.intersection(sg).area / sg.area * 100, 1), nm) for nm, g in 동.values() if g.intersects(sg)), reverse=True))
