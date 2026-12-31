"""상권범위_겹침_62개동.csv 로 동네와_상권_연결_62개동.csv 의 연결을 다시 정합니다.
기준(2026-12-31 정효림 결정): 상권 넓이의 10% 이상이 들어 있는 동만 잇습니다.
그런 상권이 둘 이상이면 겹친 넓이가 가장 큰 상권을 쓰고, 나머지는 '함께 겹치는 상권'에 적습니다."""
import csv
읽기 = lambda p: list(csv.DictReader(open(p, encoding='utf-8-sig')))
몫 = '상권에서 이 동이 차지하는 비율(%)'
표 = 읽기('동네와_상권_연결_62개동.csv')
임대 = {r['상권']: r for r in 읽기('부산상권_임대료_공실률_2026년3분기.csv')}
값칸 = [k for k in 표[0] if '임대료(' in k or '공실률(' in k]
assert len(값칸) == 7
겹침 = {}
for r in 읽기('상권범위_겹침_62개동.csv'):
    if float(r[몫]) >= 10:
        겹침.setdefault(r['행정동코드'], []).append(r)
for t in 표:
    g = sorted(겹침.get(t['행정동코드'], []), key=lambda r: -int(r['겹친 넓이(㎡)']))
    t['참고 상권'] = g[0]['비교한 상권'] if g else '자료 없음'
    t['연결 상태'] = '공식 상권 지도와 겹쳐 확인함(사람 확인 전)' if g else '상권의 10% 이상이 들어 있지 않음'
    for k in 값칸:
        t[k] = 임대[t['참고 상권']][k] if g else '자료 없음'
    t['상권 넓이 중 이 동의 비율(%)'] = g[0][몫] if g else '자료 없음'
    t['함께 겹치는 상권'] = ', '.join(r['비교한 상권'] for r in g[1:]) or '없음'
with open('동네와_상권_연결_62개동.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, 표[0], lineterminator='\n'); w.writeheader(); w.writerows(표)
