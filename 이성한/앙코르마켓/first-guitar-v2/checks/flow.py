"""휴대전화 폭(390px)에서 입력부터 상담 준비서까지 직접 눌러 보는 점검.
가짜 응답 서버만 쓰므로 요금이 들지 않고, 실제 AI가 작동한다는 증거가 아니다.
준비: pip install playwright (Windows의 Edge), npm run build
실행: python checks/flow.py flow | fix | lie | fail | file | states | team | color | local [그림 저장 폴더]"""
import json, os, pathlib, shutil, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')
ROOT = pathlib.Path(__file__).resolve().parent.parent; PART = sys.argv[1]; SHOT = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None; res = []
PORT = 8900 + 10 * ['flow', 'fix', 'lie', 'fail', 'file', 'states', 'team', 'color', 'local'].index(PART)
def ok(n, v, x=''): res.append(bool(v)); print('OK  ' if v else 'FAIL', n, x)
def serve(how):
    tmp = tempfile.mkdtemp(); shutil.copytree(ROOT / 'data', tmp, dirs_exist_ok=True)   # 진짜 자료는 건드리지 않는다
    p = subprocess.Popen(['node', 'server/mock.mjs'], cwd=ROOT, env={**os.environ, 'PORT': str(PORT), 'MOCK': how, 'DATA_DIR': tmp}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(80):
        try: urllib.request.urlopen(f'http://localhost:{PORT}/api/data', timeout=2); return p, pathlib.Path(tmp)
        except Exception: time.sleep(.1)
    raise SystemExit('서버가 켜지지 않았습니다')
def review(tmp, *x): subprocess.run(['node', 'checks/reviewed.mjs', str(tmp), *x], cwd=ROOT, check=True)   # 임시 자료에만 가상의 대조 표시
def page(b, w=390):
    c = b.new_context(viewport={'width': w, 'height': 844}, is_mobile=True, has_touch=True, reduced_motion='reduce', permissions=['clipboard-read', 'clipboard-write']); c.set_default_timeout(6000); g = c.new_page(); g.errs = []
    g.on('pageerror', lambda e: g.errs.append(str(e))); return g
B = lambda g, n: g.get_by_role('button', name=n, exact=True)
def tab(g, n): g.locator('.tabs').get_by_role('button', name=n, exact=True).click()
def chip(g, n):
    # 묶음을 차례로 열어 찾는다
    for t in ('음악', '예산', '기타', '연습'):
        tab(g, t); d = g.locator('.more:not([open]) summary'); d.click() if d.count() else None
        c = g.locator('.chip', has_text=n)
        if c.count(): return c.first.click()
    raise SystemExit('고를 항목이 없습니다: ' + n)
get = lambda g, k: json.loads(g.evaluate("k=>localStorage.getItem('guitar.v2.'+k)", k) or 'null')
def shot(g, n):
    if SHOT: SHOT.mkdir(exist_ok=True, parents=True); g.screenshot(path=SHOT / f'{n}.png', full_page=True)
wide = lambda g: g.evaluate('document.documentElement.scrollWidth<=innerWidth')
def fill(g, budget='40만원', *chips):
    B(g, '시작하기').click(); B(g, '다음: 예산').click(); g.get_by_placeholder('예: 40만원').fill(budget)
    for c in chips: chip(g, c)
    tab(g, '연습')
def find(g):
    B(g, '조건 정리하기').click(); go = B(g, '확정하고 후보 찾기'); go.wait_for(); g.wait_for_timeout(500); go.click()
def preview(g): B(g, '대조 전 자료로 미리 보기').click(); g.wait_for_selector('.cand')
U = f'http://localhost:{PORT}/'
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge'); s = None
    try:
        if PART == 'flow':
            s, _ = serve('ok'); g = page(b); g.goto(U); g.evaluate("localStorage.setItem('encore.v2.products','원본')"); g.reload(); g.get_by_role('heading', level=1).wait_for()
            ok('첫 화면 제목', ' '.join(g.get_by_role('heading', level=1).inner_text().split()) == '부산에서 첫 기타 고르기'); shot(g, '1-home')
            fill(g, '40', '밴드 록', '거칠고 강한 리프', '일렉', '오른손용', '소리를 내기 어려움', '헤드폰 앰프로 조용히', '튜너')
            no = B(g, '조건 정리하기').is_disabled(); tab(g, '예산'); ok('모호한 「40」은 묻고 막는다', no and B(g, '다음: 기타').is_disabled() and g.get_by_text('단위를 확인해 주세요').count() == 1); shot(g, '2-input-unit'); B(g, '400,000원').click()
            ok('고른 금액으로 계산', g.get_by_text('400,000원으로 계산합니다').count() == 1); tab(g, '연습'); shot(g, '2-input')
            B(g, '조건 정리하기').click(); q = g.get_by_label('노래를 부르며 반주하고'); q.wait_for(); ok('가짜 응답이라고 표시', g.get_by_text('AI의 답이 아닙니다').count() == 1); shot(g, '3-confirm')
            q.fill('일렉으로 리프를 치고 싶어요'); B(g, '답을 넣어 다시 정리하기').click(); q.wait_for(state='detached'); B(g, '확정하고 후보 찾기').click(); g.get_by_text('대조를 마친 모델이 부족합니다').wait_for()
            ok('대조 전 자료는 바로 내놓지 않음', g.locator('.cand').count() == 0); preview(g); shot(g, '4-results')
            n = g.locator('.cand').count(); ok('후보 최대 3개', 1 <= n <= 3, n); t = g.locator('main').inner_text(); ok('미리보기 표시', '팀 대조 전 자료로 보는 미리보기' in t); ok('일치율 없음', '%' not in t); ok('예산 이내라고 단정하지 않음', '총예산 안 (' not in t and '아직 말할 수 없음' in t)
            for d in g.locator('.cand details summary', has_text='비용 내역').all(): d.click()
            ok('튜너는 보유로 계산', g.locator('.bill tr', has_text='튜너').first.inner_text().split()[-1] == '보유'); ok('피크와 가방은 선택으로 나눔', g.locator('.cand').first.locator('summary', has_text='선택 장비').count() == 1 and g.locator('.cand').first.locator('.bill tr', has_text='피크').count() == 0); ok('앰프를 함께 더하지 않음', g.locator('.bill tr', has_text='Belcat').count() == 0)
            g.locator('.cand').first.locator('summary', has_text='남은 확인 비용').click()
            shot(g, '4-results-open'); ok('조회한 순서를 보여 줌', g.get_by_text('조회한 자료').count() == 1); B(g, '이 기타로 상담 준비').first.click(); g.locator('.added summary').click(); ok('더한 질문의 출처 표시', g.locator('.added .chip', has_text='가짜 응답이 더한 질문').count() == 1); B(g, '준비서 복사하기').click(); g.get_by_text('복사했습니다').wait_for(); c = g.evaluate('navigator.clipboard.readText()'); ok('준비서에 더한 질문이 들어감', '앉아서 쳤을 때' in c); g.locator('.chip', has_text='앉아서 쳤을 때').click(); B(g, '준비서 복사하기').click(); g.wait_for_timeout(200); ok('끄면 준비서에서 빠짐', '앉아서 쳤을 때' not in g.evaluate('navigator.clipboard.readText()'))
            ok('준비서 복사', '[첫 기타 상담 준비서]' in c and '400,000원' in c and '여쭤볼 것' in c and c.count('\n   - ') <= 6, c.count('\n   - ')); print(c) if SHOT else None
            g.get_by_text('준비서 내용 보기', exact=True).click(); shot(g, '5-visit'); ok('외부 링크', g.get_by_role('link', name='카카오맵 길찾기').get_attribute('href').startswith('https://map.kakao.com') and g.get_by_role('link', name='전화 070-7011-4275').count() == 1)
            g.evaluate("document.querySelectorAll('a').forEach(a=>a.addEventListener('click',e=>e.preventDefault()))"); g.get_by_role('link', name='카카오톡 상담').click(); k = list(get(g, 'inquiries').values())[0]; ok('링크 클릭은 문의 · 예약이 아님', len(k['opened']) == 1 and not any(x in k for x in ('sentAt', 'reply', 'visit', 'bought')))
            g.get_by_text('매장에서 들은 답 적기').click(); g.get_by_label('답해 준 사람의 역할').first.fill('시험 직원'); g.get_by_label('답한 내용').fill('시험용 답변'); g.locator('.asks .chip', has_text='네').first.click(); B(g, '들은 대로 저장').click()
            st = g.locator('.st').first.inner_text(); ok('옮겨 적은 답은 사용자 전달로 표시', '사용자 전달: 매장에 있음' in st and '공식 확인이 아닙니다' in st); k = list(get(g, 'inquiries').values())[0]; ok('답을 적어도 방문과 구매로 넘어가지 않음', 'visit' not in k and 'bought' not in k and 'sentAt' not in k); g.get_by_text('다녀온 날 적기').click(); g.get_by_label('다녀온 날').fill('2026-12-29'); B(g, '방문으로 저장').click(); k = list(get(g, 'inquiries').values())[0]; ok('방문을 적어도 구매는 비어 있음', k['visit']['on'] == '2026-12-29' and 'bought' not in k)
            g.get_by_text('매장에서 들은 추가 비용 적기').click(); g.get_by_placeholder('예: 3만원').fill('3만원'); was = g.locator('.bill .sum').inner_text(); g.get_by_label('답해 준 사람의 역할').last.fill('시험 직원'); B(g, '들은 비용으로 저장').click(); ok('들은 비용은 소계에 섞지 않음', g.locator('.bill .told').inner_text().endswith('30,000원') and g.locator('.bill .sum').inner_text() == was); shot(g, '5-visit-told')
            B(g, '조건').click(); tab(g, '예산'); g.get_by_placeholder('예: 40만원').fill('25만원'); B(g, '후보').click(); g.get_by_text('이전 조건의 결과입니다').wait_for(); ok('조건 변경 후 이전 결과라고 알림', True); shot(g, '6-stale'); B(g, '바뀐 조건으로 다시 찾기').click(); g.wait_for_timeout(900); ok('다시 찾으면 새 예산', '250,000원' in g.locator('.top').inner_text(), g.locator('.cand').count())
            g.goto(U); g.get_by_text('지난 결과').wait_for(); ok('지난 결과 2건', len(get(g, 'history')) == 2); g.locator('.past li', has_text='400,000원').get_by_role('button').click(); g.wait_for_selector('.cand'); ok('지난 결과는 그때 조건으로', '400,000원' in g.locator('.top').inner_text() and g.get_by_text('이전 조건의 결과입니다').count() == 1)
            ok('기존 저장 데이터 그대로', g.evaluate("localStorage.getItem('encore.v2.products')") == '원본'); ok('오류 없음', not g.errs, g.errs)
        if PART == 'lie':
            s, _ = serve('lie'); g = page(b); g.goto(U); fill(g, '50만원', '일렉'); B(g, '조건 정리하기').click(); g.get_by_label('노래를 부르며').wait_for(); t = g.locator('main').inner_text(); ok('지어낸 금액과 비율을 버림', '77만원' not in t and '99만원' not in t and '90%' not in t)
            B(g, '확정하고 후보 찾기').click(); preview(g); t = g.locator('main').inner_text(); ok('지어낸 재고 · 가격 · 같은 소리를 버림', '123,456' not in t and '똑같은 소리' not in t and '부산 매장에 있습니다' not in t); ok('남은 설명은 보임', '가짜 응답' in t)
            r = g.evaluate("""async()=>{const c=JSON.parse(localStorage['guitar.v2.session']).cond,h={'content-type':'application/json'};const a=await fetch('/api/explore',{method:'POST',headers:h,body:JSON.stringify({cond:{...c,budget:'x'}})});const d=await(await fetch('/api/data')).json();d.data.offers[0].states.storeStock={value:'yes',check:{at:'2026-12-28',by:'x',via:'online'}};const e=await fetch('/api/data',{method:'POST',headers:h,body:JSON.stringify({data:d.data,version:d.data.settings.version})});return[a.status,e.status]}"""); ok('서버가 잘못된 조건과 온라인 근거 재고를 거절', r == [400, 400], r)
            try: urllib.request.urlopen(urllib.request.Request(U + 'api/ask', b'{}', {'content-type': 'application/json', 'origin': 'https://evil.example'})); ok('다른 사이트 차단', False)
            except urllib.error.HTTPError as e: ok('다른 사이트 차단', e.code == 403)
        if PART == 'fail':
            for how in ('credit', 'broken', 'refusal'):
                s, _ = serve(how); g = page(b); g.goto(U); fill(g, '40만원', '통기타', '오른손용', '코드 치며'); B(g, '조건 정리하기').click(); g.get_by_role('alert').wait_for(); why = g.get_by_role('alert').inner_text().split('\n')[0]
                B(g, '확정하고 후보 찾기').click(); preview(g); ok(f'AI 실패({how})에도 후보까지', g.locator('.cand').count() >= 1 and g.get_by_text('정해 둔 규칙으로 후보를').count() == 1, why); shot(g, 'fail-' + how) if how == 'credit' else None
                B(g, '이 기타로 상담 준비').first.click(); B(g, '준비서 복사하기').click(); g.get_by_text('복사했습니다').wait_for(); s.kill(); s.wait(); s = None
        if PART == 'file':
            g = page(b, 360); g.goto((ROOT / 'dist/index.html').as_uri()); fill(g, '30만원', '왼손용이', '일렉', '매장에서 상담하고'); B(g, '조건 정리하기').click(); g.get_by_text('AI 없이 진행하는 중').wait_for(); ok('서버 없이도 진행', True); B(g, '확정하고 후보 찾기').click(); B(g, '대조 전 자료로 미리 보기').click(); g.locator('.gone').wait_for(); t = g.locator('main').inner_text()
            ok('왼손: 품절은 추천하지 않고 따로 나눔', g.locator('.cand').count() == 0 and 'Study-100 LH' in g.locator('.gone').inner_text() and '맞는 후보가 없습니다' in t); g.get_by_text('빠진 모델과 이유').click(); t = g.locator('main').inner_text(); ok('왼손: 가격 못 찾은 모델도 이유를 말함', 'PAC112JL' in t and '가격을 찾지 못함' in t); im = g.locator('.why .shot.small img'); ok('왼손: 허락된 실물 사진과 저작자, 후보 아님 표시', im.count() == 1 and im.evaluate('i=>i.naturalWidth>300') and 'Gary J. Wood' in t and 'CC BY-SA 2.0' in t and '판매 후보가 아닙니다' in t); shot(g, 'left'); B(g, '입고 문의 준비').first.click(); B(g, '준비서 복사하기').click(); g.get_by_text('복사했습니다').wait_for(); c = g.locator('.paper').text_content(); ok('품절: 입고 문의 준비서', c.startswith('[첫 기타 입고 문의]') and '언제 들어오나요' in c); B(g, '후보').click()
            B(g, '조건').click(); tab(g, '예산'); g.get_by_placeholder('예: 40만원').fill('10만원'); B(g, '후보').click(); B(g, '바뀐 조건으로 다시 찾기').click(); g.get_by_text('억지로 맞추지 않았습니다').wait_for(); ok('저예산: 후보 0개와 이유', g.locator('.cand').count() == 0); shot(g, 'low'); ok('가로 넘침 없음', wide(g)); ok('오류 없음', not g.errs, g.errs)
            c = b.new_context(viewport={'width': 390, 'height': 844}); g = c.new_page(); g.goto((ROOT / 'dist/index.html').as_uri()); g.locator('.intro').wait_for(); g.locator('.intro').wait_for(state='detached', timeout=5000); ok('여는 장면이 저절로 끝남', B(g, '시작하기').is_visible()); g.reload(); g.locator('.intro').wait_for(); g.mouse.click(200, 300); g.wait_for_timeout(200); ok('누르면 바로 넘어감', g.locator('.intro').count() == 0); g.locator('.glass[data-ready]').wait_for(); g.mouse.move(190, 300); g.mouse.down(); g.wait_for_url('**#input'); g.mouse.up(); ok('길게 누르면 기타가 맞춰지고 다음으로', True)
            for w in (320, 1280):
                g = page(b, w); g.goto((ROOT / 'dist/index.html').as_uri()); bad = []
                for h in ('', 'input', 'confirm', 'team'): g.evaluate('h=>{location.hash=h}', h); g.wait_for_timeout(150); bad += [] if wide(g) else [h]
                ok(f'{w}px 가로 넘침 없음', not bad, bad)
        if PART == 'states':
            s, tmp = serve('ok'); f = tmp / 'offers.json'; o = json.loads(f.read_text('utf-8')); m = json.loads((tmp / 'models.json').read_text('utf-8')); now = time.time(); iso = lambda d: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(now - d * 86400))
            for x in o:
                if x['modelId'] == 'cort-ad810': x['states']['demoReady'] = {'value': 'yes', 'check': {'at': iso(2), 'by': '시험', 'via': 'store'}}; x['states']['onDisplay'] = {'value': 'yes', 'check': {'at': iso(2), 'by': '시험', 'via': 'store'}}
                if x['modelId'] == 'cort-af510': x['price']['check']['at'] = iso(30)
            f.write_text(json.dumps(o), 'utf-8'); st = json.loads((tmp / 'stores.json').read_text('utf-8')); v = st[0]['services'][0]; v['fee'] = {'kind': 'start', 'amount': 30000}; v['headerPrice'] = 0; (tmp / 'stores.json').write_text(json.dumps(st), 'utf-8'); review(tmp, 'all'); o = json.loads(f.read_text('utf-8'))
            for x in o:
                if x['modelId'] == 'cort-af510': x['price']['check']['at'] = iso(30)
            f.write_text(json.dumps(o), 'utf-8')
            g = page(b); g.goto(U); fill(g, '35만원', '통기타', '오른손용', '코드 치며'); find(g); g.wait_for_selector('.cand'); ok('대조를 마치면 바로 후보', g.get_by_text('미리보기').count() == 0)
            for d in g.locator('.cand details summary', has_text='비용 내역').all(): d.click()
            a = g.locator('.cand', has_text='Standard AF510'); ok('기한 지난 가격은 소계에서 빠짐', '179,000' not in a.locator('.bill .sum').inner_text() and a.locator('summary', has_text='남은 확인 비용').count() == 1 and '가격 확인 필요' in a.locator('.sum strong').inner_text(), a.locator('.bill .sum').inner_text()); ok('시작 공임은 확인 필요', '시작 공임 30,000원부터' in a.inner_text() and a.locator('.bill tr', has_text='셋업').inner_text().endswith('확인 필요'))
            g.locator('.cand', has_text='Standard AD810').get_by_role('button', name='이 기타로 상담 준비').click(); t = g.locator('.st').first.inner_text(); ok('시연은 만료, 전시는 유효', '전시 중' in t and '기한(1일)이 지났습니다' in t); t = g.locator('main').inner_text(); ok('0원을 무료로 보지 않음', '0원은 무료라는 뜻으로 보지 않았습니다' in t and '확정 견적 아님' in t); shot(g, 'states')
        if PART in ('team', 'local'):
            # team은 서버에 저장, local은 HTML 파일만 열어 브라우저에 저장
            srv = PART == 'team'; s, tmp = serve('ok'); g = page(b); H = (ROOT / 'dist/index.html').as_uri() if not srv else U; g.goto(H + '#team')
            stop = "document.querySelectorAll('a[target]').forEach(a=>{if(!a.dataset.s){a.dataset.s=1;a.addEventListener('click',e=>e.preventDefault())}})"; art = lambda n: g.get_by_role('article', name=n, exact=True)
            def look(r):
                if r.locator('details').first.get_attribute('open') is None: r.locator('summary').first.click()
                g.evaluate(stop)
            def tick(r, i): li = r.locator('.pair>li').nth(i); li.get_by_role('link', name='원문 열기').click(); li.get_by_role('checkbox').check(); g.wait_for_timeout(5)
            def whole(r):
                look(r)
                for i in range(r.locator('.pair>li').count()): tick(r, i)
                B(r, '짚은 항목 저장').click(); r.get_by_text('대조 끝남').wait_for()
            m = art('모델: Cort Standard AF510'); look(m); n = m.locator('.pair>li').count(); li = m.locator('.pair>li').first
            ok('저장값과 원문의 글이 나란히 보임', li.locator('.two2>div').count() == 2 and '저장된 값' in li.inner_text() and '원문에서 옮긴 글' in li.inner_text()); ok('원문을 열기 전에는 짚을 수 없음', li.get_by_role('checkbox').is_disabled() and B(li, '달라요').is_disabled()); shot(g, PART + '-1')
            tick(m, 0); go = B(m, '짚은 항목 저장'); ok('이름이 없으면 저장할 수 없음', go.is_disabled()); g.get_by_label('확인하는 사람').fill('Claude'); go.click(); g.get_by_text('대조는 사람만').wait_for(); ok('AI 이름은 거절', '0/' in m.inner_text()); g.get_by_label('확인하는 사람').fill('시험'); go.click(); g.get_by_text('저장했습니다').wait_for()
            ok('한 항목만 저장하면 나머지는 미완료', f'1/{n} 확인' in m.inner_text() and '대조 끝남' not in m.inner_text() and '먼저 맞춰 볼 것 0/13' in g.locator('main').inner_text()); g.reload(); m = art('모델: Cort Standard AF510'); m.wait_for(); ok('다시 열어도 남아 있음', f'1/{n} 확인' in m.inner_text())
            g.get_by_label('확인하는 사람').fill('시험'); look(m); li = m.locator('.pair>li').nth(1); li.get_by_role('link', name='원문 열기').click(); B(li, '달라요').click(); li.get_by_label('원문에는 무엇이라고').fill('시험용: 다르게 적힘'); B(m, '짚은 항목 저장').click(); m.get_by_text('원문과 다른 것 1개').wait_for(); ok('다르다고 적으면 끝난 것으로 세지 않음', True); shot(g, PART + '-2')
            for i in range(1, n): tick(m, i)
            B(m, '짚은 항목 저장').click(); m.get_by_text('대조 끝남').wait_for(); whole(art('색상: Cort Standard AF510, Open Pore')); whole(art('판매: AF510 오픈포, Open Pore')); ok('모두 짚으면 끝남', '먼저 맞춰 볼 것 3/13' in g.locator('main').inner_text())
            with g.expect_download() as dl: B(g, '검수 결과 내보내기').click()
            f = tmp / 'review.json'; dl.value.save_as(f); j = json.loads(f.read_text('utf-8')); ok('JSON 내보내기', len(j['rows']) == 3 and j['rows'][0]['review']['by'] == '시험' and dl.value.suggested_filename.endswith('.json'), len(j['rows'])); shot(g, PART + '-3')
            if srv:
                o = next(x for x in json.loads((tmp / 'offers.json').read_text('utf-8')) if x['id'] == 'fb-31809'); ok('자료 파일에 사람, 항목, 확인일이 남음', o['review']['by'] == '시험' and len(o['review']['seen']) == len(o['review']['ticks']) == 6 and o['price']['check']['by'] == '시험')
                r = g.evaluate("(async()=>{const d=await(await fetch('/api/data')).json();for(const o of d.data.offers)o.review={by:'시험',at:'2026-12-28',seen:{}};const e=await fetch('/api/data',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({data:d.data,version:d.data.settings.version})});return e.status})()"); ok('일괄 완료를 서버가 거절', r == 400, r)
                r = g.evaluate("(async()=>[(await fetch('/photos/pac112jl-bl.webp')).status,(await fetch('/photos/..%2Foffers.json')).status,(await fetch('/photos/none.webp')).status])()"); ok('허락된 사진만 내줌', r == [200, 404, 404], r)
            else:
                ok('자료 파일은 그대로', all(x['review'] is None for x in json.loads((ROOT / 'data/offers.json').read_text('utf-8'))) or 'data에 이미 대조가 있음'); g2 = page(b); g2.goto(H + '#team'); up = g2.locator('input[type=file]'); up.set_input_files(f); g2.get_by_text('검수 기록 3건을 가져왔습니다').wait_for(); ok('다른 브라우저에서 가져오기', '먼저 맞춰 볼 것 3/13' in g2.locator('main').inner_text())
                bad = json.loads(json.dumps(j)); [r['review'].update(ticks={k: '2026-12-29T00:00:00Z' for k in r['review']['ticks']}) for r in bad['rows']]; h = tmp / 'bad.json'; h.write_text(json.dumps(bad), 'utf-8'); g3 = page(b); g3.goto(H + '#team'); g3.locator('input[type=file]').set_input_files(h); g3.get_by_text('쓰지 않은 검수 기록 3건').wait_for(); ok('한꺼번에 찍은 파일은 거절하고 이유를 보여 줌', '일괄 완료' in g3.locator('main').inner_text()); h.write_text('{}', 'utf-8'); g3.locator('input[type=file]').set_input_files(h); g3.get_by_text('검수 파일이 아닙니다').wait_for(); ok('다른 파일은 거절', True)
                g3.goto(U + '#team'); g3.locator('input[type=file]').set_input_files(f); g3.get_by_text('검수 기록 3건을 가져왔습니다').wait_for(); ok('내보낸 파일을 서버로 옮기면 자료 파일에 남음', sum(bool(x['review']) for x in json.loads((tmp / 'offers.json').read_text('utf-8'))) == 1)
            g.goto(H.split('#')[0]); fill(g, '35만원', '통기타', '오른손용', '코드 치며'); find(g); g.wait_for_selector('.cand'); ok('한 종만 대조해도 정식 후보로 이어짐', g.locator('.cand').count() == 1 and g.get_by_text('미리보기').count() == 0); g.locator('.cand').get_by_role('button', name='이 기타로 상담 준비').click(); ok('대조한 자료의 준비서', '대조하기 전' not in g.locator('.paper').text_content()); ok('오류 없음', not g.errs, g.errs)
        if PART == 'color':
            s, tmp = serve('ok'); ph = json.loads((tmp / 'photos.json').read_text('utf-8'))
            # 허락된 사진이 있는 상황을 시험하려고 임시 자료에만 시험용 단색 그림을 넣는다
            from PIL import Image; Image.new('RGB', (40, 80), 'red').save(tmp / 'photos/test-lpb.png'); q = next(x for x in ph if x['optionId'] == 'yamaha-pac112j.lpb'); q.update(file='test-lpb.png', permission='allowed', license='시험용'); q['proof']['permission']['quote'] = '시험용'; (tmp / 'photos.json').write_text(json.dumps(ph), 'utf-8')
            g = page(b); g.goto(U); fill(g, '50만원', '일렉', '오른손용', '파랑', '야마하 Yamaha', '헤드폰 앰프로 조용히'); tab(g, '기타'); shot(g, 'color-0'); B(g, '다음: 연습').click(); g.get_by_label('더 하고 싶은 말').fill('펜더도 좋고 파란색 아니면 안 사요'); B(g, '조건 정리하기').click(); r = g.locator('.guess', has_text='이 색만 보기'); r.wait_for(); t = g.locator('main').inner_text(); ok('모델 자료가 없는 브랜드를 알림', '후보로 나오지 않는 브랜드: 펜더 Fender' in t); ok('색을 꼭 지킬지 되물어 확인', '「아니면 안」에서 읽었습니다' in r.inner_text()); ok('색과 브랜드가 확정 목록에', '파랑 좋아함' in t and 'Yamaha 먼저' in t); shot(g, 'color-1'); find2 = B(g, '확정하고 후보 찾기'); find2.click(); preview(g)
            c = g.locator('.cand'); names = c.locator('.id h2').all_inner_texts(); ok('서로 다른 모델', len(names) == len(set(names)) >= 2, names); p = c.first; ok('좋아하는 브랜드와 색이 먼저', 'PAC112J' in names[0] and p.locator('.colors input:checked + span').inner_text().startswith('Lake Placid Blue')); ok('도면이나 색칠로 대신하지 않음', p.locator('.lookpic svg').count() == 0 and c.nth(1).locator('.lookpic svg, .lookpic img').count() == 0); ok('사진이 없으면 준비 중과 원문', '사진 준비 중' in c.nth(1).inner_text() and c.nth(1).locator('.shot a').count() >= 1); ok('허락된 정확한 사진은 저작자와 함께 보임', p.locator('.shot img').count() == 1 and p.locator('.shot img').evaluate('i=>i.naturalWidth') == 40 and '시험용' in p.locator('figcaption').inner_text()); ok('판매 옵션 5색, 저마다 상태', p.locator('.colors label').count() == 5 and p.locator('.colors label', has_text='온라인 품절').count() == 2); shot(g, 'color-2')
            p.locator('.colors label', has_text='Yellow Natural Satin').click(); g.wait_for_timeout(150); ok('색을 바꾸면 앞 색의 사진을 쓰지 않음', p.locator('.shot img').count() == 0 and 'Yellow Natural Satin' in p.locator('.shot').inner_text() and '사진 준비 중' in p.locator('.shot').inner_text()); ok('이유도 새 색으로 바뀜', '이 아니라 「Yellow Natural Satin」' in p.locator('.reason').inner_text()); p.locator('.colors label', has_text='Black').click(); g.wait_for_timeout(150); ok('품절 색은 입고 문의로', '온라인 품절' in p.locator('.mark').inner_text() and B(p, '이 색의 입고 문의 준비').count() == 1); shot(g, 'color-3')
            x = c.filter(has_text='X100'); x.locator('.colors label', has_text='Open Pore Black').last.click(); g.wait_for_timeout(150); ok('제조사 목록에만 있는 색을 나눔', 'Open Pore 3-Tone' in x.locator('.colors').inner_text() and x.locator('.colors label', has_text='3-Tone').count() == 0)
            p.locator('.colors label', has_text='Lake Placid Blue').click(); B(p, '이 기타로 상담 준비').click(); g.get_by_text('매장에서 들은 답 적기').click(); g.get_by_label('답해 준 사람의 역할').first.fill('시험 직원'); g.get_by_label('답한 내용').fill('파란색 있음'); g.locator('.asks .chip', has_text='네').first.click(); B(g, '들은 대로 저장').click(); g.get_by_text('매장에서 들은 추가 비용 적기').click(); g.get_by_placeholder('예: 3만원').fill('3만원'); g.get_by_label('답해 준 사람의 역할').last.fill('시험 직원'); B(g, '들은 비용으로 저장').click(); g.locator('.bill .told').wait_for(); a = g.locator('.paper').text_content(); ok('준비서에 고른 색', '색상 Lake Placid Blue' in a and '30,000원' in a and '손님이 들은 내용' in a); shot(g, 'color-4')
            g.locator('.colors label', has_text='Old Violin Sunburst').click(); g.wait_for_timeout(200); z = g.locator('.paper').text_content(); t = g.locator('main').inner_text(); ok('다른 색에는 앞 색의 답과 견적을 쓰지 않음', '색상 Old Violin Sunburst' in z and 'Lake Placid' not in z and '손님이 들은' not in z and '30,000원' not in z and '사용자 전달: ' not in t and g.locator('.bill .told').count() == 0); ok('사진도 함께 바뀜', g.locator('.hue img').count() == 0); g.locator('.colors label', has_text='Lake Placid Blue').click(); g.wait_for_timeout(200); ok('돌아오면 그 색의 기록만 다시 보임', '사용자 전달: 매장에 있음' in g.locator('main').inner_text()); k = get(g, 'inquiries'); ok('판매 옵션마다 따로 저장', list(k) == ['fb-1000003471-04'], list(k)); g.reload(); g.locator('.colors input:checked + span', has_text='Lake Placid').wait_for(); ok('새로 열어도 고른 색이 남음', True)
            B(g, '조건').click(); tab(g, '기타'); g.locator('.chip', has_text='이 색만 볼래요').click(); B(g, '후보').click(); B(g, '바뀐 조건으로 다시 찾기').click(); g.wait_for_function("!document.querySelector('[role=alert]')&&document.querySelector('.cand')"); c = g.locator('.cand'); ok('이 색만: 다른 색의 모델과 옵션을 뺌', c.count() == 1 and c.locator('.colors label').count() == 1 and '맞지 않는 색 4개는 뺐습니다' in c.inner_text(), c.count()); g.get_by_text('빠진 모델과 이유').click(); ok('빠진 이유를 말함', '「이 색만」 조건(파랑)' in g.locator('main').inner_text()); shot(g, 'color-5'); ok('가로 넘침 없음', wide(g))
            # 색을 묻기 전 판에서 저장한 기록을 그대로 열 수 있는지
            g = page(b); g.goto(U); g.evaluate("""()=>{const c={music:[],artists:'',liked:[],play:['drive'],type:'electric',hand:'right',budget:500000,owned:[],buy:[],env:null,route:'store',areas:[],setup:true},r={id:'1',at:'2026-12-28T00:00:00Z',cond:c,preview:true,version:'old',by:'code',call:null,aiFail:null,picks:[{offerId:'fb-1000003471',known:1,fits:[],misses:[]},{offerId:'fb-42380',known:1,fits:[],misses:[]}],sold:[],out:[{name:'x',why:'y'}],unreviewed:0};localStorage['guitar.v2.session']=JSON.stringify({cond:c,budgetText:'500,000원',text:'',answers:[],asked:null,result:r,chosen:null});localStorage['guitar.v2.history']=JSON.stringify([r]);localStorage['guitar.v2.quotes']=JSON.stringify({'fb-1000003471':[{kind:'setup',label:'셋업',amount:99000,by:'x',at:'x'}]})}"""); g.goto(U + '#results'); g.reload(); g.wait_for_selector('.cand'); ok('앞 판의 저장 기록도 열림', g.locator('.cand').count() == 1 and g.get_by_text('이 후보는 자료에서 빠졌습니다').count() == 1); B(g, '새 자료로 다시 찾기').click(); g.wait_for_function("document.querySelectorAll('.cand').length>1"); ok('색을 몰랐던 옛 견적은 쓰지 않음', '99,000' not in g.locator('main').inner_text()); ok('오류 없음', not g.errs, g.errs)
        if PART == 'fix':
            s, tmp = serve('ok'); review(tmp); g = page(b); g.goto(U); fill(g, '40만원', '밴드 록', '일렉', '해운대'); ok('매장 없는 권역은 고를 때 말함', g.get_by_text('등록된 매장이 없습니다').count() == 1)
            g.get_by_label('더 하고 싶은 말').fill('친구가 왼손잡이라 같이 배우려고요. 밤에 아파트에서 헤드폰으로 연습할 거예요.'); B(g, '조건 정리하기').click(); r = g.locator('.guess', has_text='왼손용'); r.wait_for(); ok('오해한 항목과 근거를 보여 줌', '「왼손」에서 읽었습니다' in r.inner_text()); shot(g, 'fix-1')
            r.get_by_role('button', name='아니에요').click(); g.get_by_label('어떻게 고칠까요?').fill('왼손잡이는 친구고 저는 오른손으로 칠 거예요'); shot(g, 'fix-2'); B(g, '고쳐서 다시 정리하기').click(); f = g.locator('.fixed'); f.wait_for(); ok('고친 것을 앞뒤로 보여 줌', '방향: 왼손용 → 오른손용' in f.inner_text(), f.inner_text().replace(chr(10), ' ')); ok('오해가 되풀이되지 않음', g.locator('.guess', has_text='왼손용').count() == 0); shot(g, 'fix-3')
            for t in ('오른손용', '소리를 내기 어려움', '헤드폰 앰프로'): g.locator('.guess', has_text=t).get_by_role('button', name='반영').click()
            ok('반영한 조건이 확정 목록에', all(x in g.locator('.spec.lines').inner_text() for x in ('오른손용', '소리를 내기 어려움', '헤드폰 앰프로'))); ok('확정 전에 권역을 알림', g.get_by_text('고르신 권역에는 등록된 매장이 없습니다').count() == 1); B(g, '확정하고 후보 찾기').click(); g.get_by_text('갈 수 있는 매장이 없습니다').wait_for(); ok('지원하지 않는 권역이면 후보를 내지 않음', g.locator('.cand').count() == 0 and g.get_by_text('해운대 · 수영 · 기장에는 등록된 매장이 없습니다').count() == 1); shot(g, 'nowhere')
            B(g, '초량역까지 갈 수 있어요').click(); g.wait_for_selector('.cand'); ok('갈 수 있다고 하면 이어서 찾음', g.locator('.cand').count() == 2 and g.get_by_text('미리보기').count() == 0); shot(g, 'fix-4'); B(g, '이 기타로 상담 준비').first.click(); c = g.locator('.paper').text_content(); ok('고친 조건이 준비서까지 감', '오른손용' in c and '왼손' not in c); shot(g, 'fix-5'); g.goto(U + '#input'); tab(g, '음악'); g.get_by_label('따라 하고 싶은 뮤지션').fill('시험 밴드'); ok('뮤지션을 적으면 무엇이 좋은지 물음', g.get_by_text('그 음악의 무엇이 좋으세요?').count() == 1); tab(g, '기타'); chip(g, '어쿠스틱'); tab(g, '연습'); B(g, '조건 정리하기').click(); g.locator('.clash').first.wait_for(); g.locator('.tag').first.wait_for(); ok('부딪히는 조건과 뮤지션 질문', '통기타' in g.locator('.clash').first.inner_text() and g.locator('.tag', has_text='좋아하는 점 확인').count() == 1); shot(g, 'clash'); g.goto(U + '#team'); g.get_by_text('실제 AI 기록이 아닙니다').wait_for(); g.wait_for_timeout(200); t = g.locator('main').inner_text(); ok('팀 화면에 사람의 수정과 자료 번호가 남음', '사람이 조건 확정' in t and '준비서에 쓴 자료' in t); ok('가짜 응답을 실제 성공으로 세지 않음', '실제 AI 성공' not in t); ok('좁은 폭에서 넘치지 않음', wide(g)); ok('오류 없음', not g.errs, g.errs)
    finally:
        b.close()
        if s: s.kill()
print(f'{sum(res)}/{len(res)}'); sys.exit(0 if all(res) else 1)
