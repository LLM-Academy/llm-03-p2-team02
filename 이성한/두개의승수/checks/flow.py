"""실제 브라우저(Edge)로 화면을 눌러 보는 점검. 준비: pip install playwright, npm run build
실행: python checks/flow.py main | errors | repeat | phone | keys | svg   (묶음끼리 서로 기대지 않아 동시에 돌려도 된다)"""
import pathlib, sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')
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
        for s in 'AB': btn(g, f'선수 {s} 예시 기록 채우기').click()
    go = lambda g: btn(g, '두 선수 분석하기').click()
    nums = lambda g: g.locator('.wins b, .pas b').all_inner_texts()
    vals = lambda g: g.eval_on_selector_all('.card input', 'e=>e.map(x=>x.value)')
    EX = ['3.7', '3.0', '600', '490', '3.0', '2.4', '380', '305']
    fits = lambda g: g.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".sheet")].every(e=>e.scrollWidth<=e.clientWidth)')
    if PART == 'main':
        g = page(); ok('3D 장면으로 열림', g.locator('.scene canvas').count() == 1); opened(g); ok('홈베이스를 누르면 카드 두 장, 첫 입력란에 포커스', g.locator('.card').count() == 2)
        ex(g); ok('예시가 채워지고 가상 예시 표시', vals(g) == ['가상 선수 A', '600', '3.7', '가상 선수 B', '380', '4.8'] and g.locator('.cap em').count() == 2)
        t = g.evaluate('performance.now()'); go(g); g.wait_for_selector('.sum'); t = g.evaluate('performance.now()') - t; ok('연출 2~3초', 2000 <= t <= 3200, round(t)); full = nums(g); ok('예시 결과', full == EX, full)
        ok('A·B 자리 유지', g.locator('.card.a h3').inner_text() == '가상 선수 A' and g.locator('.card.b h3').inner_text() == '가상 선수 B')
        ok('같은 항목이 같은 높이', all(abs(x) < 1 for x in g.evaluate("[...document.querySelectorAll('.card.a dd')].map((e,i)=>e.getBoundingClientRect().y-document.querySelectorAll('.card.b dd')[i].getBoundingClientRect().y)")))
        txt = g.locator('.app').inner_text(); ok('AI 분석 완료라고 하지 않고 안내 문구가 있음', 'AI' not in txt and '수비·주루를 제외한 타격 기반 시연 결과입니다.' in txt)
        g.set_viewport_size({'width': 1366, 'height': 680}); g.wait_for_timeout(300); r = g.evaluate("(()=>{const e=document.querySelector('.sheet');return e.scrollHeight-e.clientHeight})()"); ok('낮은 노트북 화면에서도 결과가 거의 한눈에', r <= 40, f'넘침 {r}px')
        btn(g, '기록 수정').click(); ok('기록 수정: 입력 유지, 옛 결과 없음', vals(g)[1] == '600' and g.locator('.sum,.wins').count() == 0)
        g.fill('#a-pa', '300'); go(g); btn(g, '건너뛰기').click(); n = nums(g); ok('입력을 바꾸면 결과가 바뀜', n[:4] == ['1.9', '1.5', '300', '238'] or n[:4] == ['1.8', '1.5', '300', '238'], n[:4]); ok('B는 그대로', n[4:] == EX[4:])
        btn(g, '처음으로').click(); ok('처음으로', g.locator('.homeplate').count() == 1 and g.locator('.sheet').count() == 0); ok('오류 없음', not g.errs, g.errs)
    if PART == 'errors':
        g = page(); opened(g); go(g); ok('빈칸 6곳 안내, 분석 안 함', g.locator('.field .err').count() == 6 and g.locator('.status').count() == 0); ok('첫 오류 칸으로 이동', g.evaluate('document.activeElement.id') == 'a-name')
        ex(g); ok('채우면 오류가 사라짐', g.locator('.err').count() == 0)
        for k, v in [('a-pa', '육백'), ('a-pa', '0'), ('a-pa', '900'), ('b-per600', '3승'), ('b-per600', '48')]:
            ex_ = vals(g); g.fill('#' + k, v); go(g); ok(f'{k}={v} 안내하고 입력 유지', g.locator('.err').count() == 1 and g.input_value('#' + k) == v and g.locator('.status,.sum').count() == 0, g.locator('.err').inner_text()); btn(g, f'선수 {k[0].upper()} 예시 기록 채우기').click()
        g.fill('#a-per600', '1.2'); btn(g, '선수 A 기여승수 부호 바꾸기').click(); ok('부호 버튼', g.input_value('#a-per600') == '-1.2'); go(g); btn(g, '건너뛰기').click(); ok('음수 결과', nums(g)[:2] == ['−1.2', '−1.0'], nums(g)[:2]); ok('오류 없음', not g.errs, g.errs)
    if PART == 'repeat':
        g = page(); opened(g); ex(g); g.evaluate("(()=>{const b=document.querySelector('.bar .go');for(let i=0;i<6;i++)b.click()})()"); g.wait_for_selector('.status'); ok('연속 클릭에도 상태 막대 하나', g.locator('.status').count() == 1); g.wait_for_timeout(700); ok('데이터 조각 6개만', g.locator('.bit').count() == 6, g.locator('.bit').count())
        g.wait_for_selector('.sum'); a = nums(g); ok('끝나면 조각이 사라짐', g.locator('.bit').count() == 0); btn(g, '기록 수정').click(); go(g); btn(g, '건너뛰기').click(); ok('건너뛰어도 같은 결과', nums(g) == a == EX)
        for i in range(8): btn(g, '기록 수정').click(); g.fill('#b-pa', str(300 + i * 40)); go(g); btn(g, '건너뛰기').click()
        n = nums(g); ok('8번 더 반복한 결과', n[4:] == ['4.6', '3.8', '580', '473'], n[4:]); g.wait_for_timeout(3000); ok('뒤늦게 바뀌지 않음', nums(g) == n and g.locator('.card').count() == 2 and g.locator('.sum').count() == 1); ok('오류 없음', not g.errs, g.errs)
    if PART == 'phone':
        for w, h in [(390, 844), (360, 640)]:
            g = page(w, h, is_mobile=True, has_touch=True); r = g.locator('.homeplate').bounding_box(); s = g.locator('.start').bounding_box(); ok(f'{w}px 홈베이스 크기와 위치', r['width'] >= 44 and r['y'] + r['height'] < s['y'], [round(x) for x in r.values()]); ok(f'{w}px 첫 화면 가로 넘침 없음', fits(g))
            g.locator('.homeplate').tap(); g.wait_for_function("document.activeElement.id==='a-name'"); ex(g); ok(f'{w}px 입력 글자 16px 이상(확대 방지)', g.evaluate("[...document.querySelectorAll('input')].every(e=>parseFloat(getComputedStyle(e).fontSize)>=16)")); ok(f'{w}px 버튼 높이 44px 이상', g.evaluate("[...document.querySelectorAll('button')].every(e=>e.getBoundingClientRect().height>=43.5)")); ok(f'{w}px 입력 가로 넘침 없음', fits(g))
            x, y = g.locator('.card.a').bounding_box(), g.locator('.card.b').bounding_box(); ok(f'{w}px 세로 배치', y['y'] > x['y'] + x['height']); btn(g, '두 선수 분석하기').tap(); g.wait_for_selector('.sum'); ok(f'{w}px 결과', nums(g) == EX and fits(g))
            for n in ('기록 수정', '처음으로'): btn(g, n).scroll_into_view_if_needed(); ok(f'{w}px {n} 버튼이 화면 안', btn(g, n).bounding_box()['y'] + 44 <= h)
            btn(g, '기록 수정').tap(); ok(f'{w}px 수정으로 돌아감', vals(g)[4] == '380'); ok('오류 없음', not g.errs, g.errs)
    if PART == 'keys':
        g = page(reduced_motion='reduce'); K = g.keyboard; K.press('Tab'); ok('첫 탭이 홈베이스', g.evaluate("document.activeElement.className") == 'homeplate'); ok('포커스 테두리', g.evaluate("getComputedStyle(document.activeElement).outlineStyle") == 'solid'); K.press('Enter'); g.wait_for_function("document.activeElement.id==='a-name'")
        for t in ['김가상', '500', '2.4']: K.type(t); K.press('Tab')
        for _ in range(3): K.press('Tab')
        ok('탭으로 B 카드까지', g.evaluate('document.activeElement.id') == 'b-name', g.evaluate('document.activeElement.id'))
        for t in ['이가상', '450', '-0.3']: K.type(t); K.press('Tab')
        g.focus('#b-per600'); K.press('Enter'); g.wait_for_selector('.status'); ok('움직임 줄이기: 비행 연출 없음', g.locator('.flight').count() == 0); K.press('Escape'); g.wait_for_selector('.sum'); ok('Esc로 건너뛰기, 결과로 포커스', g.evaluate('document.activeElement.id') == 'result-title'); ok('값', nums(g) == ['2.0', '1.6', '500', '406', '−0.2', '−0.2', '450', '364'], nums(g))
        K.press('Tab'); ok('다음 탭은 기록 수정', g.evaluate('document.activeElement.textContent') == '기록 수정'); K.press('Enter'); ok('키보드로 수정, 입력 유지', vals(g)[0] == '김가상'); ok('오류 없음', not g.errs, g.errs)
    if PART == 'svg':
        for w, h in [(1440, 900), (390, 844)]:
            g = page(w, h, '?scene=svg'); ok(f'{w}px SVG 대체 장면', g.locator('.scene.flat svg').count() == 1 and g.locator('canvas').count() == 0); opened(g); ex(g); go(g); g.wait_for_timeout(700); ok(f'{w}px 데이터 조각', g.locator('.bit').count() == 6); g.wait_for_selector('.sum'); ok(f'{w}px 결과', nums(g) == EX); ok('오류 없음', not g.errs, g.errs)
        g = page(); g.evaluate("document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()"); g.wait_for_selector('.scene.flat'); g.wait_for_timeout(300); opened(g); ok('3D가 도중에 꺼져도 이어짐', g.locator('.card').count() == 2)
    b.close()
sys.exit(bool(bad))
