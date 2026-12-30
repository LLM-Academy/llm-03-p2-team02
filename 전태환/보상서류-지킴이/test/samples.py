"""가상 서류 그림 3장을 만든다. 이름·주소·구역은 모두 지어낸 것. 개업일에는 일부러 얼룩을 넣어 '헷갈린 칸'이 생기게 한다."""
from playwright.sync_api import sync_playwright
D={'notice':('영업보상 서류 제출 안내','가상1구역 상가 세입자분께 알려 드립니다.',[('구역명','가상1구역'),('사업종류','주택재개발사업'),('공람공고일','2021년 5월 10일'),('제출기한','2027년 1월 15일')]),
'biz':('사업자등록증','시연을 위해 지어낸 내용입니다.',[('상호','바다고깃집'),('성명','김가상'),('개업연월일','2019년 3월 2일'),('사업장소재지','부산광역시 예시구 바다로 12, 1층')]),
'lease':('상가 임대차계약서','시연을 위해 지어낸 내용입니다.',[('임차인','김가상'),('소재지','부산광역시 예시구 바다로 21, 1층'),('계약기간','2023년 3월 2일부터 2년')])}
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_page(viewport={'width':1000,'height':900},device_scale_factor=1.6)
    for k,(t,s,r) in D.items():
        stain="<i style='position:absolute;left:300px;top:44px;width:260px;height:7px;transform:rotate(-7deg);background:#333c'></i>"
        c.set_content(f"<body style=\"margin:0;height:900px;box-sizing:border-box;padding:70px 80px;font:30px/1.5 'Noto Sans CJK KR';background:#fff;color:#1a1a1a\"><h1 style='font-size:44px;text-align:center;margin:0'>{t}</h1><p style='text-align:center;font-size:22px;color:#555;margin:14px 0 46px'>{s}</p>"+''.join(f"<div style='position:relative;padding:22px 6px;border-top:1px solid #ddd'>{a} : {v}{stain if a=='개업연월일' else ''}</div>" for a,v in r)+"<p style='position:absolute;bottom:44px;left:0;right:0;text-align:center;font-size:24px;color:#a33'>시연용 가상 서류</p></body>")
        c.screenshot(path=f'public/samples/{k}.png')
