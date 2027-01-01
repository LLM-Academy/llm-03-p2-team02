"""백엔드 개발 기획서 v2를 HTML로 만듭니다. 이 폴더에서 실행한 뒤 Chrome으로 PDF를 뽑습니다."""
import re, pathlib
C = {"효림": ("#3f7ad9", "#dfeaf9"), "현우": ("#e5793f", "#fae9df"), "하은": ("#52b394", "#dff3ec"), "성민": ("#e5a93a", "#fbf0d8"), "성한": ("#de82aa", "#f9ebf2"), "이지": ("#3c8a2e", "#dfeeda"), "태환": ("#6a4fd6", "#e8e4f8"), "모두": ("#666a78", "#f1f1f4")}
FULL = {"효림": "정효림", "현우": "차현우", "하은": "이하은", "성민": "송성민", "성한": "이성한", "이지": "김이지", "태환": "전태환", "모두": "모두"}
N = '<span class="new">바뀜</span>'
def t(s):
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"`(.+?)`", r"<code>\1</code>", s)
    return s.replace("[바뀜]", N)
chip = lambda p: f'<span class="chip" style="background:{C[p][1]};border-color:{C[p][0]}"><i style="background:{C[p][0]}"></i>{FULL[p]}</span>'
pt = lambda k: f'<span class="pt">{k}</span>'
pages = []
def page(body, cls=""):
    pages.append((cls, body))
def head(k, h, lead=""):
    return f'<p class="kick">{k}</p><h1>{h}</h1>' + (f'<p class="lead">{t(lead)}</p>' if lead else "")
def table(hd, rows, cls="", w=None):
    cols = "".join(f'<col style="width:{x}%">' for x in w) if w else ""
    return f'<table class="{cls}"><colgroup>{cols}</colgroup><thead><tr>' + "".join(f"<th>{x}</th>" for x in hd) + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{t(c)}</td>" for c in r) + "</tr>" for r in rows) + "</tbody></table>"

# 1 표지
page("""<div class="top"><span>L.L.M Academy 부산 · 실전 AX 프로젝트 2조</span><span>2027-01-01</span></div>
<div class="cv"><div><p class="ck">다음 단계 기획서 · v2</p><p class="ct">분홍튤립</p><p class="cs">이어진 것은 <b>맞추고</b>,<br>단계마다 <b>잽니다</b>.</p></div>
<svg viewBox="0 0 130 300" width="150"><path d="M62 130q4 80 0 158" stroke="#447d53" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M60 236Q8 210 0 150q52 18 60 86z" fill="#579a68"/><path d="M64 210q2-58 56-74q2 54-56 74z" fill="#447d53"/><path d="M14 10q20 30 48-6q28 36 48 6q12 60-4 92q-18 30-44 30q-28 0-44-30q-16-32-4-92z" fill="#e296b4"/><path d="M62 0q-22 36-22 80q2 40 22 52q20-12 22-52q0-44-22-80z" fill="#c94f7c"/></svg></div>
<div class="cb"><h3>이 문서는 지도입니다</h3><p>내가 맡은 자리가 어디인지, 누구와 어느 지점에서 만나는지를 보여 줍니다. 박현철 멘토의 v1을 1월 1일 밤의 저장소에 맞춰 고쳤습니다. 고친 곳에는 <span class="new">바뀜</span> 표시가 있습니다.</p>
<div class="g4"><div><b>1</b><span>달라진 것과 점검<small>2~3쪽</small></span></div><div><b>2</b><span>전체 그림<small>4~6쪽</small></span></div><div><b>3</b><span>만나는 지점과 사흘<small>7~8쪽</small></span></div><div><b>4</b><span>내 한 장<small>9~15쪽</small></span></div></div></div>
<div class="cf"><span>원본: 박현철 멘토 v1 · 고침: 정효림 (Claude와 함께)</span><span>기준: 팀 저장소 7d8c47b (1/1 23:38) · 팀 확인 전 제안</span></div>""", "cover")

# 2 달라진 것
page(head("0 · v1에서 달라진 것", "앱과 흐름, 판례는 이미 이어졌습니다", "v1은 1월 1일 낮 2시 49분의 저장소를 보고 썼습니다. 그날 저녁 차현우 님이 앱을 크게 바꿔, 하루 사이에 “지금”이 달라졌습니다.") +
table(["자리", "v1이 본 모습", "지금 (1/1 밤)", "그래서 할 일"], [
 ["앱 ↔ 흐름", "옛 사본, 마디 8개", "**새 흐름이 들어감. 앱 16개, 원본 13개**", "두 벌이라 다시 벌어지기 전에 한 벌로"],
 ["판례 화면", "단추로 고르기만 함", "**판례 DB의 80건을 사건표로 견줘 보여 줌.** 뜻으로 찾기(벡터)는 안 씀", "지금 방식부터 재고, 벡터가 나을 때만 바꿈"],
 ["확인한 판결", "쟁점 라 0건", "**차현우 님 파일은 80건 모두 확인, 송성민 님 표는 74줄 모두 “사람 확인 전”**", "누가 무엇을 보고 확인했는지 정하기"],
 ["데이터 DB", "이어지지 않음", "그대로. 앱은 저장소의 파일을 읽음. **앱에 보여 줄 글 41줄은 열어 둠**", "표 4개부터 잇기"],
 ["옮길 동네", "v1에 없음", "**한 줄로 찾기, 초등학생·어르신 기준이 앱에 들어감** (정효림 실험에서 가져옴)", "앱에서도 같은 문장으로 재기"],
 ["진행 표시", "새로 넣을 것", "**“더 여쭤볼 것 N개”와 “모르겠어요”가 이미 있음**", "휴대폰에서 잘 보이는지 확인"],
 ["검증 도구", "12/30 앱 기준", "그대로. 새로 생긴 글 듣기와 동네 찾기는 아직 못 잼", "지금 앱에 맞추기"],
 ["역할", "다섯 사람은 팀이 정한 역할이라고 적음", "**저장소의 12월 31일 역할 분배와 다름**", "어느 쪽을 따를지 정하기"],
 ["공개 여부", "v1에 없음", "**앱이 인터넷에 공개됨.** README에는 “배포하지 않는다”고 적혀 있음", "팀이 정하고 문서 맞추기"],
], "cmp", [13, 20, 40, 27]) +
'<div class="note"><b>그대로 둔 것</b> v1이 제안한 일곱 자리, 사흘의 순서, “재 보고 나은 것만 넣는다”는 원칙, 여덟 가지 약속, 멘토가 미리 잰 숫자입니다.</div>')

# 3 점검
page(head("0 · 팀원별 폴더 점검", "1월 1일 밤에 직접 돌려 봤습니다", "저장소를 다시 받아 폴더를 살피고, 자동 시험을 임시 사본에서 돌렸습니다. 공개된 앱에는 단추 답만 보냈습니다.") +
table(["담당", "마지막 커밋", "점검한 결과", "이어서 볼 것"], [
 [chip("현우"), "1/1 21:09", "앱 시험 **124개 모두 통과**, 타입 검사 통과. 공개된 앱도 끝까지 감", "README와 팀 결정은 아직 “배포 안 함”"],
 [chip("하은"), "1/1 14:49", "랭그래프 시험 **88개 모두 통과**, 타입 검사 통과", "처음 질문이 원본 10개, 앱 9개. 앱은 사업 종류를 묻지 않음"],
 [chip("성한"), "1/1 14:37", "화면 초안과 중간발표 자료가 있음", "“2년 안에 같은 장사” 안내는 본인이 조문 확인이 필요하다고 적음. 앱에도 나옴"],
 [chip("이지"), "12/31 17:35", "표 27개의 CSV와 SQL 기록이 정리됨", "앱이 데이터 DB를 읽는 코드는 아직 없음"],
 [chip("성민"), "12/31 16:34", "마지막 판결 기준 표 74줄이 있음", "74줄 모두 “사람 확인 전”"],
 [chip("태환"), "12/31 10:27", "도구 시험 65개 가운데 **64개 통과, 1개 실패**. 사례 26건 형식은 오류 0", "실패는 맥의 줄바꿈 차이 때문. 견본을 윈도 줄바꿈으로 바꾸면 65개 통과"],
 [chip("효림"), "1/1 23:38", "동네 찾기 시험 **26개 모두 통과**", "현황판과 시험 질문 20개는 아직 없음"],
], "chk", [13, 13, 39, 35]) +
'<h3>공개된 앱에서 네 상황을 끝까지 가 봤습니다</h3>' +
table(["가상 상황", "누름", "오늘의 한 장", "판례 화면"], [
 ["조합이 비우라 함, 보상 전", "9번", "보상이 어디까지 왔는지 조합에 글로 물어보세요", "비슷한 1건 + 결과가 다른 1건"],
 ["조합, 재결서와 공탁", "10번", "받은 날을 적고, 오늘 132에 전화하세요", "비슷한 3건 + 결과가 다른 1건. **셋째가 결정 4의 소유자 판결**"],
 ["건물주가 비우라 함", "9번", "지금 상황을 132에 먼저 물어보세요", "비슷한 3건 + 결과가 다른 1건"],
 ["거의 다 “모르겠어요”", "9번", "재결서나 소장이 왔는지 조합에 물어보세요", "권리를 몰라 멈추고 먼저 알아보라고 함"],
], "dec", [23, 8, 35, 34]) +
'<p class="sm">누름은 시작한 뒤 한 장까지입니다. 종이는 “나중에”로 넘겼고, 판례를 볼 때는 2~3번 더 누릅니다. 나온 글을 태환 님의 금지 표현 도구로 검사하니 위반 후보 0건, 주의 8건이었습니다. 주의는 모두 판결의 금액이나 판결문 인용입니다.</p><div class="bar"><b>아직 안 해 본 것</b> 한 줄 글 듣기, 한 줄 동네 찾기, 종이 읽기처럼 AI를 쓰는 기능입니다. 실제 휴대폰 화면도 보지 않았습니다.</div>')

# 3 목표
page(head("1 · 다음 단계의 목표", "새 기능이 아니라, 맞추기와 재기입니다", "앱에 흐름과 판례 DB가 이어졌습니다. 이제 **두 벌이 된 것을 맞추고**, 남은 데이터 DB와 검증 도구를 잇습니다.") +
"""<div class="two"><div class="pan"><h4>지금 <small>실선은 이어짐, 점선은 아직</small></h4>
<svg viewBox="0 0 300 200"><g class="w"><path d="M95 48V82M150 48V82" /><path d="M245 48V82M150 118V152" class="d"/></g>
<g class="bx"><rect x="60" y="14" width="210" height="34" stroke="#e5793f"/><text x="165" y="35">앱 (화면과 서버)</text><rect x="12" y="82" width="92" height="36" stroke="#52b394"/><text x="58" y="98">랭그래프</text><text x="58" y="111" class="s">앱에 사본</text><rect x="112" y="82" width="86" height="36" stroke="#de82aa"/><text x="155" y="98">판례 DB</text><text x="155" y="111" class="s">사건표만 씀</text><rect x="206" y="82" width="86" height="36" stroke="#3c8a2e" stroke-dasharray="4 3"/><text x="249" y="104">데이터 DB</text><rect x="12" y="152" width="280" height="34" stroke="#6a4fd6" stroke-dasharray="4 3"/><text x="152" y="173">검증 도구 (12/30 앱 기준)</text></g></svg></div>
<div class="pan pk"><h4>다음 단계 <small>한 벌로, 자리마다 숫자</small></h4>
<svg viewBox="0 0 300 200"><g class="w"><path d="M95 48V82M155 48V82M245 48V82M58 118V152M155 118V152M249 118V152"/></g><g class="bx"><rect x="60" y="14" width="210" height="34" stroke="#e5793f"/><text x="165" y="35">앱 (화면과 서버)</text><rect x="12" y="82" width="92" height="36" stroke="#52b394"/><text x="58" y="98">랭그래프</text><text x="58" y="111" class="s">한 벌</text><rect x="112" y="82" width="86" height="36" stroke="#de82aa"/><text x="155" y="98">판례 DB</text><text x="155" y="111" class="s">나은 방식으로</text><rect x="206" y="82" width="86" height="36" stroke="#3c8a2e"/><text x="249" y="104">데이터 DB</text><rect x="12" y="152" width="280" height="34" stroke="#6a4fd6"/><text x="152" y="173">검증 도구 · 자리마다 숫자 하나</text></g></svg></div></div>
<div class="two"><div class="card"><em>1</em><h2>맞추기 <span class="new">바뀜</span></h2><p>이어진 것은 한 벌로, 남은 것은 마저 잇습니다.</p><ul><li>흐름 두 벌을 한 벌로</li><li>판결 확인 기록을 한 가지로</li><li>데이터 DB를 앱에 잇기</li></ul></div>
<div class="card"><em>2</em><h2>재기</h2><p>단계마다 숫자를 하나씩 갖고, 바꿀 때마다 앞뒤를 견줍니다.</p><ul><li>지금 앱의 방식이 기준선</li><li>한 번에 한 가지만 바꿉니다</li></ul></div></div>
<h3>재는 순서</h3><div class="arr"><div><b>기준선 재기</b>지금 방식 그대로</div><div><b>한 가지 바꾸기</b>기술 하나만</div><div><b>다시 재기</b>같은 시험, 정답은 미리</div><div><b>견주기</b>앞과 뒤의 숫자</div><div><b>나으면 넣고</b>아니면 그대로 적기</div></div>
<div class="dark"><p>발표에서 할 말은 “이 기술을 썼습니다”가 아니라</p><b>“재 보고 나은 것만 넣었습니다”</b></div>""")

# 4 순서
step = lambda n, a, b, p, now: f'<div class="st" style="background:{C[p][1]};border-color:{C[p][0]}"><span class="no">{n}</span><div><b>{a}</b><p>{b}</p></div>{chip(p)}<p class="nw">{t(now)}</p></div>'
page(head("2 · 전체 그림 ①", "사장님이 겪는 순서", "다섯 단계를 **사건표** 하나가 잇습니다. 사장님의 상황도, 판결도 같은 칸으로 적습니다. 칸이 같아야 견줄 수 있습니다.") +
'<div class="flow"><div class="cap">사장님이 넣는 것: <span>한 줄 글</span><span>단추</span><span>통보서 사진</span></div>' +
step("①", "듣기", "말과 종이에서 사건표 칸을 채웁니다", "하은", "**지금** 글은 Gemini가 듣고 “맞나요?”로 확인받음. 종이는 기기 안에서 읽고, 동의하면 Gemini로도 읽음") +
step("②", "되묻기", "빈칸을 하나씩 묻습니다", "하은", "**지금** 처음 질문 9개. 대부분 “모르겠어요”로 답할 수 있고, 지금 영업만 그 보기가 없음") +
step("③", "따지기", "기한 · 보상 요건 · 긴급 신호 (코드)", "하은", "**지금** 규칙표 v1.7의 B01~B05로 “확인됨 / 더 알아볼 것”만 보여 줌") +
step("④", "찾기", "내 사건표와 비슷한 판결의 순서", "성한", "**지금** 다툼이 같은 판결을 사건표로 견줌. 벡터는 쓰지 않음") +
step("⑤", "보여 주기", "오늘의 한 장 · 판례 · 옮길 동네", "현우", "**지금** 오늘의 한 장, 비슷한 판결 3건과 결과가 다른 1건, 동네 3곳") +
'<div class="sheet"><b>사건표</b> 모든 단계를 잇는 줄 <span>사업 종류</span><span>권리</span><span>상대방</span><span>보상 단계</span><span>쟁점</span></div></div>' +
'<div class="two t64"><div><h3>칸이 같으면 이렇게 견줍니다</h3>' + table(["사건표의 칸", "내 상황", "비슷한 판결", "결론이 다른 판결"], [["**사업 종류**", "재개발", '<i class="eq">=</i>', '<i class="eq">=</i>'], ["**권리**", "빌린 가게", '<i class="eq">=</i>', '<i class="q">?</i>'], ["**상대방**", "조합", '<i class="eq">=</i>', '<i class="eq">=</i>'], ["**보상 단계**", "보상 전", '<i class="eq">=</i>', '<i class="ne">≠</i>'], ["**쟁점**", "가게 비우기", '<i class="eq">=</i>', '<i class="eq">=</i>']], "mid") + '<p class="sm">보기 그림입니다. 실제 판결의 값이 아닙니다. 지금 앱은 “같은 점”과 “다른 점”을 글로 보여 줍니다.</p></div>' +
'<div class="gray"><h3>세 가지 표시</h3><p><i class="eq">=</i> 내 상황과 판결이 같은 칸</p><p><i class="ne">≠</i> 다른 칸. 결론이 갈리는 까닭이 여기 있습니다</p><p><i class="q">?</i> 판결문에서 알 수 없는 칸</p><p class="sm">“비슷하다”를 AI의 느낌이 아니라 칸으로 보여 줍니다.</p></div></div>')

# 5 누가
def smap(hi=None, big=False):
    def b(x, y, w, h, p, a="", s=""):
        on = hi in (None, p); f, l = C[p]
        fill = f if hi == p else l
        col = "#fff" if hi == p else "#1d1f29"
        o = 1 if on else .45
        if big: return f'<g><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="7" fill="{fill}" stroke="{f}" stroke-width="1.5"/><circle cx="{x+14}" cy="{y+17}" r="5" fill="{f}"/><text x="{x+25}" y="{y+22}" class="bt">{a}</text>' + "".join(f'<text x="{x+12}" y="{y+37+i*13}" class="bs">{q}</text>' for i, q in enumerate(s.split("|"))) + "</g>"
        return f'<g opacity="{o}"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="{fill}" stroke="{f}"/><text x="{x+w/2}" y="{y+h/2+8}" text-anchor="middle" font-size="24" font-weight="700" fill="{col}">{FULL[p]}</text></g>'
    L = '<g stroke="#7d2248" stroke-width="1.5"><path d="M360 50V80M90 132V172M285 132V172M480 132V172M285 242V278"/></g>'
    dots = "".join(f'<g><circle cx="{x}" cy="{y}" r="{12 if big else 5}" fill="#7d2248"/>' + (f'<text x="{x}" y="{y+4}" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">{k}</text>' if big else "") + "</g>" for x, y, k in [(360, 65, "바"), (90, 152, "가"), (285, 152, "나"), (480, 152, "다"), (285, 260, "라"), (535, 368, "마")])
    return f'<svg viewBox="0 0 570 395" class="{"big" if big else "small"}">{L}' + b(150, 4, 420, 46, "효림", "정효림 · 총괄", "정하기 · 현황판 · 시험 질문 · 동네 찾기 실험") + b(0, 80, 570, 52, "현우", "차현우 · 웹 (화면과 서버)", "사장님이 보는 화면. 지금은 흐름의 사본과 판례 DB가 이 안에 이어져 있습니다") + b(0, 172, 180, 70, "하은", "이하은", "사장님 쪽 흐름 (원본)|① 듣기 ② 되묻기 ③ 따지기") + b(195, 172, 180, 70, "성한", "이성한", "판례 DB와 찾기|④ 찾기") + b(390, 172, 180, 70, "이지", "김이지", "데이터 DB (아직 안 이어짐)|③ ⑤ 에 쓰는 자료") + b(195, 278, 180, 52, "성민", "송성민", "판결 → 사건표 (자료 쪽)") + b(0, 345, 570, 46, "태환", "전태환 · 시험과 검증", "모든 자리의 결과를 받아 채점하고, 숫자를 다시 돌려 확인합니다") + dots + "</svg>"
rows5 = [("효림", "총괄 · 기획 · 전략", "갈린 것을 정하고, 모두의 숫자를 한 장에 모읍니다", "현황판에 숫자가 있는 단계의 수", 9), ("현우", "웹 개발", "사장님이 보는 화면을 만들고, 나머지를 불러다 잇습니다", "대표 장면 셋이 끝까지 가는가", 10), ("하은", "랭그래프 · 사장님 쪽 흐름", "무엇을 묻고 무엇을 보여 줄지 정하는 길을 맡습니다", "장면별로 끝까지 가는 데 든 누름 수", 11), ("성민", "랭그래프·랭체인 · 자료 쪽 흐름", "판결을 사건표로 바꾸고 사람이 확인하는 길을 맡습니다", "원문과 대조한 사람이 적힌 판결 수 [바뀜]", 12), ("성한", "벡터 DB", "어떤 찾기 방법이 나은지 숫자로 보여 줍니다", "정답 판결이 1위, 3위 안에 온 수", 13), ("이지", "데이터", "동네, 구역, 법조문 자료를 앱이 읽을 수 있게 합니다", "출처 없이 화면에 나가는 값의 수 (목표 0)", 14), ("태환", "시험과 검증", "모든 자리의 결과를 채점합니다", "지어낸 것, 놓친 것, 금지 표현의 수 (목표 0)", 15)]
page(head("2 · 전체 그림 ② / 3 · 일곱 자리", "누가 어디에 있나", f"동그라미 {pt('가')}~{pt('바')}는 서로 만나는 지점입니다. 다음 쪽에서 하나씩 설명합니다.") + smap(big=True) +
table(["담당 · 자리", "한 문장으로", "내 숫자", ""], [[chip(p) + f"<small>{r}</small>", a, f'<span class="wine">{b}</span>', f"<small>{n}쪽</small>"] for p, r, a, b, n in rows5], "who", [25, 38, 30, 7]) +
'<div class="bar"><b>역할부터 정해야 합니다.</b> <span class="new">바뀜</span> 이 표는 멘토의 v1을 따른 <b>제안</b>입니다. 저장소의 12월 31일 역할 분배에는 이성한·전태환·차현우 님이 에이전트 전환과 배포, 이하은 님이 데이터 검토, 송성민 님이 데이터 수집, 김이지 님이 데이터 관리, 정효림 님이 데이터 수집과 UI·UX 검토입니다. 8번 결정에서 하나로 맞춥니다.</div>')

# 6 만나는 지점
def meet(k, h, a, b, x, now, when):
    return f'<div class="mt"><h2>{pt(k)} {h}</h2><p>{chip(a)} ↔ {chip(b)}</p><dl><dt>주고받는 것</dt><dd>{t(x)}</dd><dt>지금</dt><dd>{t(now)}</dd><dt class="wine">언제까지</dt><dd class="wine"><b>{when}</b></dd></dl></div>'
page(head("4 · 만나는 지점", "이 문서에서 가장 중요한 장입니다") + '<div class="bar"><b>자기 자리 안쪽은 마음대로 바꿔도 됩니다.</b> 만나는 지점의 약속은 상대에게 먼저 알리고 바꿉니다.</div><div class="two mg">' +
meet("가", "화면 ↔ 흐름", "현우", "하은", "화면이 넣는 값과 흐름이 돌려주는 화면의 형식", "[바뀜] 앱 16개, 원본 13개. 앱에만 **듣기, 동네듣기, 말확인**이 있습니다. 원본에는 글 입력이 없습니다", "다른 점 목록은 1일차 · 한 벌로 합치기는 2일차") +
meet("나", "화면 ↔ 찾기", "현우", "성한", "찾기 함수에 넣는 값(쟁점, 질문 글)과 돌려받는 값(판결, 순서, 원문 문장)", "[바뀜] 앱이 판례 DB의 사건표 84줄(80건)을 읽어 휴대폰 안에서 고릅니다. 글자+뜻 찾기는 DB에만 있습니다", "숫자는 3일차 오전 · 바꾸기는 나을 때만") +
meet("다", "화면 ↔ 데이터", "현우", "이지", "데이터 DB의 주소와 공개용 키, 표와 칸의 이름, 출처 문구", "[바뀜] 아직 안 이어졌습니다. 이을 표는 `app_items` `dongs` `industries` `dong_store_counts`입니다", "키는 1일차 오전 · 잇기는 2일차") +
meet("라", "판결 ↔ 찾기", "성민", "성한", "사람이 확인한 사건표 파일", "[바뀜] 확인 기록이 두 파일에서 다릅니다. 차현우 님 파일은 확인함, 송성민 님 표는 74줄 모두 확인 전입니다", "기준은 1일차 오전 · 쟁점 라 10건은 2일차 오전") +
meet("마", "모두 ↔ 검증", "태환", "모두", "각 자리의 결과 파일과 시험 묶음", "12/30의 앱 기준으로 만든 도구입니다. 글 듣기와 한 줄 동네 찾기를 채점하는 도구는 없습니다", "1일차에 지금 앱으로 다시 돌림") +
meet("바", "모두 ↔ 총괄", "효림", "모두", "결정, 그리고 단계별 숫자", "[바뀜] 정할 것이 여덟 가지입니다. v1의 다섯 가지에 확인 기록, 공개 여부, 역할을 더했습니다", "결정은 1일차 오전 · 숫자는 매일 저녁") +
f'</div><h3>두 가지 인계</h3><div class="two"><div class="gray"><p>{chip("현우")} → {chip("성한")}</p><p><b>판례 벡터 DB를 넘깁니다.</b> 만든 사람이 차현우 님이라, 1일차 오전에 같이 앉아 한 번 돌려 봅니다.</p></div><div class="gray"><p>{chip("효림")} {chip("성민")} → {chip("성한")} {chip("태환")}</p><p><b>사람이 정한 시험 질문 20개를 넘깁니다.</b> 2일차 오전까지입니다.</p></div></div>')

# 7 사흘
days = lambda a, b, c: f'<div class="d3"><div><b>1일차 · 정하고 재기</b>{t(a)}</div><div><b>2일차 · 바꿔 보고 견주기</b>{t(b)}</div><div><b>3일차 · 맞추고 굳히기</b>{t(c)}</div></div>'
D = {"효림": ("결정 여덟 가지, 현황판", "시험 질문 20개, 팀 밖 세 사람 사용", "15시에 넣을 것과 뺄 것 결정"), "현우": ("벡터 DB 넘기기, 흐름의 다른 점 목록", "흐름 한 벌로 합치기, 데이터 DB 잇기", "찾기 바꾸기(나아졌을 때만), 장면 끝까지 확인"), "하은": ("형식 정하기, 장면별 누름 수", "한 벌로 합치기, 되묻기 한 가지 고치기", "쌓이는 모습, 사람 확인 지점"), "성민": ("쟁점 라 판결 5건 원문 대조", "5건 더 대조, 자료 쪽 흐름", "랭체인 비교"), "성한": ("넘겨받기, 앱의 지금 방식 재기", "사건 카드로 바꿔 재기", "결과 알리기, 함수 넘기기"), "이지": ("키 전하기, 표 4개 맞추기", "출처 붙이기, 잇기 돕기", "줄 수 다시 세기"), "태환": ("도구를 지금 앱에 맞추기, 종이 읽기 숫자", "말 듣기 시험, 시험 묶음 모으기", "15시 뒤 전체 검사")}
page(head("5 · 사흘의 흐름", "날마다 하는 일의 성격이 다릅니다") +
'<div class="tl"><div class="g">1/3 일<b>중간 제출</b><small>저녁 6시</small></div><div class="a">1/4 월 · 1일차<b>정하고 재기</b></div><div class="b">1/5 화 · 2일차<b>바꿔 보고 견주기</b></div><div class="c">1/6 수 · 3일차<b>맞추고 굳히기</b><small>15시 · 새 기능 멈춤</small></div><div class="g">1/7 목<b>발표 준비</b></div><div class="g">1/8 금<b>발표</b></div></div>'
'<div class="day"><div class="a"><h3>1일차 · 정하고 재기</h3><p>갈린 것을 정하고, 넘길 것을 넘기고, 지금 숫자를 잽니다.</p><p class="in"><b>저녁에 있어야 할 것</b>결정 여덟 가지 · 흐름의 다른 점 목록 · 기준선 숫자</p></div><div class="b"><h3>2일차 · 바꿔 보고 견주기</h3><p>자리마다 한 가지만 바꾸고 같은 시험으로 다시 잽니다.</p><p class="in"><b>저녁에 있어야 할 것</b>바꾼 뒤 숫자 · 한 벌이 된 흐름 · 원문과 대조한 판결 10건</p></div><div class="c"><h3>3일차 · 맞추고 굳히기</h3><p>숫자가 받쳐 준 것만 앱에 넣습니다. <b>15시부터는 새 기능을 넣지 않습니다.</b></p><p class="in"><b>저녁에 있어야 할 것</b>대표 장면 셋이 끝까지 도는 앱 · 전체 검사 결과</p></div></div>'
'<div class="bar"><b>1월 4일은 두 가지가 겹칩니다.</b> <span class="new">바뀜</span> 팀의 중간발표 자료에 2027-01-04라고 적혀 있습니다. 1일차 오전 일이 밀리지 않게, 결정 여덟 가지는 1월 3일 제출 뒤에 미리 정해 두는 것을 제안합니다.</div><h3>담당별 사흘</h3>' +
table(["담당", "1일차 · 1/4", "2일차 · 1/5", "3일차 · 1/6"], [[chip(p), *D[p]] for p in D], "dd", [14, 28, 30, 28]) + '<p class="sm">1/7(목) 발표 준비 날에는 앱은 고장 난 것만 고칩니다. 일의 양은 어림입니다. 1일차 저녁에 현황판을 보고 줄이세요.</p>')

# 8~14 사람
def person(p, role, core, focus, num, state, meets, drop, done, start, extra=""):
    c, l = C[p]
    f = "".join(f'<div class="fo"><span style="background:{c}">{i}</span><div><b>{t(a)}</b><p>{t(b)}</p></div></div>' for i, (a, b) in enumerate(focus, 1))
    m = "".join(f'<tr><td>{pt(k) if k else ""}</td><td>{t(x)}</td><td class="wine"><b>{d}</b></td><td>{" ".join(chip(w) for w in who)}</td></tr>' for k, x, d, who in meets)
    page(f'<div class="ph" style="background:{l};border-color:{c}"><span style="background:{c}">{p}</span><div><small>6 · 담당별 한 장</small><p><b>{FULL[p]}</b> {role}</p></div></div><p class="core"><b>핵심 역할</b>{t(core)}</p><div class="two t7"><div><h3>집중할 것</h3>{f}</div><div><h3>내 자리</h3><div class="mini">{smap(p)}</div><div class="num"><small>내 숫자</small>{num}</div></div></div>'
         f'<div class="now"><h3>지금 상태 {N}</h3><ul>' + "".join(f"<li>{t(s)}</li>" for s in state) + f'</ul></div>{extra}<h3>만나는 사람</h3><table class="pm"><colgroup><col style="width:6%"><col style="width:54%"><col style="width:13%"><col style="width:27%"></colgroup>{m}</table>{days(*D[p])}<div class="e3"><div class="gray"><b>놓아도 되는 것</b>{t(drop)}</div><div class="green"><b>끝난 상태</b>{t(done)}</div><div class="dash"><b>시작할 곳</b>{t(start)}</div></div>')
person("효림", "총괄 · 기획 · 전략", "팀이 같은 방향을 보게 합니다. 정할 것을 정하고, 모두의 숫자를 한 장에 모읍니다.",
 [("결정 여덟 가지", "1일차 오전에 내야 나머지가 움직입니다. 아래 표에 추천을 적었습니다."), ("현황판 한 장", "단계, 담당, 지금 숫자, 바꿔 본 것, 바꾼 뒤 숫자를 적습니다."), ("사람이 정한 시험 질문 20개", "기사에 실린 상인의 실제 말로 만들고, 시험하기 전에 정답을 정합니다.")],
 "현황판에 숫자가 있는 단계의 수", ["동네 찾기 실험의 숫자가 이미 있습니다. 고치며 본 20건은 20건, **처음 보는 문장 10건은 8건** 맞음. 실험에서 잰 값이고 앱에서는 아직 안 쟀습니다.", "판례 시험 질문은 Claude가 만든 연습용 12개뿐입니다."],
 [("바", "결정을 알리고, 단계별 숫자를 매일 저녁 모읍니다", "주고받음", ["모두"]), ("", "시험 질문 20개와 그 정답을 함께 만듭니다", "함께", ["성민"]), ("", "시험 질문 20개를 넘깁니다 (2일차 오전)", "줌", ["성한", "태환"])],
 "직접 만드는 일. 동네 찾기는 앱에 들어갔으니 새 기능을 더하지 않습니다.", "결정이 글로 남아 있고, 현황판의 모든 줄에 숫자가 있습니다.", "`decisions/` `0. 팀공용/`",
 table(["정할 것", "지금", "추천"], [
  ["1. 시작 화면", "한 줄 적기가 맨 위, 종이 단추는 아래", '<span class="wine">멘토: 종이와 단추를 기본으로, 글은 고르는 길로. <b>흐름을 합치기 전에 정함</b></span>'],
  ["2. 진행 표시와 “모르겠어요” [바뀜]", "“더 여쭤볼 것 N개”와 단추가 있음", '<span class="wine">새로 만들지 말고 휴대폰에서 보이는지만 확인</span>'],
  ["3. 판례를 보여 주는 법", "비슷한 3건 + 결과가 다른 1건", '<span class="wine">멘토: 결론이 반대인 한 쌍의 비교표</span>'],
  ["4. 2022나2045303의 등급", "「보조」. 공탁 상황의 판례 3건에 나옴", '<span class="wine">멘토: 「참고」로 내림. 송성민 님이 확인한 소유자 판결 7건도 함께 정함</span>'],
  ["5. 서비스 이름", "앱은 분홍튤립, 주소는 chaenggimteo", '<span class="wine">팀이 정함</span>'],
  ["6. 판결 확인 기준 [바뀜]", "두 파일의 기록이 다름", '<span class="wine">판결문 원문과 대조한 사람과 날짜가 있어야 “확인”</span>'],
  ["7. 앱 공개 [바뀜]", "공개됨. README는 “배포 안 함”", '<span class="wine">시연용으로만 공개하고, 실제 사장님의 글과 서류는 받지 않음</span>'],
  ["8. 역할 [바뀜]", "12/31 역할 분배와 이 기획서가 다름", '<span class="wine">이 기획서대로 가면 README와 결정 기록도 함께 고침</span>']], "dec", [25, 31, 44]))
person("현우", "웹 개발", "사장님이 보는 화면의 주인입니다. 흐름, 찾기, 데이터를 직접 만들지 않고 불러다 씁니다.",
 [("흐름 한 벌로 합치기 [바뀜]", "앱에만 있는 세 마디(듣기, 동네듣기, 말확인)를 이하은 님에게 먼저 알립니다. 원본에 넣을지 앱에만 둘지 함께 정합니다."), ("데이터 DB 잇기", "저장소의 파일 대신 데이터 DB를 읽습니다. 용어·절차·서류 41줄과 동네 표부터 합니다."), ("있는 그대로 보여 주기", "“이 상황에 맞는 판결은 지금까지 1건 찾았어요”처럼 자료의 범위를 적고, 같은 칸은 =, 다른 칸은 ≠, 모르는 칸은 ? 로 보여 줍니다.")],
 "대표 장면 셋이 끝까지 가는가", ["공개된 앱에서 네 상황이 끝까지 갔습니다(3쪽). 단추만 눌러 본 것이고 AI 기능은 아직입니다.", "용어는 앱 파일에 16개, 데이터 DB의 확인된 목록에는 20개입니다.", "화면에서 판결의 확인 표시를 뺐습니다. 결정 6이 나올 때까지 되살리는 것을 제안합니다."],
 [("가", "넣는 값과 돌려받는 화면의 형식. 앱에서 바꾼 점을 알립니다", "주고받음", ["하은"]), ("나", "벡터 DB를 넘기고, 찾기 함수를 받습니다", "주고받음", ["성한"]), ("다", "공개용 키, 표와 칸의 이름", "받음", ["이지"]), ("마", "앱이 낸 결과 파일", "줌", ["태환"])],
 "벡터 DB(이성한 님에게 넘김), 흐름의 안쪽(이하은 님), 데이터 표(김이지 님).", "흐름이 한 벌이고, 대표 장면 셋이 처음부터 끝까지 갑니다.", "`차현우/길잡이` 의 README")
person("하은", "랭그래프 · 사장님 쪽 흐름", "① 듣기, ② 되묻기, ③ 따지기의 주인입니다. 하은 님의 그래프가 팀의 기준입니다.",
 [("기준이 되는 한 벌", "앱과 원본은 같은 이름의 파일 여섯 개가 모두 조금씩 다릅니다. 다른 점을 보고 어느 쪽을 따를지 차현우 님과 정합니다."), ("되묻기", "장면마다 “몇 번 눌러 오늘의 한 장까지 가는가”를 세고, 한 가지만 바꿔 다시 셉니다."), ("놓치면 안 되는 신호", "재결서, 소장, 공탁 같은 긴급 신호를 놓친 수는 0이어야 합니다.")],
 "장면별로 끝까지 가는 데 든 누름 수", ["원본은 마디 13개, 처음 질문 10개, 자동 시험 88개 통과. **앱에서는 9~10번 눌러 한 장까지 갑니다.** 이 숫자를 기준선으로 쓸 수 있습니다.", "덜 확인된 상태에서 안심 문구가 나오던 조합이 **8개에서 0개**가 됐습니다. 가짜 AI와 DB로 잰 값입니다.", "원본에는 글 입력이 없는데 앱에는 있습니다. 결정 1이 나와야 합칠 수 있습니다."],
 [("가", "형식, 그리고 원본과 사본의 다른 점", "주고받음", ["현우"]), ("", "규칙이 쓰는 자료 (기한, 요건, 단계)", "받음", ["이지"]), ("마", "사람 확인 지점, 장면 시험", "주고받음", ["태환"])],
 "랭그래프의 “멈추고 기다리기”. 왼쪽 위 상자에 까닭이 있습니다.", "흐름이 한 벌이고, 장면 셋의 누름 수가 고치기 전과 뒤로 적혀 있습니다.", "`이하은/분홍튤립/랭그래프`",
 '<div class="gray ln"><b>“멈추고 기다리기”를 넣지 않는 까닭</b> 이 기능에는 진행 상태를 서버에 저장하는 장치가 필요합니다. 우리는 사장님의 정보를 서버에 두지 않기로 했습니다. 그래서 브라우저가 사건표를 들고, 누를 때마다 한 번 돕니다.</div>')
person("성민", "랭그래프·랭체인 · 자료 쪽 흐름", "판결이 사건표가 되는 길의 주인입니다. 손으로 해 온 일(판결 정리, 뒤집힌 판결 찾기)을 흐름으로 만듭니다.",
 [("쟁점 라(영업보상 대상) 판결의 원문 대조 [바뀜]", "앱에 나오는 15줄부터 합니다. 결론을 가르는 칸을 원문과 맞춰 보고 이름과 날짜를 적습니다."), ("자료 쪽 흐름을 작게", "아래 그림의 다섯 걸음입니다. 사람 승인 단계에 “멈추고 기다리기”를 써 봅니다. 공개된 판결만 다룹니다."), ("랭체인은 견줘 보고 정하기", "같은 판결 10건으로 견주고, 차이가 없으면 지금 방식을 씁니다.")],
 "원문과 대조한 사람이 적힌 판결 수<br>쟁점 라 목표 10건", ["송성민 님 표는 74줄 모두 “사람 확인 전”이고, 차현우 님 파일에는 확인했다고 적혀 있습니다. **기준이 정해져야 셀 수 있습니다.**", "쟁점 라 15줄 가운데 재개발은 1줄, 도시환경정비가 1줄이고 둘 다 소유자 사건입니다.", "무허가 건물에 쓸 세입자 판결 후보 2건(2011누917, 2019구단74808)을 찾았습니다. 앱에는 아직 없습니다.", "앱의 “2년 안에 같은 장사” 안내(시행규칙 제46조 제4항)를 대조한 기록을 찾지 못했습니다. 함께 봐 주세요."],
 [("라", "사람이 확인한 사건표 파일. 파일이 원본, DB는 사본", "줌", ["성한"]), ("", "시험 질문 20개의 정답", "함께", ["효림"]), ("마", "자료 흐름의 시험", "줌", ["태환"])],
 "41칸 전부. 사업 종류, 권리, 상대방, 보상 단계, 쟁점, 결론, 원문 문장부터 합니다.", "쟁점 라에 원문과 대조한 판결이 10건 이상이고, 자료 흐름이 판결 한 건을 끝까지 처리합니다.", "`송성민/길잡이` 의 판례_정리표_마지막판결기준",
 '<div class="arr a5"><div><b>판결문 읽기</b>공개된 것만</div><div><b>칸 뽑기</b>AI</div><div><b>원문 문장 검사</b>코드</div><div><b>사람 승인</b>멈추고 기다리기</div><div><b>파일에 적기</b>이름과 날짜</div></div>')
bars = lambda r: "".join(f'<div class="br"><span>{a}</span><i style="width:{b*2.1}px"></i><b>{b}</b></div>' for a, b in r)
person("성한", "벡터 DB", "④ 찾기의 주인입니다. “어떤 방법으로 찾는 것이 나은가”를 숫자로 답합니다.",
 [("넘겨받기", "차현우 님이 만든 판례 벡터 DB를 1일차 오전에 같이 돌려 봅니다."), ("앱의 지금 방식 재기 [바뀜]", "기준선은 앱이 쓰는 “다툼 고르기 + 사건표 비교”입니다. 시험 질문으로 정답 판결이 몇 번째에 오는지 셉니다."), ("한 가지만 바꿔 다시 재기", "글자+뜻 찾기, 사건 카드(사건표의 세 칸을 묶은 글), 둘을 합친 것을 같은 질문으로 견줍니다.")],
 "정답 판결이 1위, 3위 안에 온 수", ["판결 101건을 모아 뒤집힌 12건을 빼고 **89건이 DB에** 있습니다. 벡터는 만들어 두었지만 앱은 쓰지 않습니다.", "글자+뜻 찾기는 연습 질문 12개에서 1위 6개, 3위 안 9개입니다. 판결 101건일 때 잰 값이고 **발표용으로 쓰면 안 됩니다.**", "앱이 지금 고르는 방식을 잰 기록은 찾지 못했습니다."],
 [("나", "벡터 DB를 넘겨받고, 찾기 함수의 이름과 형식을 줍니다", "주고받음", ["현우"]), ("라", "확인한 사건표 파일", "받음", ["성민"]), ("", "시험 질문 20개를 받고, 비교 숫자를 줍니다", "주고받음", ["효림"]), ("마", "찾기 시험 묶음", "줌", ["태환"])],
 "앱에 붙이는 일(차현우 님). 나아지지 않으면 안 붙여도 됩니다. 비교표가 검증 근거입니다.", "방법마다 숫자가 있는 비교표가 있고, 어느 것을 앱에 쓸지 팀이 정했습니다.", "`차현우/판례/벡터DB` 의 README",
 f'<div class="gray ms"><div><b>멘토가 미리 돌려 본 결과 (v1 그대로)</b><p>정답 판결이 1위에 온 질문의 수. 종류마다 77개. 다른 모델로 쟀고 질문도 AI가 썼습니다. 발표에는 성한 님이 잰 숫자를 씁니다.</p></div><div><small>짧은 말</small>{bars([("글자+뜻", 26), ("사건 카드", 47), ("둘을 합침", 42)])}</div><div><small>긴 말</small>{bars([("글자+뜻", 43), ("사건 카드", 44), ("둘을 합침", 54)])}</div></div>')
person("이지", "데이터", "판례가 아닌 모든 자료의 주인입니다. 동네, 업종, 정비구역 날짜, 법조문, 자료 이용 조건입니다.",
 [("앱과 잇기 [바뀜]", "표 27개를 모두 잇지 않습니다. 앱이 쓸 네 개부터 합니다. 공개용 키를 차현우 님에게 전하는 것이 첫 일입니다."), ("출처가 값을 따라가게 하기", "화면에 숫자가 나가면 그 옆에 출처와 기준 날짜가 보여야 합니다."), ("판결이 아닌 근거 모으기", "헌법재판소 결정, 법령해석, 보도를 한 표에 모읍니다. 보도는 제목, 한 줄 요약, 링크만 넣습니다.")],
 "출처 없이 화면에 나가는 값의 수<br>목표 0", ["표 27개, 66,551줄. 판례 표 7개는 지웠고, 판례는 판례 DB에서만 관리합니다.", "용어 20, 절차 16, 서류 5를 담은 **41줄은 읽기만 되게 열어 두었습니다.** 공개용 키로 직접 불러 보는 시험이 남았습니다.", "앱의 초등학생·어르신 수는 저장소 파일(`dong_people.json`)에 있습니다. 데이터 DB와 맞는지 확인해야 합니다."],
 [("다", "주소와 공개용 키, 표와 칸의 이름", "줌", ["현우"]), ("", "규칙이 쓰는 자료", "줌", ["하은"]), ("", "판결이 아닌 근거 자료", "받음", ["성민"])],
 "앱이 읽지 않는 표를 다듬는 일. 카드 매출은 부산시 확인 전에는 화면에 쓰지 않습니다.", "동네 화면과 용어 화면이 데이터 DB에서 읽고, 화면의 숫자마다 출처가 보입니다.", "`0. 팀공용/supabase` 의 README",
 table(["먼저 이을 표", "내용", "앱이 지금 읽는 것"], [["`app_items`", "앱에 보여 줄 용어·절차·서류 41줄", "`terms.json` `mixups.json` `checklist.json`"], ["`dongs`", "동네 62곳, 거리와 재개발 표시", "`dong_table.json`"], ["`industries`", "업종 25개와 신고·허가", "`industries.json`"], ["`dong_store_counts`", "동네별 점포 수 1,550줄", "`dong_table.json`"]], "dec", [25, 40, 35]) + '<div class="bar">관리자 키와 비밀번호는 누구에게도 주지 않습니다. <b>공개용 키만 전합니다.</b></div>')
person("태환", "시험과 검증", "모든 자리의 채점을 맡습니다. 만드는 사람과 채점하는 사람이 달라야 숫자를 믿을 수 있습니다.",
 [("지금 앱으로 도구를 다시 돌리기", "금지 표현 도구는 지금 앱의 글도 읽었습니다. 나머지는 앱의 새 형식에 맞춰야 합니다."), ("듣기의 숫자 [바뀜]", "종이 읽기, 한 줄 글 듣기, 한 줄 동네 찾기에서 칸을 맞게 뽑은 수와 지어낸 수를 셉니다."), ("3일차 15시 뒤의 전체 검사", "아래 세 가지를 셉니다. 목표는 모두 0건입니다.")],
 "지어낸 것, 놓친 것, 금지 표현의 수<br>목표 0", ["도구 다섯 가지(사례 형식, 추출 채점, 금지 표현, 원문 인용, 근거 밖 날짜·금액)가 있습니다. 자체 시험은 맥에서 65개 중 1개가 줄바꿈 차이로 실패합니다.", "문서 정답표 30줄은 전태환 님이 확인했습니다. 검수한 사람 칸은 아직 비어 있습니다.", "동네 찾기 문장 30건과 정답은 정효림 님 실험에 있어 시험 묶음으로 쓸 수 있습니다."],
 [("마", "앱이 낸 결과 파일의 형식", "받음", ["현우"]), ("마", "각 자리의 시험 묶음. 담당이 재고, 다시 돌려 확인", "받음", ["하은", "성민", "성한"]), ("", "시험 질문 20개를 받고, 채점 결과를 줍니다", "주고받음", ["효림"])],
 "앱을 직접 고치는 일. 고칠 것이 보이면 담당에게 알립니다.", "현황판의 숫자마다 태환 님이 다시 돌려 확인한 표시가 있습니다.", "`전태환/길잡이/tools` 의 README",
 '<div class="z3"><div><b>0</b>지어낸 조문 · 판결</div><div><b>0</b>놓친 긴급 신호</div><div><b>0</b>금지 표현<small>보상 금액, 승소 가능성</small></div></div><p class="sm">전체 검사의 목표입니다. 잰 결과가 아닙니다.</p>')

# 15 약속
P = [("가장 단순한 방법이 기준선입니다", "새 기술은 기준선을 이길 때만 넣습니다."), ("한 번에 한 가지만 바꿉니다", "같은 시험으로 앞뒤를 견줍니다."), ("숫자는 나쁘게 나와도 그대로 적습니다", "“재 보니 차이가 없었다”도 검증 근거입니다."), ("정답은 시험하기 전에 정합니다", ""), ("사장님 화면에는 사람이 확인한 판결만 나갑니다", "뒤집힌 판결은 쓰지 않습니다. “확인”의 뜻은 결정 6에서 정합니다."), ("사장님의 말과 사진은 서버에 남기지 않습니다", "AI로 보낼 때는 동의를 먼저 받습니다."), ("비밀번호와 키는 파일과 슬랙에 적지 않습니다", ""), ("막히면 기다리지 말고 조장에게 바로 말합니다", "")]
page(head("7 · 함께 지킬 것", "여덟 가지 약속") + '<div class="two pr">' + "".join(f'<div class="{"k" if i < 5 else ""}"><em>{i}</em><div><b>{a}</b><p>{b}</p></div></div>' for i, (a, b) in enumerate(P, 1)) + '</div><p class="sm">1~4는 재는 방법, 5~8은 사장님과 팀을 지키는 약속입니다.</p>'
'<div class="bar"><b>6번과 관련해 바로 볼 것</b> <span class="new">바뀜</span> 앱 README에는 Gemini <b>무료 등급 키</b>를 쓰고 공개 고시문과 가상 문서만 보낸다고 적혀 있습니다. 그런데 공개된 앱에서는 누구나 동의하고 글을 적어 보낼 수 있습니다. 결정 7이 나올 때까지 시험은 가상 내용으로만 합니다.</div>'
+ head("8 · 확인하지 못한 것", "v2를 쓰면서 직접 보지 못한 것").replace("<h1>", '<h2 class="h">').replace("</h1>", "</h2>") + '<ul class="un">' + "".join(f"<li>{t(x)}</li>" for x in [
 "공개된 앱에는 단추 답을 직접 보내 봤습니다. 화면의 모양과 실제 휴대폰, AI를 쓰는 기능은 보지 않았습니다.",
 "두 Supabase 안을 직접 보지 않았습니다. 표와 줄 수는 저장소의 기록입니다. 공개용 키가 전해졌는지도 모릅니다.",
 "판례 찾기와 동네 찾기의 점수는 각 담당의 문서에서 옮겼습니다. AI를 부르는 시험은 다시 돌리지 않았습니다.",
 "v1에 나온 **“대표 장면 가·나·다”의 뜻을 저장소에서 찾지 못했습니다.** 1일차에 멘토에게 물어 정합니다.",
 "v1이 시작할 곳으로 적은 `판례자료-조사.md`와 `판례검색-개선-제안.md`는 저장소에 없어 뺐습니다.",
 "김이지 님과 전태환 님이 지금 실제로 하고 있는 일은 확인하지 않았습니다."]) + '</ul><div class="dark"><p>자기 자리 안쪽은 자유롭게,</p><b>만나는 지점은 약속대로.</b></div>')

CSS = """@page{size:A4;margin:0}*{box-sizing:border-box;margin:0;padding:0}body{font:400 9.6pt/1.5 "Noto Sans KR","Apple SD Gothic Neo",sans-serif;color:#1d1f29;word-break:keep-all;-webkit-print-color-adjust:exact}
.p{width:210mm;height:297mm;padding:13mm 16mm 16mm;position:relative;overflow:hidden;break-after:page}.p>footer{position:absolute;left:16mm;right:16mm;bottom:7mm;border-top:1px solid #ddd;padding-top:2mm;display:flex;justify-content:space-between;color:#888c99;font-size:8pt}
h1{font-size:20pt;line-height:1.3;letter-spacing:-.02em}h2{font-size:13pt}h3{font-size:11pt;margin:3.2mm 0 1.6mm}.kick{color:#c94f7c;font-weight:700;font-size:8.5pt}.lead{color:#444857;font-size:10.5pt;margin:1mm 0 3mm}small,.sm{font-size:8pt;color:#666a78}.wine{color:#7d2248}code{font:8pt "D2Coding",Menlo,monospace;background:#f1f1f4;border-radius:3px;padding:0 3px}
.new{display:inline-block;background:#c94f7c;color:#fff;font-size:6.8pt;font-weight:700;border-radius:3px;padding:0 4px;line-height:1.6;vertical-align:1px}
.chip{display:inline-flex;align-items:center;gap:4px;border:1px solid;border-radius:20px;padding:0 7px;font-size:8.4pt;font-weight:700;white-space:nowrap}.chip i{width:6px;height:6px;border-radius:50%}.pt{display:inline-flex;width:17px;height:17px;border-radius:50%;background:#7d2248;color:#fff;align-items:center;justify-content:center;font-size:8pt;font-weight:700}
table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8.8pt;line-height:1.42}th{text-align:left;color:#555967;font-size:8.3pt;border-bottom:1.5px solid #444857;padding:1.2mm 1.5mm}td{border-bottom:1px solid #e3e3e8;padding:1.5mm;vertical-align:top}.chk td{padding:1.9mm 1.5mm}.cmp td{padding:2.5mm 1.5mm;font-size:9.4pt}.cmp td:first-child{font-weight:700}.cmp td:last-child{color:#7d2248}.who small{display:block}.who td{padding:1.15mm 1.5mm}.dec td{padding:1.05mm 1.5mm;font-size:8.3pt}.mid td:not(:first-child),.mid th:not(:first-child){text-align:center}.mid td{padding:1mm}i.eq,i.ne,i.q{font-style:normal;font-weight:800;color:#2f7d3c;font-size:11pt}i.ne{color:#c0392b}i.q{color:#888c99}
.two{display:grid;grid-template-columns:1fr 1fr;gap:3.5mm;margin:3mm 0}.t64{grid-template-columns:3fr 2fr}.t7{grid-template-columns:2.25fr 1fr;gap:6mm;margin:0}.gray,.now,.green,.dash{background:#f4f4f7;border-radius:8px;padding:3mm 4mm}.gray h3{margin-top:0}.note,.bar{background:#faf0f4;border-left:4px solid #c94f7c;padding:2.6mm 4mm;margin:3mm 0}
.pan{background:#f5f5f8;border-radius:10px;padding:4mm}.pan.pk{background:#faf0f4}.pan h4 small{font-weight:400;margin-left:4px}.w path{stroke:#7d2248;stroke-width:1.5}.w .d{stroke:#a9acb8;stroke-dasharray:3 3}.bx rect{fill:#fff;stroke-width:1.6;rx:6px}.bx text{text-anchor:middle;font-size:11px;font-weight:700}.bx .s{font-size:8.5px;font-weight:400;fill:#666a78}
.card{border:1px solid #c94f7c;border-radius:10px;padding:4mm 5mm;position:relative}.card em{position:absolute;right:5mm;top:1mm;font:800 24pt "Noto Sans KR";color:#edc8d6}.card ul,.now ul,.un{padding-left:4.5mm}.arr{display:grid;grid-template-columns:repeat(5,1fr);gap:0;margin:2mm 0 4mm}.arr div{background:#f1f1f4;padding:3mm 2mm 3mm 6mm;font-size:8.2pt;clip-path:polygon(0 0,92% 0,100% 50%,92% 100%,0 100%,8% 50%);min-height:15mm}.arr div:first-child{clip-path:polygon(0 0,92% 0,100% 50%,92% 100%,0 100%);padding-left:4mm}.arr b{display:block;font-size:9pt}.arr div:last-child{background:#c94f7c;color:#fff}.a5 div{min-height:11mm;padding-top:1.8mm;padding-bottom:1.8mm}.a5{margin:2mm 0 0}
.dark{background:#1d1f29;color:#fff;text-align:center;border-radius:10px;padding:5mm;margin-top:4mm}.dark p{color:#c8cad4}.dark b{font-size:16pt}
.flow{border:1px solid #e3c3cf;border-radius:10px;padding:3mm}.cap{font-size:8.5pt;color:#555967;margin-bottom:2mm}.cap span,.sheet span{border:1px dashed #1d1f29;border-radius:12px;padding:0 7px;margin-left:5px;font-size:8.3pt;color:#1d1f29}.st{display:grid;grid-template-columns:8mm 46mm 20mm 1fr;align-items:center;gap:2mm;border:1.2px solid;border-radius:7px;padding:1.8mm 2.5mm;margin-bottom:1.8mm}.st .no{font-size:15pt}.st p{font-size:8.2pt;color:#444857}.st .nw{color:#1d1f29;border-left:1px solid #0002;padding-left:3mm}.sheet{background:#faf0f4;border:1.5px solid #c94f7c;border-radius:7px;padding:2.5mm 3mm;font-size:8.8pt}.sheet b{color:#7d2248}.sheet span{border:1px solid #c94f7c;background:#fff;border-radius:5px}
.big{display:block;width:84%;margin:1mm auto 2mm}.bt{font-size:13px;font-weight:700}.bs{font-size:10px;fill:#555967}.mini{border:1px solid #ddd;border-radius:8px;padding:2mm}.mini svg{display:block;width:100%}.num{background:#1d1f29;color:#fff;border-radius:8px;padding:2.5mm 3.5mm;font-weight:700;margin-top:2mm;font-size:9.4pt}.num small{display:block;color:#edb6ca}
.mg{gap:3mm}.mt{border:1px solid #ddd;border-radius:10px;padding:3mm 4mm}.mt h2{font-size:12pt;margin-bottom:1mm}.mt .pt{width:22px;height:22px;font-size:9.5pt}dl{display:grid;grid-template-columns:17mm 1fr;gap:.8mm 1mm;margin-top:1.5mm;font-size:8.7pt;line-height:1.42}dt{color:#666a78;font-size:8pt}dt.wine{color:#7d2248;font-weight:700}
.tl{display:grid;grid-template-columns:.8fr 1.3fr 1.3fr 1.3fr .7fr .6fr;gap:1.5mm;margin:3mm 0}.tl div{border-radius:7px;padding:2.5mm 3mm;font-size:8.2pt;min-height:17mm}.tl b{display:block;font-size:10pt}.g{background:#f1f1f4}.a{background:#f5dfe8}.b{background:#edc6d5}.c{background:#e3a7bf}.tl small{color:#7d2248}.day{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm}.day>div{border-radius:10px;padding:3.5mm}.day h3{margin-top:0}.in{background:#fffb;border-radius:6px;padding:2mm;margin-top:2mm;font-size:8.6pt}.in b{display:block;color:#7d2248;font-size:8pt}.dd td{padding:1.7mm 1.5mm}
.ph{display:flex;gap:5mm;align-items:center;border-left:5px solid;border-radius:0 10px 10px 0;padding:2.5mm 6mm}.ph>span{width:14mm;height:14mm;border-radius:50%;color:#fff;font-weight:700;font-size:12pt;display:flex;align-items:center;justify-content:center}.ph p{line-height:1.3}.ph p b{font-size:19pt;margin-right:2mm}.ph small{font-weight:700;color:#1d1f29}.core{margin:2.5mm 0 0;font-size:10pt}.core b{color:#c94f7c;font-size:8.5pt;margin-right:4mm}.fo{display:flex;gap:3mm;margin-bottom:1.8mm}.fo>span{flex:none;width:6mm;height:6mm;border-radius:50%;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;font-size:8.5pt}.fo p{font-size:8.9pt;color:#444857;line-height:1.42}
.now{background:#fff;border:1.3px solid #c94f7c;margin:2.5mm 0;padding:2.2mm 4mm}.now h3{margin:0 0 .8mm}.now li{font-size:8.9pt;line-height:1.45}.pm td{padding:1mm 1mm;vertical-align:middle}.d3,.e3,.z3{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm;margin-top:2.5mm}.d3 div{border-radius:7px;padding:2mm 3mm;font-size:8.8pt;line-height:1.4}.d3 b,.e3 b{display:block;font-size:8pt;color:#7d2248}.d3 div:nth-child(1){background:#f5dfe8}.d3 div:nth-child(2){background:#edc6d5}.d3 div:nth-child(3){background:#e3a7bf}.e3>div{font-size:8.6pt;line-height:1.42;padding:2mm 3mm}.e3 .green{background:#e7f3e9}.e3 .dash{background:#fff;border:1px dashed #555967}.ln{font-size:8.8pt}.ms{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:3mm;font-size:8.4pt}.br{display:flex;align-items:center;gap:3px;font-size:7.8pt;line-height:1.5}.br span{width:13mm}.br i{height:7px;background:#3f7ad9;border-radius:2px}.z3 div{background:#e8e4f8;border-radius:8px;text-align:center;padding:2mm}.z3 b{display:block;font-size:18pt;color:#6a4fd6;line-height:1.2}.z3 small{display:block}
.pr>div{display:flex;gap:4mm;background:#f2f2f5;border-radius:9px;padding:3mm 4mm;min-height:17mm}.pr .k{background:#faf0f4}.pr em{font:800 18pt/1 "Noto Sans KR";color:#555967}.pr .k em{color:#c94f7c}.pr p{font-size:8.6pt;color:#555967}.h{margin-bottom:1mm}.un li{margin-bottom:.7mm}
.cover{background:#faf0f4;color:#7d2248}.cover>footer{display:none}.top,.cf{display:flex;justify-content:space-between;font-size:8.5pt}.cv{display:flex;justify-content:space-between;align-items:center;margin:48mm 10mm 40mm 0}.ck{font-size:14pt;font-weight:700;color:#c94f7c}.ct{font-size:56pt;font-weight:800;line-height:1.25;color:#1d1f29;letter-spacing:-.04em}.cs{font-size:18pt;color:#444857}.cs b{color:#7d2248}.cb{background:#fff;border-radius:14px;padding:7mm;color:#1d1f29}.cb h3{margin:0 0 1mm;font-size:13pt}.g4{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin-top:4mm}.g4 div{background:#faf0f4;border-radius:8px;padding:3mm;display:flex;gap:3mm;align-items:center;font-weight:700;font-size:8.8pt;line-height:1.35}.g4 div>b{font-size:18pt;color:#c94f7c}.g4 small{display:block;font-weight:400}.cf{border-top:1px solid #e3c3cf;margin-top:9mm;padding-top:3mm}"""
html = f'<!doctype html><html lang="ko"><meta charset="utf-8"><title>분홍튤립 다음 단계 기획서 v2</title><style>{CSS}</style><body>' + "".join(f'<section class="p {c}"><div class="body">{b}</div><footer><span>분홍튤립 다음 단계 기획서 v2 · 팀 확인 전</span><span>{i}</span></footer></section>' for i, (c, b) in enumerate(pages, 1)) + "</body></html>"
html = html.replace("왼쪽 위 상자에 까닭이 있습니다", "까닭은 위 상자에 있습니다")
pathlib.Path("기획서_v2.html").write_text(html, encoding="utf-8"); print(len(pages), "쪽")
