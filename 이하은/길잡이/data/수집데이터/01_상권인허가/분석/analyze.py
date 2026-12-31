"""부산 5개 구·군 업종별 개업·폐업 집계. 실행: python3 analyze.py (원자료는 ../원자료/)"""
import csv, collections, datetime
GUS = ['해운대구', '수영구', '동래구', '금정구', '기장군']
FILES = {'일반음식점': '식품_일반음식점', '휴게음식점': '식품_휴게음식점', '제과점': '식품_제과점영업', '담배소매업': '기타_담배소매업'}
YEARS = range(2022, 2027)
SHORT = 90  # 인허가 뒤 이 일수 안에 끝난 곳은 팝업·행사 영업으로 보고 뺌

def load(name):
    with open(f'../원자료/{name}_부산광역시.csv', encoding='cp949', errors='replace') as f:
        return list(csv.DictReader(f))

def gu_by_code(rows):
    """개방자치단체코드마다 주소에 가장 많이 나온 구·군"""
    c = collections.defaultdict(collections.Counter)
    for r in rows:
        p = (r['지번주소'] or r['도로명주소']).split()
        if len(p) > 1 and p[0].startswith('부산'):
            c[r['개방자치단체코드']][p[1]] += 1
    return {k: v.most_common(1)[0][0] for k, v in c.items()}

def span(r):
    """(시작일, 끝난 날 또는 None). 끝났는데 날짜를 모르면 None 반환"""
    start = r['인허가일자']
    if r['영업상태명'] in ('영업/정상', '휴업'):
        return start, None
    end = r['폐업일자'] or r.get('인허가취소일자', '')
    if len(end) == 8 and end.isdigit():  # 인허가취소일자에 20020229 같은 표기가 있음
        end = f'{end[:4]}-{end[4:6]}-{end[6:]}'
    return (start, end) if end else None

def day(t):
    try:
        return datetime.date.fromisoformat(t)
    except ValueError:  # 원자료에 2002-02-29 같은 없는 날짜가 있음
        y, m, d = map(int, t.split('-'))
        return datetime.date(y, m, min(d, 28))

def is_short(s):
    a, e = s
    return e is not None and (day(e) - day(a)).days <= SHORT

def count(spans, y):
    a, b = f'{y}-01-01', f'{y}-12-31'
    stock = sum(s < a and (e is None or e >= a) for s, e in spans)
    opened = sum(a <= s <= b for s, e in spans)
    closed = sum(e is not None and a <= e <= b for s, e in spans)
    return stock, opened, closed

def write(path, head, rows):
    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f); w.writerow(head); w.writerows(rows)

def run(skip_short):
  main, types, dropped, shorts = [], [], {}, {}
  for kind, name in FILES.items():
      rows = load(name)
      codes = gu_by_code(rows)
      group, by_type, miss = collections.defaultdict(list), collections.defaultdict(list), 0
      for r in rows:
          gu = codes.get(r['개방자치단체코드'])
          if gu not in GUS:
              continue
          s = span(r)
          if s is None:
              miss += 1
              continue
          if skip_short and is_short(s):
              shorts[kind] = shorts.get(kind, 0) + (s[0] >= '2022')
              continue
          group[gu].append(s); group['5개 구·군'].append(s)
          if kind in ('일반음식점', '휴게음식점'):
              by_type[r['업태구분명'] or '미기재'].append(s)
      dropped[kind] = miss
      for gu in GUS + ['5개 구·군']:
          for y in YEARS:
              st, op, cl = count(group[gu], y)
              main.append([gu, kind, y, st, op, cl, round(cl / st * 100, 1) if st else ''])
      for t, sp in by_type.items():
          cnt = [count(sp, y) for y in YEARS]
          st, op, cl = (sum(c[i] for c in cnt) for i in range(3))
          now = sum(e is None for s, e in sp)
          if now >= 100:
              types.append([kind, t, now, op, cl, op - cl, round(cl / st * 100, 1), cnt[-1][1], cnt[-1][2]])
  types.sort(key=lambda r: -r[2])
  return main, types, dropped, shorts

HEAD = ['구·군', '업종', '연도', '연초 영업 수', '개업 수', '폐업 수', '폐업률(%)']
THEAD = ['업종', '업태', '현재 영업', '5년 개업', '5년 폐업', '순증감', '연평균 폐업률(%)', '2026 개업', '2026 폐업']
main, types, dropped, shorts = run(True)
write('구군_업종_연도별.csv', HEAD, main)
write('업태별_5개구군_2022-2026.csv', THEAD, types)
write('구군_업종_연도별_단기포함.csv', HEAD, run(False)[0])
print('날짜를 몰라 뺀 줄', dropped)
print('2022년 뒤 인허가 중 90일 이하라 뺀 수', shorts)
for r in main:
    if r[0] == '5개 구·군' or r[2] == 2026: print(r)
print('--- 업태')
for r in types: print(r)

BULK = 15  # 한 구·군에서 같은 업종이 하루에 이만큼 넘게 폐업 처리된 날
print('--- 몰린 날을 뺀 값')
bulk_rows = []
for kind in ('일반음식점', '휴게음식점'):
    rows = load(FILES[kind]); codes = gu_by_code(rows)
    items = [(codes.get(r['개방자치단체코드']), s) for r in rows if (s := span(r)) and not is_short(s)]
    items = [(g, s) for g, s in items if g in GUS]
    days = collections.Counter((g, e) for g, (_, e) in items if e and e >= '2022')
    bulk = {k for k, n in days.items() if n >= BULK}
    for gu in GUS + ['5개 구·군']:
        sp = [(g, s) for g, s in items if gu in (g, '5개 구·군')]
        for y in YEARS:
            st, op, cl = count([s for _, s in sp], y)
            cl -= sum(1 for g, (_, e) in sp if e and e.startswith(str(y)) and (g, e) in bulk)
            bulk_rows.append([gu, kind, y, st, op, cl, round(cl / st * 100, 1)])
write('구군_업종_연도별_몰린날제외.csv', HEAD, bulk_rows)
for r in bulk_rows:
    if r[0] == '5개 구·군': print(r[1:])
for kind in ('일반음식점', '휴게음식점'):
    for gu in GUS:
        P = [r for r in bulk_rows if r[0] == gu and r[1] == kind]
        print(gu, kind, sum(r[4] - r[5] for r in P), round(sum(r[5] for r in P) / sum(r[3] for r in P) * 100, 1))
