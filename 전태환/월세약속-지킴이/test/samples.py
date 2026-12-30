"""가상 계약서와 사업자등록증 그림을 만든다. 이름과 주소는 모두 지어낸 것. 보증금에는 일부러 줄을 그어 '헷갈린 칸'이 생기게 한다."""
from playwright.sync_api import sync_playwright
D={'lease':('상가 임대차계약서',[('임대인','박예시'),('임차인','김가상'),('소재지','부산광역시 중구 예시로 12, 1층'),('보증금','2,000만 원'),('차임','월 100만 원'),('계약기간','2025년 3월 1일부터 2년')]),
'biz':('사업자등록증',[('상호','모래시계 옷가게'),('성명','김가상'),('개업연월일','2025년 3월 5일'),('사업장소재지','부산광역시 중구 예시로 21, 1층')])}
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_page(viewport={'width':1000,'height':900},device_scale_factor=1.6)
    for k,(t,r) in D.items():
        stain="<i style='position:absolute;left:120px;top:46px;width:270px;height:6px;transform:rotate(-5deg);background:#333c'></i>"
        c.set_content(f"<body style=\"margin:0;height:900px;box-sizing:border-box;padding:60px 80px;font:30px/1.5 'Noto Sans CJK KR';background:#fff;color:#1a1a1a\"><h1 style='font-size:44px;text-align:center;margin:0'>{t}</h1><p style='text-align:center;font-size:22px;color:#555;margin:10px 0 36px'>시연을 위해 지어낸 내용입니다.</p>"+''.join(f"<div style='position:relative;padding:20px 6px;border-top:1px solid #ddd'>{a} : {v}{stain if a=='보증금' else ''}</div>" for a,v in r)+"<p style='position:absolute;bottom:34px;left:0;right:0;text-align:center;font-size:24px;color:#a33'>시연용 가상 서류</p></body>")
        c.screenshot(path=f'public/samples/{k}.png')
