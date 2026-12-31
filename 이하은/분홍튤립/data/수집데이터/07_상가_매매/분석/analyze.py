"""국토교통부 상업업무용 실거래가 원자료 -> 5개 구·군 법정동별 상가 매매가. 실행: python3 분석/analyze.py"""
import csv, glob, pathlib, statistics, collections
here = pathlib.Path(__file__).resolve().parent.parent
L = list(csv.reader(open(glob.glob(str(here / '원자료/*.csv'))[0], encoding='cp949')))
h = next(i for i, r in enumerate(L) if len(r) > 5)
rows = [dict(zip(L[h], r)) for r in L[h + 1:]]
GUS = ['해운대구', '수영구', '동래구', '금정구', '기장군']
USE = {'판매', '제1종근린생활', '제2종근린생활'}
MIN = 5  # 이보다 적으면 중앙값을 내지 않음
drop = collections.Counter(); keep = []
for r in rows:
    part = r['시군구'].split()
    if part[1] not in GUS: drop['다른 구'] += 1; continue
    if r['건축물주용도'] not in USE: drop['상가 용도 아님'] += 1; continue
    if r['해제사유발생일'].strip() not in ('', '-'): drop['계약 해제'] += 1; continue
    if r['지분구분'].strip() not in ('', '-'): drop['지분 거래'] += 1; continue
    price, area = float(r['거래금액(만원)'].replace(',', '')), float(r['전용/연면적(㎡)'].replace(',', ''))
    keep.append((part[1], part[2], r['유형'], r['거래유형'], r['층'].strip(), price / area))

def mid(v): return round(statistics.median(v)) if len(v) >= MIN else '거래 적음'
# 2026-12-31 원자료를 보고 적은 주의 (다시 받으면 다시 확인)
NOTE = {'남천동': '시세로 쓰지 말 것. 38건 중 28건이 1979~1981년 건물(1층 6건 중 3건 포함)'}
out = []
for gu, dong in sorted({(k[0], k[1]) for k in keep}, key=lambda x: (GUS.index(x[0]), x[1])):
    g = [k for k in keep if k[:2] == (gu, dong)]
    a = [k[5] for k in g if k[2] == '집합' and k[3] == '중개거래']
    f1 = [k[5] for k in g if k[2] == '집합' and k[3] == '중개거래' and k[4] == '1']
    out.append([gu, dong, len(a), mid(a), len(f1), mid(f1),
                sum(k[2] == '집합' and k[3] == '직거래' for k in g), sum(k[2] == '일반' for k in g), NOTE.get(dong, '')])
head = ['구', '법정동', '집합상가 중개거래 건수', '㎡당 매매가 중앙값(만원)', '그중 1층 건수', '1층 ㎡당 중앙값(만원)', '집합상가 직거래 건수(값에서 뺌)', '통건물 거래 건수(값에서 뺌)', '비고']
with open(here / '결과표.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f); w.writerow(head); w.writerows(out)
print('원자료', len(rows), '뺀 것', dict(drop), '남은 것', len(keep))
print('법정동', len(out), '값 있음', sum(r[3] != '거래 적음' for r in out), '1층 값 있음', sum(r[5] != '거래 적음' for r in out))
for gu in GUS:
    a = [k[5] for k in keep if k[0] == gu and k[2] == '집합' and k[3] == '중개거래']
    f1 = [k[5] for k in keep if k[0] == gu and k[2] == '집합' and k[3] == '중개거래' and k[4] == '1']
    print(gu, len(a), mid(a), len(f1), mid(f1))
for r in out:
    if r[3] != '거래 적음': print(r[:6])
