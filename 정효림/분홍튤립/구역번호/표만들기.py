"""재개발 구역 자료 세 개를 부산시 구역번호(area_id)로 잇습니다. 다른 사람 폴더는 읽기만 합니다.
구와 구역 이름이 같으면 잇고, 진행 단계·날짜·주소에 적힌 번호로 다시 확인합니다."""
import csv, re
from collections import defaultdict
from pathlib import Path
여기 = Path(__file__).resolve().parent
ROOT = 여기.parents[2]
읽기 = lambda p: list(csv.DictReader(open(ROOT / p, encoding='utf-8-sig')))
태환 = {x['area_id']: x for x in 읽기('전태환/부산정비구역-지연리스크/busan_redevelopment_enriched.csv')}
지번 = 읽기('차현우/길잡이/scripts/재개발구역_지번.csv')
모집 = 읽기('차현우/분업/모집대상_재개발구역.csv')
행정동 = 읽기('이성한/길잡이/data/구역_행정동.csv')
추가 = 읽기('송성민/길잡이/구역_행정동_확인_2026-12-31.csv')

def 이름(s):
    s = re.sub(r'\s*재개발(사업)?', '', s)
    s = re.sub(r'\(.*?\)|\s', '', s)
    return re.sub(r'(구역|지구)$', '', s)

후보 = defaultdict(list)
for x in 태환.values():
    if x['project_type'] == '재개발' and '테스트' not in x['area_name']:
        후보[(x['district'], 이름(x['area_name']))].append(x['area_id'])
# 이름이 같은 구역이 둘인 곳: 고른 번호와 까닭
고름 = {('수영구', '광안5'): ('BARA_0000000030162', '이름이 같은 구역이 둘. 지정일·인가일과 단계가 같은 쪽(다른 번호는 미사용이고 기록 없음)'),
        ('영도구', '청학2'): ('BARA_0000000030119', '이름이 같은 구역이 둘. 지정일이 같고 사용 중인 쪽(다른 번호는 미사용)'),
        ('해운대구', '우동2'): ('BARA_0000000000022', '이름이 비슷한 구역이 둘. 성한 표의 주소에 적힌 번호와 지번(우동 1074)이 가리키는 쪽')}
def 찾기(구, 구역):
    k = (구, 이름(구역))
    if k in 고름: return 고름[k][0]
    h = 후보.get(k, [])
    return h[0] if len(h) == 1 else None

줄 = {}; 못찾음 = []
def 붙이기(자료, 표, 넣기):
    for x in 표:
        a = 찾기(x['구'], x['구역'])
        if not a: 못찾음.append((자료, x['구'], x['구역'])); continue
        r = 줄.setdefault(a, defaultdict(str))
        assert not r[자료], (자료, a, x['구역'])
        r[자료] = x['구역']; 넣기(r, x)
def 넣1(r, x): r['법정동'], r['지번'] = x['법정동'], x['지번']
def 넣2(r, x):
    r['행정동'] = x['행정동']
    m = re.search(r'추진단계: ([^,|.]+)', x['근거'])
    r['근거단계'] = m.group(1).strip() if m else ''
    b = re.search(r'BARA_\d+', x['출처주소']); r['적힌번호'] = b.group(0) if b else ''
def 넣3(r, x): r['날짜들'] = [x['정비구역지정일'], x['조합설립인가'], x['사업시행계획인가']]
붙이기('현우 지번표의 이름', 지번, 넣1); 붙이기('성한 행정동표의 이름', 행정동, 넣2); 붙이기('현우 모집대상표의 이름', 모집, 넣3)
for x in 추가:
    a = 찾기(x['구'], x['구역'])
    if a in 줄 and x['행정동'] != '없음': 줄[a]['성민'] = ', '.join(filter(None, [줄[a]['성민'], x['행정동']]))

칸 = ['구역번호', '구', '태환 표의 이름', '진행 단계', '사용 여부', '현우 지번표의 이름', '법정동', '지번', '성한 행정동표의 이름', '행정동',
     '성민이 확인한 행정동', '현우 모집대상표의 이름', '이름 말고 더 맞은 것', '비고']
out = []
for a, r in 줄.items():
    t = 태환[a]; 맞음 = []; 비고 = []
    민 = lambda s: re.sub(r'\D', '', s)
    if r['적힌번호']:
        assert r['적힌번호'] == a, a
        맞음.append('주소에 적힌 번호')
    if r['근거단계']:
        assert t['current_stage'].replace(' ', '').endswith(r['근거단계'].replace(' ', '')), (a, r['근거단계'], t['current_stage'])
        맞음.append('진행 단계')
    if r['날짜들']:
        t3 = [t['zone_designation_date'], t['union_establishment_date'], t['project_implementation_date']]
        if all(민(p) == 민(q) for p, q in zip(r['날짜들'], t3)): 맞음.append('지정·인가 날짜')
        else: 비고.append('날짜가 다름: 모집대상표 %s / 태환 표 %s' % (' '.join(filter(None, r['날짜들'])), ' '.join(filter(None, t3))))
    if r['지번'] and r['지번'] != '미확인' and re.search(r'(?<!\d)' + re.escape(r['지번']) + r'(?![\d])', t['scale_address']): 맞음.append('지번')
    비고 += [v for v in (b for i, b in 고름.values() if i == a)]
    out.append(dict(zip(칸, [a, t['district'], t['area_name'], t['current_stage'], t['usage_status'], r['현우 지번표의 이름'], r['법정동'], r['지번'],
        r['성한 행정동표의 이름'], r['행정동'], r['성민'], r['현우 모집대상표의 이름'], ', '.join(맞음) or '없음', ' / '.join(비고)])))
out.sort(key=lambda x: (x['구'], x['태환 표의 이름']))
with open(여기 / '구역번호_연결표.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, 칸, lineterminator='\n'); w.writeheader(); w.writerows(out)
print('이은 구역', len(out), '못 이은 줄', 못찾음)
print('지번표', sum(bool(x['현우 지번표의 이름']) for x in out), '/', len(지번), '행정동표', sum(bool(x['성한 행정동표의 이름']) for x in out), '/', len(행정동), '모집', sum(bool(x['현우 모집대상표의 이름']) for x in out), '/', len(모집))
print('이름만 맞은 곳', [x['태환 표의 이름'] for x in out if x['이름 말고 더 맞은 것'] == '없음'])
print('행정동 아는 곳', sum(x['행정동'] not in ('', '미확인') for x in out), '미사용', [x['태환 표의 이름'] for x in out if x['사용 여부'] != '사용'])
print([(x['태환 표의 이름'], x['비고']) for x in out if x['비고']])
이은 = {x['구역번호'] for x in out}
print('세 자료에 없는 태환 재개발', [(x['district'], x['area_name'], x['usage_status']) for x in 태환.values() if x['project_type'] == '재개발' and x['area_id'] not in 이은])
