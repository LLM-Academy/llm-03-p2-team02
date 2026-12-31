"""부산 전체 학교 표 만들기: 원본/의 부산 자료와 정효림 님 초중고 표를 같은 열로 합친다."""
import csv, math, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCHOOLS = HERE.parents[2] / '정효림/분홍튤립/학교자료/학교_학생수.csv'
LAT, LNG = 35.16316084, 129.17403937  # 중동5 중심. 정효림 님 표와 같은 값
FIELDS = ['학교코드', '학교명', '학교급', '구', '법정동코드', '도로명주소', '위도', '경도', '학생수', '공시년도', '중동5와의 거리_km', '비고']


def read(p):
    with p.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def km(a, b, c, d):
    a, b, c, d = map(math.radians, (a, b, c, d))
    t = math.sin((c - a) / 2) ** 2 + math.cos(a) * math.cos(c) * math.sin((d - b) / 2) ** 2
    return 6371.0088 * 2 * math.asin(math.sqrt(t))


def row(code, name, level, addr, y, x, n, year, note):
    m = re.search(r'부산광역시\s+(\S+[구군])(?:\s|$)', addr)
    notes = [note] if note else []
    dist = ''
    if y and x and 34.9 <= float(y) <= 35.5 and 128.7 <= float(x) <= 129.4:
        dist = f'{km(LAT, LNG, float(y), float(x)):.2f}'
    else:
        notes.append('좌표 없음 또는 부산 범위 밖')
    return dict(zip(FIELDS, [code, name, level, m[1] if m else '', '', addr, y, x, n, year, dist, '; '.join(notes)]))


rows = read(SCHOOLS)
# 어린이집 원본의 틀린 좌표를 바로잡은 목록. 상가정보(소상공인시장진흥공단, 2026년 9월) 건물 좌표와 대조함
checked = {(r['학교명'], r['도로명주소']): r for r in read(HERE / '위치_점검.csv')}

by_code = {r['학교코드']: r for r in rows}
for r in read(HERE / '원본/특수_그외_각종학교_부산_2026.csv'):
    addr = f"{r['학교도로명 주소']} {r['학교도로명 상세주소'].lstrip(', ')}".strip()
    addr = re.sub(r'^부산\s', '부산광역시 ', addr)
    if old := by_code.get(r['정보공시 학교코드']):  # 화명중 부설 방송통신중: 초중고 표에 비어 있던 위치만 채움
        new = row(old['학교코드'], old['학교명'], old['학교급'], addr, r['위도'], r['경도'], old['학생수'], old['공시년도'],
                  f"학생수 원본 {old['학생수']}(0); 괄호 의미 미확인; 위치는 학교알리미 그외학교 자료로 채움")
        old.update(new, 법정동코드=r['법정동코드'])
        continue
    n = str(r['학생수']).split('(')[0]
    note = r['제외사유'] or ('' if n else '학교알리미 학교 현황에 학생 수가 없음')
    rows.append(row(r['정보공시 학교코드'], r['학교명'], r['학교급'], addr, r['위도'], r['경도'], n, '2026', note))
    rows[-1]['법정동코드'] = r['법정동코드']

for r in read(HERE / '원본/고등교육_학교별_부산_2026.csv'):
    n = int(r['재학생_전체_계'] or 0)
    if r['학교상태'] == '폐교' and n == 0:
        continue
    note = [r['학제'], r['본분교'], r['주야구분'], '2026년 4월 1일 재학생(휴학생 제외)', '위치: ' + r['위치 근거(붙임)']]
    if r['주야구분'] == '원격':
        note.append('온라인 수업이라 학생이 이 위치로 통학한다고 볼 수 없음')
    if r['학교상태'] != '기존':
        note.append('원본 학교상태: ' + r['학교상태'])
    if '대신공원로 32' in r['주소']:
        note.append('구덕·부민 캠퍼스 학생이 원본에 한 줄로 합쳐져 있을 수 있음(확인 필요)')
    addr = re.sub(r'^부산\s', '부산광역시 ', r['주소'].replace('부산광영시', '부산광역시'))
    rows.append(row(r['학교코드'], r['학교명'], '대학원' if '대학원' in r['학제'] else '대학교', addr,
                    r['위도(붙임)'], r['경도(붙임)'], n, '2026', '; '.join(note)))
rows.append(row('', '한국방송통신대학교 부산지역대학', '대학교', '부산광역시 북구 학사로17번길 14 (화명동)',
                '35.2234867263674', '129.007324769609', '', '2026',
                '부산만의 학생 수 공개 자료를 찾지 못함; 온라인 수업 중심; 위치는 같은 도로 19번 건물의 상가 좌표(대략 위치)'))

for r in read(HERE / '원본/유치원_일반현황_부산_2026_2차.csv'):
    n = sum(int(r[k] or 0) for k in ('만3세원아수', '만4세원아수', '만5세원아수', '혼합원아수', '특수원아수'))
    rows.append(row('', r['유치원명'], '유치원', r['주소'], r['위도'], r['경도'], n, '2026', f"{r['설립유형']}; 2026년 2차 공시"))

for r in read(HERE / '원본/어린이집_기본정보_부산_2026-11.csv'):
    note = f"{r['어린이집유형구분']}; 2026년 11월 말 현원; 운영현황 {r['운영현황']}"
    y, x = r['위도'], r['경도']
    if c := checked.pop((r['어린이집명'], r['주소']), None):
        y, x = c['사용위도'], c['사용경도']
        note += f"; 위치 {c['처리']}: {c['설명']}"
    rows.append(row('', r['어린이집명'], '어린이집', r['주소'], y, x, int(r['현원수']), '2026', note))
assert not checked, checked

levels = ['어린이집', '유치원', '초등학교', '중학교', '고등학교', '특수학교', '그외학교', '각종학교', '대학교', '대학원']
rows.sort(key=lambda r: (levels.index(r['학교급']), r['구'], r['학교명']))
assert all(r['구'] for r in rows), [r for r in rows if not r['구']]
with (HERE / '부산_전체학교_학생수_위치.csv').open('w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, FIELDS); w.writeheader(); w.writerows(rows)

for lv in levels:
    s = [r for r in rows if r['학교급'] == lv]
    print(lv, len(s), sum(int(r['학생수'] or 0) for r in s), '학생수 빈칸', sum(r['학생수'] == '' for r in s),
          '0명', sum(str(r['학생수']) == '0' for r in s), '좌표 빈칸', sum(not r['중동5와의 거리_km'] for r in s))
