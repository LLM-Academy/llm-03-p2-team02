"""한 브라우저에서 핵심 흐름을 끝까지 눌러 보는 점검. 가짜 응답 서버만 쓰므로 요금이 들지 않는다.
실제 AI가 작동한다는 증거가 아니다. 준비: pip install playwright (Windows의 Edge를 쓴다), npm run build
실행: python checks/flow.py flow | errors | file"""
import csv, io, json, os, pathlib, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; PART = sys.argv[1]; SHOT = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
PHOTO = ROOT / 'src/photos/P019.webp'; res = []
def ok(n, v, x=''): res.append(bool(v)); print('OK  ' if v else 'FAIL', n, x)
def serve(port, how):
    p = subprocess.Popen(['node', 'server/mock.mjs'], cwd=ROOT, env={**os.environ, 'PORT': str(port), 'MOCK': how}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(50):
        try: urllib.request.urlopen(f'http://localhost:{port}/api/health', timeout=2); return p
        except Exception: time.sleep(.1)
    raise SystemExit('서버가 켜지지 않았습니다')
def page(b, w=1366):
    c = b.new_context(viewport={'width': w, 'height': 900}, reduced_motion='reduce', accept_downloads=True); c.set_default_timeout(6000); g = c.new_page(); g.errs = []
    g.on('pageerror', lambda e: g.errs.append(str(e))); g.route('**/fonts.googleapis.com/**', lambda r: r.abort()); return g
ls = lambda g, k: json.loads(g.evaluate("k=>localStorage.getItem('encore.v2.'+k)", k) or 'null') or []
B = lambda g, n: g.get_by_role('button', name=n, exact=True)
shot = lambda g, n: SHOT and g.screenshot(path=SHOT / f'{n}.png', full_page=n.startswith('full'))
def prepare(g, url):
    g.goto(url); g.get_by_text('점주용 기획전 운영', exact=True).click(); B(g, '기획전 준비').click()
def direct(g):
    """AI가 실패해도 직접 적어 승인할 수 있는지"""
    n = len(ls(g, 'aiLog')); card = g.locator('.drafts > li').first; B(card, '직접 적기').click()
    card.get_by_label('상품명', exact=True).fill('직접 적은 가방'); card.get_by_label('가격(원)').fill('7000'); card.get_by_label('종류', exact=True).select_option('tote'); card.get_by_label('색', exact=True).select_option('검정')
    card.get_by_label('소재', exact=True).fill('면'); card.get_by_label('크기').fill('가로 30cm'); card.get_by_label('용도', exact=True).fill('짐 넣기')
    card.get_by_label('90년대 록 공연 가는 날').check(); card.get_by_label('캐주얼').check(); card.get_by_role('button', name='승인하고 공개').click(); g.wait_for_timeout(400)
    l = ls(g, 'aiLog'); return len(l) == n + 1 and l[-1]['by'] is None and any(p['name'] == '직접 적은 가방' for p in ls(g, 'products'))
def looks(g):
    B(g, '고객 화면 보기').click(); B(g, '조합 보기').click(); g.wait_for_selector('.look'); return g.locator('.look')

with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    if PART == 'flow':
        s = serve(8801, 'ok')
        try:
            g = page(b); prepare(g, 'http://localhost:8801/')
            ok('1 가짜 응답 서버라고 화면에 표시', g.get_by_text('나오는 제안은 AI의 답이 아닙니다').wait_for() is None)
            g.set_input_files('#m-photo', str(PHOTO)); card = g.locator('.drafts > li').first; card.get_by_label('가격(원)').fill('5000'); shot(g, 'full-new')
            ok('2 사진 입력, 점주 정보 칸', card.get_by_label('상품명', exact=True).count() == 1 and card.get_by_label('소재', exact=True).count() == 1)
            g.get_by_role('button', name='가짜 응답 받기').click(); card.get_by_text('AI의 답 아님').wait_for()
            ok('3 제안 표시, 소재는 비우고 확인 필요', card.get_by_label('소재', exact=True).input_value() == '' and B(card, '소재 확인함').count() == 1); shot(g, 'full-ready')
            ok('4 승인 전에는 상품에 없음', not any(x['name'] == '검정 배지' for x in ls(g, 'products')))
            go = card.get_by_role('button', name='승인하고 공개'); go.click(); ok('5 빈칸이면 승인 막힘', card.locator('.alert').count() == 1 and not ls(g, 'aiLog'))
            card.get_by_label('소재', exact=True).fill('철'); card.get_by_label('크기').fill('지름 3cm'); go.click(); ok('5 확인 필요가 남으면 승인 막힘', '기획전' in card.locator('.alert').inner_text())
            B(card, '기획전 확인함').click(); card.get_by_label('고객이 읽을 소개글').fill('정품 배지입니다'); go.click(); ok('5 「정품」이 있으면 승인 막힘', '정품' in card.locator('.alert').inner_text())
            card.get_by_label('고객이 읽을 소개글').fill('검정 겉옷에 달기 좋은 작은 배지입니다.'); go.click(); g.wait_for_timeout(400)
            n = next(x for x in ls(g, 'products') if x['name'] == '검정 배지'); l = ls(g, 'aiLog')[-1]
            ok('6 승인한 내용이 상품에 저장', n['material'] == '철' and n['price'] == 5000 and n['story'].startswith('검정 겉옷'))
            ok('6 제안과 고친 내용 기록', l['by'] == 'mock' and l['call']['mock'] and l['proposed']['story'] != l['final']['story'] and 'story' in l['changed'], l['changed'])
            g.get_by_text('제안과 승인 내용 비교').click(); t = g.locator('.make .log').inner_text(); ok('6 화면에서 비교', '점검용 가짜 응답' in t and '사람이 고친 것' in t and '「철」' in t and '종류: 배지' in t); shot(g, 'full-record')
            with g.expect_download() as d: g.get_by_role('button', name='제안기록 CSV 내려받기').click()
            r = list(csv.reader(io.StringIO(pathlib.Path(d.value.path()).read_text('utf-8-sig')))); ok('6 제안기록 CSV', dict(zip(*r))['제안'] == '점검용 가짜 응답' and '검정 겉옷' in dict(zip(*r))['승인내용'])
            g.get_by_role('button', name='검정 배지 고객 화면 보기').first.click(); ok('7 고객 상세에 승인한 소개글', '검정 겉옷에 달기 좋은' in g.locator('dialog').inner_text()); B(g, '닫기').click()
            L = looks(g); all_ = [L.nth(i).inner_text() for i in range(L.count())]; at = next((i for i, x in enumerate(all_) if '검정 배지' in x), None)
            ok('7 고객 조합에 새 상품이 나옴', at is not None, [x.split('총액')[1][:12].strip() for x in all_])
            a = L.nth(at); a.scroll_into_view_if_needed(); shot(g, 'looks'); B(a, '검정 배지 바꾸기').click(); o = g.locator('.opts button').first; to = o.locator('b').inner_text(); o.click()
            ok('8 교체', to in a.inner_text() and '검정 배지' not in a.locator('ul').first.inner_text(), to); a.get_by_role('button', name='가격이 부담돼요').click(); g.wait_for_timeout(300); ok('9 교체 이유 저장', len(ls(g, 'reasons')) == 1)
            g.get_by_role('link', name='점주용 운영').click(); B(g, '반응 확인').click(); row = g.locator('.swaps > details', has_text='검정 배지').first; row.locator('summary').click(); ok('10 점주가 이유 확인', '가격이 부담돼요' in row.inner_text() and '교체 1번' in row.inner_text())
            row.locator('textarea').fill('록에서 빼 보기'); B(row, '검정 배지 메모 저장').click(); B(row, '검정 배지 다음 구성 수정하기').click(); dlg = g.locator('dialog'); ok('11 메모가 보이는 수정 창', '록에서 빼 보기' in dlg.inner_text())
            dlg.get_by_label('90년대 록 공연 가는 날').uncheck(); B(dlg, '저장').click(); g.wait_for_timeout(300); L = looks(g); ok('12 새 조합에서 빠짐', all('검정 배지' not in L.nth(i).inner_text() for i in range(L.count())))
            log = next(x for x in [json.loads(x) for x in (ROOT / 'logs/ai-calls-mock.jsonl').read_text('utf-8').splitlines()] if x['id'] == l['call']['id'])
            ok('서버 기록은 가짜로 구분, 사진과 키 없음', log['kind'] == 'mock' and log['ok'] and 'base64' not in json.dumps(log) and 'api_key' not in json.dumps(log).lower()); ok('페이지 오류 없음', not g.errs, g.errs)
        finally: s.kill()
    if PART == 'errors':
        for i, (how, say) in enumerate([('refusal', '답하지 않았습니다'), ('busy', '지금 바쁩니다'), ('credit', '잔액이 부족'), ('broken', '읽을 수 없었습니다'), ('blurry', '흐리거나')]):
            s = serve(8811 + i * 2, how)
            try:
                g = page(b); prepare(g, f'http://localhost:{8811 + i * 2}/'); g.set_input_files('#m-photo', str(PHOTO)); g.get_by_role('button', name='가짜 응답 받기').click(); e = g.locator('.drafts .alert'); e.wait_for(timeout=15000); t = e.inner_text()
                ok(f'가정한 오류 {how}: 안내 뒤 직접 입력으로 승인', say in t and direct(g) and not g.errs, t)
            finally: s.kill()
    if PART == 'file':
        F = (ROOT / 'dist/index.html').as_uri(); g = page(b); prepare(g, F); ok('파일로 열면 AI 연결 안 됨 안내', g.get_by_text('파일을 바로 열면 AI를 쓸 수 없습니다').count() == 1 and g.get_by_role('button', name='AI 제안 받기').count() == 0)
        g.set_input_files('#m-photo', str(PHOTO)); g.locator('.drafts > li').wait_for(); ok('파일에서 직접 입력으로 승인', direct(g))
        g = page(b); g.goto(F); B(g, '고객용 기획전 미리보기').click(); B(g, '조합 보기').click(); a = g.locator('.look').first; ok('90초: 첫 조합 26,000원', '26,000원' in a.inner_text() and g.locator('.look').count() == 3)
        B(a, '빨간 반다나 바꾸기').click(); g.locator('.opts button', has_text='체인 목걸이').click(); ok('90초: 교체 30,000원', '30,000원' in a.locator('.sum').inner_text()); a.get_by_role('button', name='디자인이 취향과 달라요').click(); g.wait_for_timeout(300)
        g.get_by_role('link', name='점주용 운영').click(); B(g, '반응 확인').click(); r = g.locator('.swaps > details', has_text='빨간 반다나').first; r.locator('summary').click(); r.locator('textarea').fill('록에서 빼 보기'); B(r, '빨간 반다나 메모 저장').click(); B(r, '빨간 반다나 다음 구성 수정하기').click()
        g.locator('dialog').get_by_label('90년대 록 공연 가는 날').uncheck(); B(g.locator('dialog'), '저장').click(); g.wait_for_timeout(300); L = looks(g); ok('90초: 새 조합 2가지, 26,000원과 30,000원', L.count() == 2 and '26,000원' in L.nth(0).inner_text() and '30,000원' in L.nth(1).inner_text())
        for w in (360, 768):
            g = page(b, w); prepare(g, F); g.set_input_files('#m-photo', str(PHOTO)); g.locator('.drafts > li').wait_for(); ok(f'폭 {w}에서 넘치지 않음', g.evaluate('document.documentElement.scrollWidth<=innerWidth')); shot(g, f'full-w{w}')
        ok('페이지 오류 없음', not g.errs)
    b.close()
print(sum(res), '/', len(res)); sys.exit(not all(res))
