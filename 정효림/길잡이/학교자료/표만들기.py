import csv, math, re, statistics, collections
from pathlib import Path

root=Path(__file__).resolve().parent
raw=root/'원본'
shops=root.parent.parent/'중동5구역_자료'/'중동5_구역안_점포목록_2026-09.csv'
def read(p):
    with p.open(encoding='utf-8-sig', newline='') as f: return list(csv.DictReader(f))
points=read(shops)
assert len(points)==92
coords=[(float(r['위도']),float(r['경도'])) for r in points]
assert all(34.9<=a<=35.5 and 128.7<=b<=129.4 for a,b in coords)
lat=statistics.mean(a for a,b in coords);lon=statistics.mean(b for a,b in coords)
def distance(a,b):
    p1,p2=map(math.radians,[lat,a]); dp=math.radians(a-lat);dl=math.radians(b-lon)
    t=math.sin(dp/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 6371.0088*2*math.asin(min(1,math.sqrt(t)))
fields=['학교코드','학교명','학교급','구','법정동코드','도로명주소','위도','경도','학생수','공시년도','중동5와의 거리_km','비고']
allrows=[];checks=[];pairs=[]
for g,name in [('초','초등학교'),('중','중학교'),('고','고등학교')]:
    bp=raw/f'기본정보_{g}.csv';sp=raw/f'학교현황_{g}_2026.csv'
    base=read(bp);status=read(sp);key='정보공시 학교코드'
    assert len({r[key] for r in base})==len(base) and len({r[key] for r in status})==len(status)
    bm={r[key]:r for r in base};sm={r[key]:r for r in status}
    baseonly=[r for k,r in bm.items() if k not in sm];statusonly=[r for k,r in sm.items() if k not in bm]
    pairs.append(f"- {name}: 기본정보 {len(base)}행, 현황 {len(status)}행. 기본정보에만 {len(baseonly)}곳: "+(', '.join(f"{r['학교명']}({r[key]}, 폐교 {r['폐교여부']})" for r in baseonly) or '없음')+'. 현황에만 '+str(len(statusonly))+'곳: '+(', '.join(f"{r['학교명']}({r[key]})" for r in statusonly) or '없음')+'.')
    for code in sorted(set(bm)|set(sm)):
        b=bm.get(code);s=sm.get(code)
        if b and b['폐교여부']=='Y': continue
        info=b or s;notes=[]
        if not b: notes.append('기본정보에 학교코드 없음; 폐교 여부·좌표 확인 못 함')
        if b and b['휴교여부']=='Y': notes.append('휴교')
        if b and b['분교여부']=='Y': notes.append('분교')
        if s and s['제외여부']=='Y': notes.append('공시 제외: '+(s['제외사유'] or '사유 미기재'))
        if not s: notes.append('학교 현황과 짝 없음; 학생수 미확인')
        val=s['학생수(계)'].strip() if s else ''
        if val:
            m=re.fullmatch(r'(\d+)\((\d+)\)',val)
            if not m: raise ValueError((info['학교명'],val))
            students=m.group(1);notes.append('학생수 원본 '+val+'; 괄호 의미 미확인')
        else:
            students='';notes.append('학생수 미공시')
        y=b['위도'].strip() if b else '';x=b['경도'].strip() if b else '';d=''
        try:
            yy=float(y);xx=float(x)
            if not (34.9<=yy<=35.5 and 128.7<=xx<=129.4): notes.append('좌표 부산 범위 밖 또는 이상')
            else: d=distance(yy,xx)
        except (ValueError,TypeError): notes.append('좌표 없음 또는 숫자 아님')
        region=info['지역'].strip(); district=region.split()[-1] if region else ''
        addr=' '.join(t for t in [(b or {}).get('학교도로명 주소','').strip(),(b or {}).get('학교도로명 상세주소','').strip()] if t)
        row=dict(zip(fields,[code,info['학교명'],name,district,(b or {}).get('법정동코드',''),addr,y,x,students,'2026',f'{d:.2f}' if d!='' else '','; '.join(notes)]))
        row['_d']=d
        allrows.append(row)
    # One actual school per grade: validate source against the resulting numeric and preserved raw value.
    sample=next(r for r in allrows if r['학교급']==name and r['학교코드'] in sm and r['학생수'])
    orig=sm[sample['학교코드']]['학생수(계)'];assert orig.startswith(sample['학생수']+'(') and orig in sample['비고']
    checks.append((name,sample['학교명'],sample['학교코드'],orig,sample['학생수']))
assert len({r['학교코드'] for r in allrows})==len(allrows)
assert all(not r['학생수'] or (r['학생수'].isdigit() and int(r['학생수'])>=0) for r in allrows)
allrows.sort(key=lambda r:(r['학교급'],r['학교명'],r['학교코드']))
with (root/'학교_학생수.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore');w.writeheader();w.writerows(allrows)
counts=collections.Counter(r['학교급'] for r in allrows)
total=sum(int(r['학생수']) for r in allrows if r['학생수'])
nearest=sorted((r for r in allrows if r['_d']!=''),key=lambda r:r['_d'])[:5]
summary=[]
for radius in [1,2,3]:
    for grade in ['초등학교','중학교','고등학교']:
        selected=[r for r in allrows if r['학교급']==grade and r['_d']!='' and r['_d']<=radius]
        summary.append(f"| {radius}km | {grade} | {len(selected)} | {sum(int(r['학생수']) for r in selected if r['학생수']):,} | {sum(not r['학생수'] for r in selected)} |")
source_notes=[]
for g in ['초','중','고']:
    for f in [raw/f'기본정보_{g}.csv',raw/f'학교현황_{g}_2026.csv']:
        b=f.read_bytes();label='UTF-8 BOM' if b.startswith(b'\xef\xbb\xbf') else 'UTF-8 (BOM 없음)'
        rows=read(f); source_notes.append(f"- {f.name}: {label}, {len(rows)}행(제목줄 제외). 열: "+', '.join(rows[0].keys()))
missing=[r for r in allrows if not r['학생수'] or not r['중동5와의 거리_km'] or '기본정보에 학교코드 없음' in r['비고'] or '휴교' in r['비고'] or '분교' in r['비고'] or '공시 제외' in r['비고']]
text=f'''# 부산 학교와 학생 수

- 받은 날: 2026-12-30. 학교 현황 공시년도: **2026년**. 학교기본정보는 다운로드 당시 자료로 별도 공시년도가 없다.
- 받은 곳: [학교알리미 공개용 데이터](https://www.schoolinfo.go.kr/ng/go/pnnggo_a01_l2.do), 학사/학생. 출처: **한국교육학술정보원 학교알리미, 2026년 공시**. 이용 조건: 공공누리 제1유형(출처표시).
- 원본 6개는 `원본/`에 그대로 복사했다. 초·중·고의 학교기본정보와 학교 현황을 정보공시 학교코드로 결합하고 폐교 표시 학교만 제외했다. 휴교·분교·공시 제외와 짝이 없는 학교는 남겨 비고에 기록했다.
- 원본 학생수(계)는 모두 `528(5)`처럼 괄호가 있다. 사용자 요청에 따라 **괄호 앞 수를 숫자로 저장하고, 원본 전체는 비고에 보존**했다. 괄호의 뜻과 괄호 앞 수와의 관계는 이 자료에서 확인하지 못했으므로 괄호 안 숫자를 더하거나 빼지 않았다. 아래 학생수 합계는 괄호 앞 수를 더한 값이다.
- 중동5 출발점은 구역 안 점포 92곳의 좌표 평균(위도 {lat:.8f}, 경도 {lon:.8f}). 학교까지 지구를 구형으로 보고 하버사인 공식으로 직선거리를 계산했다. 반경 집계는 반올림 전 거리를 기준으로 하고, 표의 거리는 소수 둘째 자리까지 표시했다.
- 주소의 구는 원본 지역 필드에서 가져왔다. 학교의 좌표가 없거나 광역 범위(위도 34.9~35.5, 경도 128.7~129.4) 밖이면 거리는 비웠다. 이 범위는 대략적인 이상값 검사이며 부산 행정경계 판정은 아니다.
- 거리와 학생 수는 이동·영업 분석의 참고치다. **직선거리는 걷는 거리가 아니며, 학생 수가 많다고 장사가 잘된다는 뜻은 아니다.**
- 행정동별 합계는 아직 없음. 이성한 님의 행정동 자료를 받은 뒤 만듦.

## 전체 학교와 학생 수

폐교를 제외하고 현황에만 나온 학교도 포함했다. 학교별 숫자는 결측을 빼고 합한 것으로, 결측 학교의 학생수를 0으로 가정한 값은 아니다.

- 초등학교 {counts['초등학교']}곳, 중학교 {counts['중학교']}곳, 고등학교 {counts['고등학교']}곳. 숫자를 확인한 학생수 합계 **{total:,}명**.

| 반경 | 학교급 | 학교 수 | 학생수 합계 | 학생수 없는 학교 |
|---|---|---:|---:|---:|
'''+ '\n'.join(summary)+'''\n
## 원본 점검

'''+ '\n'.join(source_notes)+'''\n
각 파일은 열 이름을 직접 읽었으며, 행 수는 CSV 제목줄을 제외한다. 자료의 줄바꿈·인코딩은 원본 그대로다.

### 학교코드 결합 전후와 짝이 없는 학교

'''+ '\n'.join(pairs)+'''\n
- 결합 결과: 폐교를 제외한 기본정보 학교 전부와 현황에만 있는 학교를 합쳤다. 학교코드 중복 없음. 학생수의 숫자 부분은 모두 0 이상이다.
- 현황에만 있는 화명중학교부설방송통신중학교는 기본정보가 없어 폐교 여부, 주소, 좌표가 미확인이다. 학교 수에는 포함하고 거리는 비웠다. 다른 공시연도 자료를 이름으로 억지 결합하지 않았다.

### 학교급별 원본과 대조

'''+ '\n'.join(f'- {g}: {n} ({c}), 원본 학생수(계) {v} → 숫자열 {num}; 원본 전체는 비고에 기록.' for g,n,c,v,num in checks)+'''\n
### 빈 값이나 주의할 학교

'''+ ('\n'.join(f"- {r['학교명']} ({r['학교코드']}): {r['비고']}" for r in missing) if missing else '- 없음')+'\n'
(root/'README.md').write_text(text,encoding='utf-8')
print('중심',lat,lon,'학교수',dict(counts),'학생합계',total,'미확인',[(r['학교명'],r['비고']) for r in missing]);print('검증',checks)
for r in nearest: print('가까운 학교',r['학교명'],r['중동5와의 거리_km'],r['학생수'])
