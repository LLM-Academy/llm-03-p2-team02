#!/usr/bin/env python3
"""동네 중심 좌표와 학교 좌표의 1km 직선거리 집계."""
import csv
import json
import math
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
DONG_FILE = HERE.parents[2] / '차현우/길잡이/data/dong_table.json'
SCHOOL_FILE = HERE / '학교_학생수.csv'
CSV_FILE = HERE / '동별_학교.csv'
JSON_FILE = HERE / 'dong_schools.json'
RADIUS_KM = 1.0
EARTH_KM = 6371.0088
KEYS = ['elem_count','elem_students','mid_count','mid_students','high_count','high_students','total_count','total_students']
CSV_FIELDS = ['dong_code','dong_name','gu','초_학교수','초_학생수','중_학교수','중_학생수','고_학교수','고_학생수','전체_학교수','전체_학생수','가장가까운학교','가장가까운학교_거리_km','1km안_학교이름']
GRADE_KEYS = {'초등학교':('elem_count','elem_students'),'중학교':('mid_count','mid_students'),'고등학교':('high_count','high_students')}

def coordinate(a,b):
    try:
        a,b=float(a),float(b)
        if not (math.isfinite(a) and math.isfinite(b) and -90<=a<=90 and -180<=b<=180): return None
        return a,b
    except (ValueError,TypeError): return None

def haversine(a,b,c,d):
    lat1,lon1,lat2,lon2=map(math.radians,(a,b,c,d))
    x=math.sin((lat2-lat1)/2)**2+math.cos(lat1)*math.cos(lat2)*math.sin((lon2-lon1)/2)**2
    return 2*EARTH_KM*math.asin(min(1,math.sqrt(x)))

with DONG_FILE.open(encoding='utf-8') as f: dongs=json.load(f)['dongs']
with SCHOOL_FILE.open(encoding='utf-8-sig',newline='') as f: schools=list(csv.DictReader(f))
assert len(dongs)==62 and len({str(d['dong_code']) for d in dongs})==62
assert len(schools)==615 and len({s['학교코드'] for s in schools})==len(schools)
valid=[]; excluded=[]
for s in schools:
    assert s['학교급'] in GRADE_KEYS
    point=coordinate(s['위도'],s['경도'])
    if point is None or not (34.9<=point[0]<=35.5 and 128.7<=point[1]<=129.4):
        excluded.append((s['학교명'],s['학교코드'])); continue
    student=s['학생수'].strip()
    if student and (not student.isdigit() or int(student)<0): raise ValueError('학생수 오류 '+s['학교명'])
    valid.append((s,point,int(student) if student else None))

csv_rows=[];result={}
for d in dongs:
    code=str(d['dong_code']); point=coordinate(d.get('lat'),d.get('lng'))
    row={'dong_code':code,'dong_name':d['dong_name'],'gu':d['gu']}
    if point is None:
        values={k:None for k in KEYS}; nearest=None;within=[]
    else:
        distances=sorted(((haversine(*point,*loc),s,student) for s,loc,student in valid), key=lambda x:(x[0],x[1]['학교코드']))
        nearest=distances[0] if distances else None
        within=[x for x in distances if x[0]<=RADIUS_KM]
        values={k:0 for k in KEYS}
        for _,s,n in within:
            count,students=GRADE_KEYS[s['학교급']];values[count]+=1
            if n is None: values[students]=None
            elif values[students] is not None: values[students]+=n
        values['total_count']=sum(values[k] for k in ('elem_count','mid_count','high_count'))
        amounts=[values[k] for k in ('elem_students','mid_students','high_students')]
        values['total_students']=None if None in amounts else sum(amounts)
    result[code]=values
    for col,k in zip(CSV_FIELDS[3:11],KEYS):row[col]=values[k]
    row['가장가까운학교']=nearest[1]['학교명'] if nearest else ''
    row['가장가까운학교_거리_km']=f'{nearest[0]:.2f}' if nearest else ''
    row['1km안_학교이름']='; '.join(x[1]['학교명'] for x in within)
    csv_rows.append(row)

with CSV_FILE.open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=CSV_FIELDS);writer.writeheader();writer.writerows(csv_rows)
payload={'meta':{'source':'한국교육학술정보원 학교알리미','year':2026,'radius_km':1,'method':'동 중심(그 동 점포 좌표의 평균)에서 직선거리','generated_at':datetime.now().astimezone().date().isoformat()},'dongs':result}
with JSON_FILE.open('w',encoding='utf-8') as f: json.dump(payload,f,ensure_ascii=False,indent=2);f.write('\n')
assert set(result)=={str(d['dong_code']) for d in dongs}
for row in csv_rows:
    values=result[row['dong_code']]
    for col,k in zip(CSV_FIELDS[3:11],KEYS):assert row[col]==values[k]
    if values['total_count'] is not None:
        assert values['total_count']==sum(values[k] for k in ['elem_count','mid_count','high_count'])
        if values['total_students'] is not None: assert values['total_students']==sum(values[k] for k in ['elem_students','mid_students','high_students'])
print('동네',len(dongs),'좌표로 세지 못한 학교',excluded)
for row in csv_rows:
    if row['dong_name']=='중1동' or row['전체_학교수']==0: print(json.dumps(row,ensure_ascii=False))
