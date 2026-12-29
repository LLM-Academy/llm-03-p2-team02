"""실제 브라우저(Edge)로 화면을 눌러 보는 점검. 준비: pip install playwright, npm run build
실행: python checks/flow.py all | main | errors | repeat | phone | keys | spots | dash | ax   (묶음끼리 서로 기대지 않아 동시에 돌려도 된다)"""
import pathlib, sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')
PARTS = 'main errors repeat phone keys spots dash ax'.split()
if sys.argv[1] == 'all':   # 묶음을 차례로 모두 돌린다
    import subprocess; sys.exit(max(subprocess.call([sys.executable, __file__, p]) for p in PARTS))
PART = sys.argv[1]; U = (pathlib.Path(__file__).resolve().parent.parent / 'dist/index.html').as_uri(); bad = 0
def ok(n, v, x=''):
    global bad; bad += not v; print(f"[{PART}]", 'OK  ' if v else 'FAIL', n, x)
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge', args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    def page(w=1440, h=900, q='', **k):
        g = b.new_context(viewport={'width': w, 'height': h}, **k).new_page(); g.set_default_timeout(8000); g.errs = []
        g.on('pageerror', lambda e: g.errs.append(str(e))); g.goto(U + q); g.wait_for_function("document.querySelector('.app').style.getPropertyValue('--hx')"); return g
    btn = lambda g, n: g.get_by_role('button', name=n, exact=True)
    def opened(g): g.locator('.homeplate').click(); g.wait_for_function("document.activeElement.id==='a-name'")
    def ex(g):
        for k, v in zip(['a-name', 'a-pa', 'a-per600', 'b-name', 'b-pa', 'b-per600'], ['가상 선수 A', '600', '3.7', '가상 선수 B', '380', '4.8']): g.fill('#' + k, v)
    go = lambda g: btn(g, '두 선수 분석하기').click()
    nums = lambda g: g.locator('.wins b, .pas b').all_inner_texts()
    vals = lambda g: g.eval_on_selector_all('.card input', 'e=>e.map(x=>x.value)')
    EX = ['3.7', '3.0', '600', '490', '3.0', '2.4', '380', '305']
    fits = lambda g: g.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".sheet")].every(e=>e.scrollWidth<=e.clientWidth)')
    if PART == 'dash':
        import os; shot = os.environ.get('SHOT')
        g = page(); g.locator('.spot.dug').click(); g.wait_for_selector('.dash'); big = lambda: g.locator('.dash .big').all_inner_texts()
        ok('3루 더그아웃을 누르면 구단 관계자 화면, 제목에 포커스', g.evaluate("document.activeElement.id==='dash-title'")); ok('1승 = 관중 +7,134명, 입장 수입 +1.20억 원 (조사노트와 같음), 굿즈 +0.32억 원 (정효림 자료)', big()[1:4] == ['+7,134명', '+1.20억 원', '+0.32억 원'], big())
        btn(g, '+7승 (승률 5할)').click(); ok('+7승이면 승률 5할 이상', big()[0] == '0.454 → 0.504', big()[0]); ok('표로 보기가 차트마다 있음', g.locator('.dash details').count() == 4)
        if shot: g.screenshot(path=shot + '/club.png', full_page=False); g.locator('.dash').evaluate('e=>e.scrollTo(0,9999)'); g.screenshot(path=shot + '/club2.png')
        g.locator('.dash .tile').nth(1).click(); how = g.locator('.dash .how').inner_text(); ok('칸을 누르면 계산 방식이 펼쳐짐 (식과 0.7375의 근거)', '1,360,401명' in how and '0.7375' in how and '80건' in how, how[:80]); g.locator('.dash .tile').nth(3).click(); ok('가정값은 왜 그 값인지 보여 줌', '66.93억' in g.locator('.dash .how').nth(1).inner_text()); ok('범례가 자기 칸 안에 있음', g.evaluate("[...document.querySelectorAll('.dash .legend')].every(l=>{const a=l.getBoundingClientRect(),b=l.closest('.panel').getBoundingClientRect();return a.top>=b.top&&a.bottom<=b.bottom})"))
        ok('대시보드 안에는 화면을 바꾸는 버튼이 없음', g.get_by_role('button', name='사직 상권', exact=True).count() == 0 and '구단 관계자' in g.locator('#dash-title').inner_text()); g.keyboard.press('Escape'); g.wait_for_selector('.dash', state='detached')
        g.wait_for_timeout(150); ok('Esc로 닫히고 눌렀던 더그아웃으로 포커스', g.evaluate("document.activeElement.classList.contains('dug')"), g.evaluate("document.activeElement.outerHTML.slice(0,80)"))
        g.locator('.spot.board').click(); g.wait_for_selector('.dash'); ok('전광판을 누르면 사직 상권 화면: 가설 표시와 예시값 안내, 처음 값은 굿즈 1명당 4,439원', g.eval_on_selector_all('.fields input', 'e=>e.map(x=>x.value)') == ['100', '4439'] and '23.1%' in g.locator('.dash').inner_text() and '사직 상권' in g.locator('#dash-title').inner_text() and g.locator('.dash em.guess').count() >= 4 and '예시값' in g.locator('.dash').inner_text())
        a = big()[1]; g.locator('.fields input').nth(1).fill('50000'); ok('객단가를 바꾸면 매출이 바뀜', big()[1] != a, f'{a} → {big()[1]}')
        btn(g, '구장 주변 가게').click(); ok('가게 종류를 누르면 예시값으로 바뀜', g.eval_on_selector_all('.fields input', 'e=>e.map(x=>x.value)') == ['3', '15000'])
        if shot: g.screenshot(path=shot + '/shop.png')
        ok('가로로 넘치지 않음', g.evaluate('document.querySelector(".dash").scrollWidth<=innerWidth')); g.keyboard.press('Escape'); g.wait_for_selector('.dash', state='detached')
        opened(g); ex(g); go(g); g.wait_for_selector('.sum'); btn(g, '이 차이를 관중·매출로 보기').click(); g.wait_for_selector('.dash')
        ok('비교 결과의 승수 차이가 들어감', g.locator('.dash output').inner_text() == '+0.6승' and '가상 선수 A' in g.locator('.from').inner_text(), g.locator('.dash output').inner_text())
        m = page(390, 780, has_touch=True, is_mobile=True); m.locator('.spot.dug').tap(); m.wait_for_selector('.dash'); ok('휴대전화 폭에서 넘치지 않음', m.evaluate('document.querySelector(".dash").scrollWidth<=innerWidth'))
        if shot: m.screenshot(path=shot + '/phone.png')
        ok('오류 없음', not g.errs and not m.errs, g.errs + m.errs)
    if PART == 'main':
        g = page(); ok('2D 구장으로 열림: 누르는 곳 3곳, 따로 둔 시작 버튼 없음', g.locator('.scene svg').count() == 1 and g.locator('canvas').count() == 0 and g.locator('.spot').count() == 3 and g.locator('.hero button').count() == 3); opened(g); ok('홈베이스를 누르면 카드 두 장, 첫 입력란에 포커스', g.locator('.card').count() == 2)
        ex(g); ok('직접 써넣을 수 있고 예시 채우기 버튼은 없음', vals(g) == ['가상 선수 A', '600', '3.7', '가상 선수 B', '380', '4.8'] and g.get_by_text('예시 기록 채우기').count() == 0)
        t = g.evaluate('performance.now()'); go(g); g.wait_for_selector('.sum'); t = g.evaluate('performance.now()') - t; ok('연출 2~3초', 2000 <= t <= 3200, round(t)); full = nums(g); ok('예시 결과', full == EX, full)
        ok('A·B 자리 유지', g.locator('.card.a h3').inner_text() == '가상 선수 A' and g.locator('.card.b h3').inner_text() == '가상 선수 B')
        ok('같은 항목이 같은 높이', all(abs(x) < 1 for x in g.evaluate("[...document.querySelectorAll('.card.a dd')].map((e,i)=>e.getBoundingClientRect().y-document.querySelectorAll('.card.b dd')[i].getBoundingClientRect().y)")))
        txt = g.locator('.app').inner_text(); ok('AI 분석 완료라고 하지 않고 안내 문구가 있음', 'AI' not in txt and '수비·주루를 제외한 타격 기반 시연 결과입니다.' in txt)
        g.set_viewport_size({'width': 1366, 'height': 680}); g.wait_for_timeout(300); r = g.evaluate("(()=>{const e=document.querySelector('.sheet');return e.scrollHeight-e.clientHeight})()"); ok('낮은 노트북 화면에서도 결과가 거의 한눈에', r <= 40, f'넘침 {r}px')
        btn(g, '선수 변경').click(); ok('선수 변경: 입력 유지, 옛 결과 없음', vals(g)[1] == '600' and g.locator('.sum,.wins').count() == 0)
        g.fill('#a-pa', '300'); go(g); btn(g, '건너뛰기').click(); n = nums(g); ok('입력을 바꾸면 결과가 바뀜', n[:4] == ['1.9', '1.5', '300', '238'] or n[:4] == ['1.8', '1.5', '300', '238'], n[:4]); ok('B는 그대로', n[4:] == EX[4:])
        btn(g, '처음으로').click(); ok('처음으로', g.locator('.homeplate').count() == 1 and g.locator('.sheet').count() == 0); ok('오류 없음', not g.errs, g.errs)
    if PART == 'errors':
        g = page(); opened(g); go(g); ok('빈칸 6곳 안내, 분석 안 함', g.locator('.field .err').count() == 6 and g.locator('.status').count() == 0); ok('첫 오류 칸으로 이동', g.evaluate('document.activeElement.id') == 'a-name')
        ex(g); ok('채우면 오류가 사라짐', g.locator('.err').count() == 0)
        for k, v in [('a-pa', '육백'), ('a-pa', '0'), ('a-pa', '900'), ('b-per600', '3승'), ('b-per600', '48')]:
            ex_ = vals(g); g.fill('#' + k, v); go(g); ok(f'{k}={v} 안내하고 입력 유지', g.locator('.err').count() == 1 and g.input_value('#' + k) == v and g.locator('.status,.sum').count() == 0, g.locator('.err').inner_text()); ex(g)
        g.fill('#a-per600', '1.2'); btn(g, '선수 A 기여승수 부호 바꾸기').click(); ok('부호 버튼', g.input_value('#a-per600') == '-1.2'); go(g); btn(g, '건너뛰기').click(); ok('음수 결과', nums(g)[:2] == ['−1.2', '−1.0'], nums(g)[:2]); ok('오류 없음', not g.errs, g.errs)
    if PART == 'repeat':
        g = page(); opened(g); ex(g); g.evaluate("(()=>{const b=document.querySelector('.bar .go');for(let i=0;i<6;i++)b.click()})()"); g.wait_for_selector('.status'); ok('연속 클릭에도 상태 막대 하나', g.locator('.status').count() == 1); g.wait_for_timeout(700); ok('데이터 조각 6개만', g.locator('.bit').count() == 6, g.locator('.bit').count())
        g.wait_for_selector('.sum'); a = nums(g); ok('끝나면 조각이 사라짐', g.locator('.bit').count() == 0); btn(g, '선수 변경').click(); go(g); btn(g, '건너뛰기').click(); ok('건너뛰어도 같은 결과', nums(g) == a == EX)
        for i in range(8): btn(g, '선수 변경').click(); g.fill('#b-pa', str(300 + i * 40)); go(g); btn(g, '건너뛰기').click()
        n = nums(g); ok('8번 더 반복한 결과', n[4:] == ['4.6', '3.8', '580', '473'], n[4:]); g.wait_for_timeout(3000); ok('뒤늦게 바뀌지 않음', nums(g) == n and g.locator('.card').count() == 2 and g.locator('.sum').count() == 1); ok('오류 없음', not g.errs, g.errs)
    if PART == 'phone':
        for w, h in [(390, 844), (360, 640)]:
            g = page(w, h, is_mobile=True, has_touch=True); r = g.locator('.homeplate').bounding_box(); P = [x.bounding_box() for x in g.locator('.pill').all()]; hit = lambda a, c: a['x'] < c['x'] + c['width'] and c['x'] < a['x'] + a['width'] and a['y'] < c['y'] + c['height'] and c['y'] < a['y'] + a['height']
            ok(f'{w}px 홈베이스 44px 이상, 이름표 3개가 화면 안이고 서로 겹치지 않음', r['width'] >= 44 and all(q['x'] >= 0 and q['x'] + q['width'] <= w and q['height'] >= 44 for q in P) and not any(hit(P[i], P[j]) for i in range(3) for j in range(i)), [round(q['x']) for q in P]); ok(f'{w}px 첫 화면 가로 넘침 없음', fits(g))
            g.locator('.homeplate').tap(); g.wait_for_function("document.activeElement.id==='a-name'"); ex(g); ok(f'{w}px 입력 글자 16px 이상(확대 방지)', g.evaluate("[...document.querySelectorAll('input')].every(e=>parseFloat(getComputedStyle(e).fontSize)>=16)")); ok(f'{w}px 버튼 높이 44px 이상', g.evaluate("[...document.querySelectorAll('button')].every(e=>e.getBoundingClientRect().height>=43.5)")); ok(f'{w}px 입력 가로 넘침 없음', fits(g))
            x, y = g.locator('.card.a').bounding_box(), g.locator('.card.b').bounding_box(); ok(f'{w}px 세로 배치', y['y'] > x['y'] + x['height']); btn(g, '두 선수 분석하기').tap(); g.wait_for_selector('.sum'); ok(f'{w}px 결과', nums(g) == EX and fits(g))
            for n in ('선수 변경', '처음으로'): btn(g, n).scroll_into_view_if_needed(); ok(f'{w}px {n} 버튼이 화면 안', btn(g, n).bounding_box()['y'] + 44 <= h)
            btn(g, '선수 변경').tap(); ok(f'{w}px 수정으로 돌아감', vals(g)[4] == '380'); ok('오류 없음', not g.errs, g.errs)
    if PART == 'keys':
        g = page(reduced_motion='reduce'); K = g.keyboard; K.press('Tab'); ok('첫 탭은 로고', g.evaluate("document.activeElement.classList.contains('logo')")); K.press('Tab'); ok('다음 탭이 홈베이스', g.evaluate("document.activeElement.classList.contains('homeplate')")); ok('포커스 테두리', g.evaluate("getComputedStyle(document.activeElement).outlineStyle") == 'solid'); K.press('Enter'); g.wait_for_function("document.activeElement.id==='a-name'")
        for t in ['김가상', '500', '2.4']: K.type(t); K.press('Tab')
        for _ in range(2): K.press('Tab')
        ok('탭으로 B 카드까지', g.evaluate('document.activeElement.id') == 'b-name', g.evaluate('document.activeElement.id'))
        for t in ['이가상', '450', '-0.3']: K.type(t); K.press('Tab')
        g.focus('#b-per600'); K.press('Enter'); g.wait_for_selector('.status'); ok('움직임 줄이기: 비행 연출 없음', g.locator('.flight').count() == 0); K.press('Escape'); g.wait_for_selector('.sum'); ok('Esc로 건너뛰기, 결과로 포커스', g.evaluate('document.activeElement.id') == 'result-title'); ok('값', nums(g) == ['2.0', '1.6', '500', '406', '−0.2', '−0.2', '450', '364'], nums(g))
        K.press('Tab'); ok('다음 탭은 선수 변경', g.evaluate('document.activeElement.textContent') == '선수 변경'); K.press('Enter'); ok('키보드로 수정, 입력 유지', vals(g)[0] == '김가상'); ok('오류 없음', not g.errs, g.errs)
    if PART == 'spots':
        off = "(([b,f])=>{const B=document.querySelector(b).getBoundingClientRect(),F=document.querySelector(f).getBoundingClientRect();return Math.hypot(B.x+B.width/2-F.x-F.width/2,B.y+B.height/2-F.y-F.height/2)})"
        g = page()
        for w, h in [(1440, 900), (1024, 768), (390, 844), (844, 390)]:
            g.set_viewport_size({'width': w, 'height': h}); g.wait_for_timeout(250); far = [g.evaluate(off, x) for x in (['.homeplate', '.f-home'], ['.spot.dug', '.f-dug'], ['.spot.board', '.f-board'])]
            ok(f'{w}x{h} 버튼이 그림의 홈베이스·더그아웃·전광판 위에 있음', max(far) < 2, [round(x, 1) for x in far]); ok(f'{w}x{h} 가로 넘침 없음', fits(g))
        g.locator('.spot.board').hover(); ok('올리면 전광판 테두리가 강조됨', g.get_attribute('.f-board', 'stroke') == '#ff8a3d'); g.locator('.homeplate').click(); ok('누르면 그곳으로 빨려드는 전환이 시작됨', g.locator('.app.dive.dive-home').count() == 1); b0 = g.locator('.homeplate .pill').bounding_box(); g.wait_for_timeout(200); bx = g.locator('.homeplate .pill').bounding_box(); ok('선수 비교 버튼이 커지지 않고 줄어들며 홈베이스 쪽으로 들어감', bx['width'] < b0['width'] + 1 and bx['height'] <= b0['height'] + 1 and bx['y'] < b0['y'], [b0, bx]); g.wait_for_function("document.activeElement.id==='a-name'"); ok('전환이 끝나면 원래 크기로 돌아옴', g.locator('.app.dive').count() == 0); ex(g); go(g); g.wait_for_timeout(700); ok('데이터 조각', g.locator('.bit').count() == 6); g.wait_for_selector('.sum'); ok('결과', nums(g) == EX); ok('오류 없음', not g.errs, g.errs)
    if PART == 'ax':
        g = page(); opened(g); say = lambda: g.locator('.ax p').inner_text()
        g.fill('#ax-q', '황성빈 빼고 전민재 넣으면 어때?'); g.keyboard.press('Enter'); g.wait_for_function("document.querySelector('#b-name').value==='전민재'")
        ok('문장의 두 선수를 A·B 칸에 채움', vals(g) == ['황성빈', '506', '0.95', '전민재', '520', '1.54'], vals(g)); ok('채우기만 하고 계산은 시작하지 않음', g.locator('.status,.sum').count() == 0 and '확인한 뒤' in say())
        ok('카드에 구단과 예측 표시', g.locator('.cap em').all_inner_texts() == ['롯데, 2027 예측', '롯데, 2027 예측']); go(g); btn(g, '건너뛰기').click(); n = nums(g)
        ok('기획안 식대로 계산됨 (600타석 기준 × 타석 ÷ 600, 예상 타석 0.84 × 타석 − 14)', n == ['0.8', '0.7', '506', '411', '1.3', '1.1', '520', '423'], n); ok('결과 안내가 계산 방식으로 바뀜', '메이저리그 공개 WAR 방식' in g.locator('.note').inner_text()); btn(g, '선수 변경').click()
        g.fill('#ax-q', '레이예스는 어때'); btn(g, '칸 채우기').click(); g.wait_for_function("document.querySelector('#a-name').value==='레이예스'"); ok('한 명뿐이면 B를 비우고 되물음', vals(g)[3:] == ['', '', ''] and '한 명만' in say() and g.locator('.ax p.warn').count() == 1)
        g.fill('#ax-q', '홍길동과 임꺽정 비교'); btn(g, '칸 채우기').click(); g.wait_for_function("document.querySelector('#a-name').value===''"); ok('자료에 없는 이름이면 앞 값을 남기지 않음', vals(g) == [''] * 6 and '찾지 못했습니다' in say())
        g.locator('#a-name').press_sequentially('윤'); S = g.locator('.card.a .sug li'); ok('이름 일부만 써도 추천, 롯데 선수가 먼저', S.count() >= 2 and S.first.inner_text().startswith('윤동희') and '롯데' in S.first.inner_text(), S.all_inner_texts())
        g.keyboard.press('Enter'); ok('Enter로 고르면 타석과 승수가 함께 들어가고 분석은 시작하지 않음', vals(g)[:3] == ['윤동희', '308', '2.43'] and g.locator('.sug,.status').count() == 0, vals(g)[:3])
        g.fill('#b-name', ''); g.locator('#b-name').press_sequentially('구자'); g.locator('.card.b .sug li').first.click(); ok('눌러서 고르면 이적 현황이 보임', vals(g)[3:] == ['구자욱', '497', '5.94'] and '삼성 → SSG' in g.locator('.card.b .field').first.locator('.hint').inner_text(), vals(g)[3:])
        g.keyboard.press('ArrowDown'); go(g); btn(g, '건너뛰기').click(); ok('고른 두 선수로 바로 계산됨', nums(g)[:1] == ['1.2'] and g.locator('.card.b h3').inner_text() == '구자욱', nums(g)); btn(g, '선수 변경').click()
        g.fill('#a-pa', '300'); ok('값을 고치면 자료 표시가 사라짐', g.locator('.card.a .cap em').count() == 0)
        g.locator('.logo').click(); g.wait_for_function("document.querySelectorAll('.spot').length===3"); ok('로고를 누르면 새로고침되어 첫 화면', g.locator('.sheet').count() == 0)
        m = page(390, 844, is_mobile=True, has_touch=True); m.locator('.homeplate').tap(); m.wait_for_function("document.activeElement.id==='a-name'"); ok('휴대전화 폭에서 넘치지 않음', fits(m)); ok('오류 없음', not g.errs and not m.errs, g.errs + m.errs)
    b.close()
sys.exit(bool(bad))
