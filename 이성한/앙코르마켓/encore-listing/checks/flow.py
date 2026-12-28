"""브라우저에서 핵심 흐름을 직접 눌러 보는 자동 점검. 실제 사용자 검증이 아니다. 가짜 응답을 쓰는 부분은 실제 AI가 작동한다는 증거가 아니다.
준비: pip install playwright (Windows의 Edge를 쓴다), npm install, npm run build
실행: python -X utf8 checks/flow.py accept | ai | direct | fail | photo | looks [사진 폴더]"""
import csv, io, json, os, pathlib, subprocess, sys, time, urllib.error, urllib.request
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; HTML = ROOT.parent / '앙코르마켓_상품등록도우미.html'; PIC = ROOT / 'src/sample.webp'; PART = sys.argv[1]; SHOT = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None; res = []
def ok(n, v, x=''): res.append(bool(v)); print('OK  ' if v else 'FAIL', n, x if not v else '', flush=True)
def serve(port, how='ok', file='server/mock.mjs'):
    env = {k: v for k, v in os.environ.items() if not k.startswith('ANTHROPIC')}
    p = subprocess.Popen(['node', file], cwd=ROOT, env={**env, 'PORT': str(port), 'MOCK': how}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(80):
        try: urllib.request.urlopen(f'http://localhost:{port}/', timeout=2); return p
        except Exception: time.sleep(.1)
    p.kill(); raise SystemExit('서버가 켜지지 않았습니다')
def page(b, w=1280):
    c = b.new_context(viewport={'width': w, 'height': 900}, accept_downloads=True); c.set_default_timeout(6000)
    try: c.grant_permissions(['clipboard-read', 'clipboard-write'])
    except Exception: pass
    g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e))); g.route('**/fonts.g*/**', lambda r: r.abort()); return g
it = lambda g: json.loads(g.evaluate("localStorage.getItem('encore.register.v1.items')"))['items'][-1]
B = lambda g, n: g.get_by_role('button', name=n, exact=True)
box = lambda g, n: g.get_by_role('combobox' if n == '종류' else 'textbox', name=n, exact=True)
step = lambda g, n: g.locator('.steps').get_by_role('button', name=n).click()
h1 = lambda g, t: g.locator('h1').get_by_text(t).wait_for()
def shot(g, n): SHOT and g.screenshot(path=SHOT / f'{n}.png', full_page=True)
def fact(g, n, v=None):
    if v is not None: (box(g, n).select_option if n == '종류' else box(g, n).fill)(v)
    B(g, f'{n} 확인').click()
def start(g, u, pic=True):
    g.goto(u); B(g, '새 상품 준비하기').click(); pic and (g.get_by_label('상품 사진', exact=True).set_input_files(str(PIC)), g.get_by_alt_text('올린 상품 사진').wait_for())
def table(g):
    with g.expect_download() as f: B(g, '이 상품 CSV 받기').click()
    return next(csv.DictReader(io.StringIO(pathlib.Path(f.value.path()).read_bytes().decode('utf-8-sig'), newline='')))
def direct(g, tag):
    """AI 없이 사진부터 결과까지. 새로고침, 승인 해제, 복사와 CSV 일치를 함께 본다"""
    B(g, '직접 확인하러 가기').click(); h1(g, '5가지를 더 확인'); ok(f'{tag}: 필수 정보가 없으면 판매글로 못 감', B(g, '판매글 만들러 가기').is_disabled())
    fact(g, '상품명', '검정 볼캡'); fact(g, '종류', '모자'); fact(g, '판매 가격', '25000'); g.reload(); ok(f'{tag}: 새로고침 뒤 확인한 값과 상태가 남음', [it(g)['f'][k]['ok'] for k in ('name', 'kind', 'price', 'defect')] == [True, True, True, False] and it(g)['photo'])
    B(g, '검정 볼캡 이어서 하기').click(); h1(g, '2가지를 더 확인'); fact(g, '상품 상태', '두 번 입음'); box(g, '알려야 할 하자').fill('안쪽 띠에 작은 얼룩'); B(g, '직접 적은 1개 모두 확인').click(); box(g, '소재').fill('가죽 같음')
    B(g, '판매글 만들러 가기').click(); B(g, '기본 문장으로 직접 쓰기').click(); ok(f'{tag}: 확인 안 한 소재가 글에 안 들어감', '가죽' not in g.locator('pre').inner_text() and '소재: 미확인' in g.locator('pre').inner_text())
    B(g, '검토 중인 자료로 저장하기').click(); ok(f'{tag}: 읽었다고 표시하지 않으면 승인 안 됨', it(g)['done'] is None); g.get_by_label('글을 끝까지 읽었고').check(); B(g, '검토 중인 자료로 저장하기').click(); ok(f'{tag}: 미확인 항목을 받아들이지 않으면 승인 안 됨', it(g)['done'] is None and '소재' in g.get_by_role('alert').inner_text())
    g.get_by_label('아직 모릅니다').check(); box(g, '상품 소개').fill('인기 상품입니다.'); g.get_by_label('글을 끝까지 읽었고').check(); B(g, '검토 중인 자료로 저장하기').click(); ok(f'{tag}: 판매자가 적은 근거 없는 주장도 막음', it(g)['done'] is None and '인기' in g.get_by_role('alert').first.inner_text())
    box(g, '상품 소개').fill('검정 볼캡입니다. 상태를 읽고 결정해 주세요.'); g.get_by_label('글을 끝까지 읽었고').check(); shot(g, f'{tag}-copy'); B(g, '검토 중인 자료로 저장하기').click(); h1(g, '검토 중인 상품등록 준비자료'); shot(g, f'{tag}-done')
    B(g, '판매글 복사하기').click(); g.get_by_text('복사했습니다.').wait_for(); t = g.evaluate('navigator.clipboard.readText()').replace('\r\n', '\n'); r = table(g); i = it(g)
    ok(f'{tag}: 복사한 글, 화면, CSV의 글이 같음', t == g.locator('#final').inner_text() == r['판매글전체'].replace('\r\n', '\n') == i['done']['text'], [t, r['판매글전체']])
    ok(f'{tag}: CSV 값이 확인한 값과 같고 미확인은 빈칸', [r[k] for k in ('상품명', '종류', '판매가격(원)', '상품 상태', '알려야 할 하자', '소재', '진행상태', '글작성방법')] == ['검정 볼캡', '모자', '25000', '두 번 입음', '안쪽 띠에 작은 얼룩', '', '검토 중', '직접 입력'] and '소재' in r['미확인항목'], r)
    step(g, '부족한 정보 확인'); box(g, '판매 가격').fill('27000'); ok(f'{tag}: 승인 뒤 가격을 바꾸면 승인이 풀림', it(g)['done'] is None); step(g, '결과 활용'); ok(f'{tag}: 풀린 뒤에는 복사할 수 없음', B(g, '판매글 복사하기').count() == 0 and table(g)['판매글전체'] == '')
    step(g, '부족한 정보 확인'); B(g, '판매 가격 확인').click(); step(g, '판매글 검토'); ok(f'{tag}: 바뀐 정보로 다시 확인하라고 알림', g.get_by_text('이전 승인은 풀렸습니다').count() == 1); g.get_by_label('글을 끝까지 읽었고').check(); g.get_by_label('아직 모릅니다').check(); B(g, '검토 중인 자료로 저장하기').click(); h1(g, '검토 중인 상품등록 준비자료'); r = table(g); ok(f'{tag}: 다시 승인하면 새 가격으로 나옴', r['판매가격(원)'] == '27000' and '27,000원' in r['판매글전체'])
    step(g, '부족한 정보 확인'); fact(g, '크기·규격', '둘레 58cm'); ok(f'{tag}: 승인 뒤 크기를 바꿔도 승인이 풀림', it(g)['done'] is None); ok(f'{tag}: 기록에 AI가 했다고 적힌 줄이 없음', not any('AI' in l['who'] for l in it(g)['log'])); ok(f'{tag}: 화면 오류 없음', not g.errs, g.errs)
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge'); srv = []
    try:
        if PART == 'ai':
            srv.append(serve(8911)); g = page(b); u = 'http://localhost:8911/'; g.goto(u); g.evaluate("localStorage.setItem('encore.v2.products','[1]')"); ok('처음에는 빈 작업 목록', g.locator('.items li').count() == 0 and g.get_by_text('작성 중인 상품이 없습니다').count() == 1); start(g, u); ok('가짜 응답이라고 표시', '가짜 응답' in g.locator('.ai').inner_text())
            B(g, '가짜 응답으로 정리하고 질문 받기').click(); h1(g, '5가지를 더 확인'); i = it(g); shot(g, 'ai-facts')
            ok('사진만 넣으면 가격, 소재, 크기, 상태, 하자를 채우지 않음', [i['f'][k]['v'] for k in ('price', 'material', 'size', 'condition', 'defect')] == [''] * 5, i['f']); ok('버린 제안 5개를 보여 줌', g.get_by_text('프로그램이 쓰지 않은 제안 5개').count() == 1); ok('빠진 항목마다 질문', g.get_by_text('가짜 응답의 질문입니다').count() == 1 and g.get_by_text('얼마에 판매하나요?').count() == 1); ok('제안은 확인 전 상태', not any(x['ok'] for x in i['f'].values()))
            fact(g, '색·무늬', '검정'); ok('틀린 제안(남색)을 검정으로 고침', it(g)['f']['color'] == {'v': '검정', 'src': 'seller', 'ok': True} and '「남색」을 고침' in it(g)['log'][-1]['what'])
            fact(g, '상품명'); fact(g, '종류'); fact(g, '판매 가격', '25000'); fact(g, '상품 상태', '사용함'); fact(g, '알려야 할 하자', '챙에 긁힌 자국'); B(g, '판매글 만들러 가기').click(); B(g, '가짜 응답으로 초안 쓰기').click(); g.get_by_text('승인하기 전에 고쳐 주세요').wait_for(); a = g.locator('.note.bad').inner_text(); shot(g, 'ai-guard')
            ok('지어낸 정품, 가죽, 할인, 숫자, 하자 없음을 막음', all(w in a for w in ('정품', '가죽', '할인', '30', '반대되는')), a); g.get_by_label('글을 끝까지 읽었고').check(); g.get_by_label('아직 모릅니다').check(); B(g, '검토 중인 자료로 저장하기').click(); ok('고치기 전에는 승인 안 됨', it(g)['done'] is None)
            box(g, '상품 소개').fill('검정 볼캡입니다.'); g.get_by_role('textbox', name='상태·하자 안내에 덧붙일 말').fill('챙에 긁힌 자국이 있습니다.'); g.get_by_label('글을 끝까지 읽었고').check(); B(g, '검토 중인 자료로 저장하기').click(); h1(g, '검토 중인 상품등록 준비자료'); r = table(g); ok('CSV에 가짜 응답과 사람이 고침이 구분됨', r['글작성방법'] == '점검용 가짜 응답' and r['사람이고침'] == '예'); ok('기존 앱의 저장 내용을 건드리지 않음', g.evaluate("localStorage.getItem('encore.v2.products')") == '[1]' and g.evaluate('Object.keys(localStorage).length') == 2); ok('화면 오류 없음', not g.errs, g.errs)
        if PART == 'accept':
            OLD = ROOT.parent / '앙코르마켓_최종.html'; g = page(b); keep = "JSON.stringify(Object.entries(localStorage).filter(([k])=>!k.startsWith('encore.register.')).sort())"
            g.goto(OLD.as_uri()); g.wait_for_timeout(1500); g.evaluate("localStorage.setItem('encore.v2.점검용','기존 값')"); before = g.evaluate(keep); print('     원본 앱이 남긴 저장 항목', len(json.loads(before)))
            seen = []; look = lambda: seen.append(g.locator('body').inner_text()); g.goto(HTML.as_uri()); g.locator('h1').wait_for(); look(); shot(g, '1_첫화면')
            ok('A 첫 화면 제목, 버튼, 두 목록', g.locator('h1').inner_text() == '상품 사진으로 판매자료 준비하기' and B(g, '새 상품 준비하기').is_visible() and [x.split(' ')[0:2] for x in g.locator('.part h2').all_inner_texts()] == [['작성', '중인'], ['확인을', '마친']]); ok('A 빈 목록으로 시작', g.locator('.items li').count() == 0)
            B(g, '새 상품 준비하기').click(); ok('A 버튼 한 번으로 사진 입력 화면', g.get_by_label('상품 사진', exact=True).count() == 1); g.get_by_label('상품 사진', exact=True).set_input_files(str(PIC)); g.get_by_alt_text('올린 상품 사진').wait_for(); g.get_by_role('textbox', name='짧은 메모').fill('검정 볼캡'); look()
            ok('네 단계 이름', [x.replace('\n', ' ') for x in g.locator('.steps button').all_inner_texts()] == ['1단계 사진과 메모', '2단계 부족한 정보 확인', '3단계 판매글 검토', '4단계 결과 활용'], g.locator('.steps button').all_inner_texts())
            B(g, '임시저장하고 나가기').click(); g.reload(); ok('F 새로고침 뒤 작성 중인 상품에 남음', g.get_by_role('region', name='작성 중인 상품').locator('.items li').count() == 1); g.get_by_role('button', name='이어서 하기').click(); ok('F 사진과 메모 그대로', g.get_by_role('textbox', name='짧은 메모').input_value() == '검정 볼캡' and g.get_by_alt_text('올린 상품 사진').count() == 1)
            B(g, '직접 확인하러 가기').click(); look(); ok('C 가격과 소재가 비어 있고 확인을 요청함', box(g, '판매 가격').input_value() == box(g, '소재').input_value() == '' and g.get_by_text('얼마에 판매하나요?').count() == 1 and g.get_by_text('소재를 확인해 주세요.').count() == 1 and g.get_by_text('크기나 규격을 입력해 주세요.').count() == 1 and g.get_by_text('알려야 할 사용감이나 하자가 있나요?').count() == 1)
            V = {'상품명': '검정 볼캡', '종류': '모자', '색·무늬': '검정', '판매 가격': '25000', '소재': '면 100%', '크기·규격': '둘레 56~60cm', '상품 상태': '두 번 착용함', '알려야 할 하자': '안쪽 띠에 옅은 자국'}
            for k, v in V.items(): fact(g, k, v)
            B(g, '판매글 만들러 가기').click(); B(g, '기본 문장으로 직접 쓰기').click(); look(); g.get_by_label('글을 끝까지 읽었고').check(); B(g, '최종 승인하기').click(); h1(g, '상품등록 준비자료를 완성했습니다'); look(); shot(g, '2_최종결과'); ok('B 테마나 스타일을 고르지 않고 끝까지 감', it(g)['done'] and not [w for w in ('테마', '코디', '음악', '스타일', '예산', '소품', '고객 반응') if any(w in t for t in seen)])
            B(g, '판매글 복사하기').click(); g.get_by_text('복사했습니다.').wait_for(); t = g.evaluate('navigator.clipboard.readText()').replace('\r\n', '\n'); r = table(g); ok('G 복사한 글과 CSV의 글이 같음', t == r['판매글전체'].replace('\r\n', '\n')); ok('G 확인한 여덟 값이 글과 CSV에 그대로', all((f'{int(v):,}원' if k == '판매 가격' else v) in t and r['판매가격(원)' if k == '판매 가격' else k] == v for k, v in V.items()) and r['진행상태'] == '확인 마침' and r['승인시각'], r)
            B(g, '처음 화면').click(); ok('확인을 마친 상품으로 옮겨짐', g.get_by_role('region', name='확인을 마친 상품').locator('.items li').count() == 1); shot(g, '3_첫화면_완료뒤'); g.get_by_role('button', name='결과 보기').click()
            for k, v in (('판매 가격', '27000'), ('크기·규격', '둘레 58cm'), ('상품 상태', '다섯 번 착용함')):
                step(g, '부족한 정보 확인'); fact(g, k, v); step(g, '결과 활용'); a = it(g)['done'] is None and B(g, '판매글 복사하기').count() == 0; step(g, '판매글 검토'); a = a and g.get_by_text('이전 승인은 풀렸습니다').count() == 1; g.get_by_label('글을 끝까지 읽었고').check(); B(g, '최종 승인하기').click(); h1(g, '완성했습니다'); ok(f'E {k} 변경: 승인 해제, 재확인 뒤 새 값', a and v.replace('27000', '27,000원') in g.locator('#final').inner_text())
            ok('H 기존 저장 데이터가 그대로', g.evaluate(keep) == before); g.goto(OLD.as_uri()); g.wait_for_timeout(1000); ok('H 원본 앱이 다시 열림', len(g.locator('body').inner_text()) > 200); ok('화면 오류 없음', not g.errs, g.errs)
        if PART == 'direct': g = page(b); start(g, HTML.as_uri()); ok('파일로 열면 AI를 쓸 수 없다고 알림', '파일로 열어' in g.locator('.ai').inner_text() and B(g, 'AI로 정리하고 질문 받기').is_disabled()); direct(g, '파일')
        if PART == 'fail':
            srv.append(serve(8921, file='server/index.mjs')); g = page(b); start(g, 'http://localhost:8921/'); g.get_by_text('로그인 정보가 없거나').wait_for(); ok('실제 서버에 키가 없으면 알림', B(g, 'AI로 정리하고 질문 받기').is_disabled()); direct(g, '키 없음')
            u = 'http://localhost:8921'; J = {'content-type': 'application/json'}
            def code(path, h, d=b'{}'):
                try: return urllib.request.urlopen(urllib.request.Request(u + path, d, h)).status
                except urllib.error.HTTPError as e: return e.code
            ok('다른 사이트, 출처 없는 요청, 없는 일을 막음', [code('/api/write', {**J, 'origin': 'http://evil.example'}), code('/api/write', J), code('/api/run', {**J, 'origin': u})] == [403, 403, 404])
        if PART == 'photo':
            for n, (how, t) in enumerate({'blurry': '흐리거나 어두워', 'many': '여러 개 보입니다', 'refusal': '답하지 않았습니다', 'busy': '바쁩니다', 'credit': '잔액', 'broken': '모양과 달라'}.items()):
                srv.append(serve(8931 + n, how)); g = page(b); start(g, f'http://localhost:{8931 + n}/'); box(g, '상품명').fill('내가 적은 이름'); B(g, '가짜 응답으로 정리하고 질문 받기').click(); g.get_by_role('alert').get_by_text(t).wait_for(timeout=20000); i = it(g)
                ok(f'{how}: 안내하고 사진 제안을 쓰지 않음, 적은 값은 남음', i['f']['name']['v'] == '내가 적은 이름' and not i['f']['kind']['v'] and not i['f']['color']['v']); shot(g, f'photo-{how}') if n < 2 else B(g, '직접 확인하러 가기').click(); h1(g, '5가지를 더 확인'); fact(g, '상품명'); ok(f'{how}: 직접 이어서 진행', it(g)['f']['name']['ok'] and not g.errs, g.errs)
        if PART == 'looks':
            for w in (390, 768, 1280):
                g = page(b, w); wide = []; see = lambda n: (g.evaluate('document.documentElement.scrollWidth>innerWidth+1') and wide.append(n), shot(g, f'{w}-{n}')); g.goto(HTML.as_uri()); see('empty'); B(g, '가상 예시로 둘러보기').click(); g.get_by_alt_text('올린 상품 사진').wait_for(); see('input'); B(g, '팀이 쓴 예시 답으로 보기').click(); h1(g, '더 확인'); see('facts')
                fact(g, '상품명'); fact(g, '종류'); fact(g, '색·무늬'); fact(g, '판매 가격'); fact(g, '상품 상태', '새 상품'); fact(g, '알려야 할 하자', '없음'); B(g, '판매글 만들러 가기').click(); see('ready'); B(g, '기본 문장으로 직접 쓰기').click(); see('copy'); g.get_by_label('글을 끝까지 읽었고').check(); g.get_by_label('아직 모릅니다').check(); B(g, '검토 중인 자료로 저장하기').click(); h1(g, '검토 중인 상품등록 준비자료'); see('done'); r = table(g)
                w == 390 and ok('예시는 글과 CSV에도 가상 예시로 표시되고 AI로 적히지 않음', r['데이터구분'] == '가상 예시' and r['판매글전체'].startswith('[가상 예시') and r['글작성방법'] == '직접 입력'); B(g, '처음 화면').click(); see('list'); ok(f'{w}px 가로 넘침과 화면 오류 없음', not wide and not g.errs, wide or g.errs)
    finally:
        for s in srv: s.kill()
print(f'{sum(res)}/{len(res)}'); sys.exit(not all(res))
