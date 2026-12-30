"""정답을 아는 가상 서류 20세트를 앱에 넣어 채점한다. 서버를 켠 뒤 실행. 사람이 고치지 않은 상태로 잰다."""
import random,io,json,uuid,urllib.request
from PIL import Image,ImageFilter
from playwright.sync_api import sync_playwright
R=random.Random(7);U='http://localhost:3111'
KO=lambda d:'{}년 {}월 {}일'.format(*map(int,d.split('-')))
F={'notice':['project','zone','baseDate','dueDate'],'biz':['shop','owner','openDate','address'],'lease':['tenant','address','startDate']}
L={'notice':['사업종류','구역명','공람공고일','제출기한'],'biz':['상호','성명','개업연월일','사업장소재지'],'lease':['임차인','소재지','계약기간']}
T={'notice':'영업보상 서류 제출 안내','biz':'사업자등록증','lease':'상가 임대차계약서'}
def post(u,b,ct):return json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(U+u,b,{'content-type':ct}),timeout=120))
def case(i):
    road,no,name=R.choice(['바다로','솔밭길','예시로','가온로']),R.randint(3,98),R.choice(['김가상','이예시','박모의','최시험'])
    ad=f'부산광역시 예시구 {road} {no}, {R.randint(1,3)}층';err=['address','name','open','project','none'][i%5]
    a={'notice':{'project':'주택재건축사업' if err=='project' else '주택재개발사업','zone':f'가상{R.randint(1,9)}구역','baseDate':'2021-05-10','dueDate':'2027-01-15'},
     'biz':{'shop':R.choice(['바다고깃집','솔잎분식','가온세탁소','예시미용실']),'owner':name,'openDate':'2022-04-07' if err=='open' else f'201{R.randint(5,9)}-0{R.randint(1,9)}-1{R.randint(0,9)}','address':ad},
     'lease':{'tenant':'정다름' if err=='name' else name,'address':ad.replace(f' {no},',f' {no+10},') if err=='address' else ad,'startDate':'2019-11-02' if err!='open' else '2022-04-01'}}
    return a,err
rows=[];tot=wrong=silent=flag=0
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_page(viewport={'width':1000,'height':620})
    for i in range(20):
        a,err=case(i);got={};quo={}
        for k in F:
            body=''.join(f'<div>{l} : {KO(a[k][f]) if f.endswith("Date") else a[k][f]}{"부터 2년" if f=="startDate" else ""}</div>' for l,f in zip(L[k],F[k]))
            c.set_content(f"<body style=\"margin:0;padding:50px 60px;font:30px/1.9 'Noto Sans CJK KR';background:#fff;color:#111\"><h1 style='font-size:40px;text-align:center'>{T[k]}</h1>{body}</body>")
            im=Image.open(io.BytesIO(c.screenshot())).convert('RGB')
            if i%2: im=im.rotate(R.uniform(-1.5,1.5),fillcolor=(225,225,220),expand=True).filter(ImageFilter.GaussianBlur(.9))
            o=io.BytesIO();im.save(o,'JPEG',quality=70 if i%2 else 92);bd=uuid.uuid4().hex
            r=post('/api/parse',(f'--{bd}\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n').encode()+o.getvalue()+f'\r\n--{bd}--\r\n'.encode(),f'multipart/form-data; boundary={bd}')
            e=post('/api/extract',json.dumps({'kind':k,'rawText':r['data']['rawText'],'secondText':r['data']['secondText']}).encode(),'application/json')['data']
            got[k],quo[k]=e['fields'],e['quotes'];sq=lambda s:s.replace(' ','').replace(',','').replace('.','')
            for f in F[k]:
                tot+=1;u=f in e['unclear'];flag+=u
                if sq(e['fields'][f])!=sq(a[k][f]):
                    wrong+=1;silent+=not u;print(' 틀림',i,k,f,repr(e['fields'][f]),'정답',a[k][f],'확인표시' if u else '표시없음')
        rows.append({'err':err,'all':got,'quotes':quo,'truth':a})
print(f'칸 {tot} / 틀리게 읽음 {wrong} / 그중 확인표시 없음 {silent} / 확인표시 {flag}')
json.dump(rows,open('/tmp/rows.json','w'),ensure_ascii=False)
