"""팀원용 설명서를 guide.html로 만듭니다. 캡처는 guide/ 폴더에 있습니다. PDF는 브라우저에서 A4로 인쇄합니다."""
import pathlib

here = pathlib.Path(__file__).parent
img = lambda name, cls="": f'<img class="{cls}" src="guide/{name}.jpg" alt="">'


def table(head, rows, cls=""):
    th = "".join(f"<th>{h}</th>" for h in head)
    tr = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f'<table class="{cls}"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'


# ---------- 1. 한 장 요약 ----------
cover = f"""
<section class="page cover">
  <p class="kicker">2조 · 팀원용 설명서 (2026-12-30)</p>
  <h1>분홍튤립,<br><em>처음 보는 사람을 위한 안내</em></h1>
  <p class="lead">재개발을 몰라도 우리 프로젝트와 중간발표를 이해할 수 있게 정리했습니다.</p>
  <div class="box">
    <h3>한 문장으로</h3>
    <p class="big">부산 재개발 구역에서 <b>가게를 빌려</b> 장사하는 사장님이, 가게를 비우기 전에 <b>확인할 것을 챙기도록</b> 돕는 휴대폰 웹입니다.</p>
  </div>
  <div class="three">
    <div><h3>누구를</h3><p>해운대구 중동5구역에서 가게를 빌려 장사하는 소매점·음식점 사장님</p></div>
    <div><h3>무엇을</h3><p>기준 날짜, 보상에서 따지는 요건, 챙길 서류, 옮길 동네</p></div>
    <div class="no"><h3>하지 않는 것</h3><p>보상을 받을 수 있는지, 얼마인지는 말하지 않습니다.</p></div>
  </div>
  <h3>읽는 순서</h3>
  <ol class="toc">
    <li>재개발이란 (그림)</li><li>꼭 알아야 할 용어</li><li>문제와 해결 한눈에</li><li>앱 화면 설명</li><li>중간발표 자료 설명</li>
  </ol>
  <p class="note">법에 관한 설명은 팀이 쉬운 말로 옮긴 것이고 <b>사람 확인 전</b>입니다. 법률 상담이 아닙니다.</p>
</section>
"""

# ---------- 2. 재개발이란 ----------
stages = [
    ("주민공람", "구역으로 정하려는 계획을 주민에게 처음 보여 줌", "<b>이 공고일이 기준 날짜입니다.</b> 이보다 먼저 장사를 시작했는지를 봅니다.", "key"),
    ("정비구역 지정", "재개발할 땅의 범위가 정해짐", "흔히 기준일로 착각하지만 아닙니다.", ""),
    ("조합설립인가", "땅·건물 주인들의 조합을 구청이 허락함", "보상과 이주를 물어볼 곳이 생깁니다.", ""),
    ("사업시행계획인가", "어떻게 새로 지을지를 구청이 허락함", "고시 날짜를 적어 둡니다.", ""),
    ("관리처분계획인가", "새 건물을 누가 어떻게 나눠 받을지 정해 허락받음", "원칙적으로 건물을 쓸 수 없게 됩니다. <b>보상이 끝나지 않았으면 예외</b>입니다.", "key"),
    ("이주", "구역 안 사람들이 나감", "가게를 옮깁니다. 영업 재개를 준비합니다.", ""),
    ("철거·착공", "헐고 공사를 시작함", "", ""),
    ("준공", "새 건물이 완성됨", "", ""),
]
flow = "".join(f'<li class="{c}"><i>{k}</i><div><b>{n}</b><span>{w}</span></div><p>{me}</p></li>' for k, (n, w, me, c) in enumerate(stages, 1))
basics = f"""
<section class="page">
  <h2>1. 재개발이란</h2>
  <p>낡은 동네를 헐고 도로와 건물을 새로 짓는 사업입니다. 새로 짓기 전에 그 자리의 가게는 나가야 합니다.</p>
  <div class="who">
    <div><h3>건물 주인</h3><p>조합원으로 회의와 서류를 직접 받습니다.</p><span>대상 아님</span></div>
    <div><h3>집 세입자</h3><p>주거 지원은 따로 정한 규정을 봅니다.</p><span>대상 아님</span></div>
    <div class="hit"><h3>가게 세입자</h3><p>가게를 잃는데, 사업 결정에는 참여하지 않습니다.</p><span>우리 타겟</span></div>
  </div>
  <h3>재개발이 지나가는 8단계</h3>
  <ul class="stages"><li class="head"><i></i><div>단계</div><p>사장님에게 생기는 일</p></li>{flow}</ul>
</section>
"""

# ---------- 3. 용어 ----------
W = lambda *a: list(a)
terms = [
    ("사람과 단체", [
        W("조합", "구역의 땅·건물 주인들이 모여 사업을 맡는 단체", "발표 3장"),
        W("조합원", "보통 구역 안 땅·건물 주인. 사업의 결정에 참여", "발표 4장"),
        W("사업시행자", "재개발을 맡아 하는 곳. 보통 조합", "앱 결과"),
        W("상가 세입자", "가게 자리를 빌려 장사하는 사람", "우리 타겟"),
    ]),
    ("구역, 단계, 날짜", [
        W("정비구역", "재개발을 하기로 정한 땅의 범위", "앱 주소 확인"),
        W("주민공람 공고일", "구역을 정하기 전에 계획을 주민에게 보여 주겠다고 알린 날", "<b>기준 날짜</b>"),
        W("고시", "행정기관이 정한 것을 공식으로 널리 알림", "발표 6장"),
        W("사업시행계획인가", "재개발을 이렇게 하겠다는 계획을 구청이 허락함", "앱 단계"),
        W("관리처분계획", "새 건물을 누가 어떻게 나눠 받을지 등을 정한 계획", "앱 주의 화면"),
        W("이주·착공", "구역 사람들이 나가는 것, 공사를 시작하는 것", "발표 3·5장"),
    ]),
    ("보상", [
        W("영업손실 보상(영업보상)", "가게를 옮기거나 쉬게 되어 생긴 손해를 보상하는 것", "앱의 중심"),
        W("요건", "보상에서 따지는 조건 (시작한 때, 사업자등록, 신고·허가, 영업 장소, 계속 영업)", "앱 요건 점검"),
        W("입증 자료", "얼마나 장사했는지 보여 주는 서류 (매출, 세금, 신고증 등)", "앱 서류"),
        W("수용재결", "협의가 안 될 때 토지수용위원회가 보상과 넘겨줄 날을 정하는 절차", "앱 전체 보기"),
        W("이의신청", "행정기관의 결정에 동의하지 않는다고 다시 봐 달라고 하는 것", "앱 전체 보기"),
        W("명도(인도)", "가게를 비워서 넘겨주는 것", "공고문"),
    ]),
    ("서류 (앱이 챙기라고 하는 것)", [
        W("임대차계약서", "건물 주인에게 가게를 빌리며 보증금, 월세, 기간을 적은 계약서", "가게를 빌려 장사했다는 것과 언제부터였는지를 보여 줍니다.", "협의 전"),
        W("사업자등록증", "세무서에 사업을 한다고 등록하면 받는 증명서", "보상 요건 중 하나인 사업자등록을 확인합니다.", "협의 전"),
        W("영업신고증·허가증", "음식점 등 일부 업종이 구청에 신고하거나 허가받고 받는 증서. 사업자등록증과 다릅니다.", "신고·허가가 필요한 업종이면 갖추고 영업했는지를 봅니다.", "협의 전"),
        W("부가가치세 신고 자료", "세금을 신고한 매출 기록. 장사한 사실과 규모를 보여 줍니다.", "기준 날짜 전부터 계속 장사했다는 증거이고, 영업 규모를 보여 줍니다.", "협의 전"),
        W("건축물대장", "건물의 용도와 면적 등을 적은 공식 장부", "장사한 곳이 영업에 쓸 수 있는 건물인지 확인합니다.", "협의 전"),
        W("보상금 청구서", "보상금을 달라고 내는 서류", "보상금을 달라고 정식으로 신청합니다.", "청구 때"),
        W("신분증·통장 사본", "본인인지와 보상금을 받을 계좌를 확인하는 것", "받을 사람 본인인지 확인하고 돈을 보냅니다.", "청구 때"),
        W("인감증명서", "서류에 찍은 도장이 등록해 둔 본인 도장임을 확인해 주는 증명서", "보상 서류의 도장이 본인 것인지 확인합니다.", "청구 때"),
        W("주민등록 초본", "한 사람의 주소가 바뀐 기록 등을 담은 서류", "청구하는 사람의 인적 사항과 주소를 확인합니다.", "청구 때"),
        W("납세증명서(국세·지방세)", "밀린 세금이 없음을 보여 주는 증명서", "밀린 세금이 있는지 확인한 뒤 보상금을 지급하기 위해서입니다.", "청구 때"),
        W("임차인 소유물건 확인서", "가게의 물건·시설 중 세입자 것을 확인하는 서류. 조합 양식이 있는지 확인합니다.", "내가 설치한 시설·물건을 집주인 것과 구분합니다.", "청구 때"),
        W("공과금 정산 영수증", "전기·수도 요금을 다 냈다는 영수증", "남은 요금 없이 가게를 비웠다는 것을 보여 줍니다.", "비울 때"),
        W("이주 완료 확인", "가게를 비웠다는 확인", "가게를 실제로 비웠는지 확인합니다.", "비울 때"),
        W("사업자등록 정정신고", "주소 등 등록한 내용이 바뀌었다고 세무서에 알리는 것", "새 가게에서 장사를 이어 가려면 등록한 주소를 바꿔야 합니다.", "비울 때·이전 뒤"),
        W("폐업신고", "장사를 그만둔다고 알리는 것", "장사를 그만둔 뒤 세금 등이 계속 매겨지지 않게 합니다.", "그만둘 때"),
        W("영업신고 주소 변경", "신고한 영업장의 주소가 바뀌었다고 구청에 알리는 것", "새 주소에서 신고한 영업을 이어 가기 위해서입니다.", "이전 뒤"),
    ]),
    ("우리 앱에서 쓰는 말", [
        W("AI", "올린 문서에서 구역 이름, 날짜, 단계를 찾아 읽는 역할. 동의했을 때만 외부 AI를 씁니다.", "문서 읽기"),
        W("규칙", "법 조문을 바탕으로 팀이 정해 둔 판단 순서. AI가 아닙니다.", "요건 점검"),
        W("맞을 수 있음 / 확인 필요", "보상 확정이 아니라, 요건 하나를 살펴본 표시", "결과"),
        W("가상 문서", "연습용으로 팀이 만든, 실제가 아닌 문서", "시연"),
    ]),
]
def term_table(g, rows):
    docs = len(rows[0]) == 4  # 서류는 '왜 필요한가' 칸이 더 있습니다
    head = ["용어", "쉬운 뜻", "왜 필요한가", "필요한 때"] if docs else ["용어", "쉬운 뜻", "어디에 나오나"]
    return f"<h3>{g}</h3>" + table(head, [[f"<b>{r[0]}</b>", *r[1:]] for r in rows], "terms docs" if docs else "terms")


terms_html = "".join(term_table(g, rows) for g, rows in terms)
glossary = f'<section class="page"><h2>2. 꼭 알아야 할 용어</h2>{terms_html}<p class="note">서류 목록은 초안이고, "왜 필요한가"는 일반적인 이유를 쉽게 적은 것이라 <b>사람 확인 전</b>입니다. 조합 안내문과 맞춰 보세요.</p></section>'

# ---------- 4. 문제와 해결 ----------
pairs = [
    ("① 날짜", "보상 기준이 되는 날짜가 있는지도 모름", "왜 중요한지 알려 주고, 중동5는 날짜와 출처를 보여 줌", "발표 6장", "date"),
    ("② 서류", "뒤늦게 찾다가 증명하지 못함", "서류를 한 장씩 확인하고, 조합에 보낼 요청 글을 줌", "발표 7장", "docs"),
    ("③ 안내", "법 이름만 가득한 공고문", "사진을 올리면 날짜·단계를 찾아 원문 문장과 함께 보여 줌", "발표 8장", "method"),
    ("④ 옮길 곳", "어디로 갈지 발품으로 찾음", "업종과 거리에 맞는 동네 3곳과 이유를 보여 줌", "발표 9장", "ranks"),
]
pair_html = "".join(f'<div class="pair"><div class="k">{k}<small>{s}</small></div><div class="before">{a}</div><div class="arrow">→</div><div class="after">{b}</div>{img(shot, "mini")}</div>' for k, a, b, s, shot in pairs)
overview = f"""
<section class="page">
  <h2>3. 문제와 해결 한눈에</h2>
  <p>발표 6-9장의 문제 네 개가 11장에서 해결과 하나씩 짝을 이루고, 그 해결이 앱 화면이 됩니다.</p>
  <div class="pairs"><div class="pair head"><div></div><div>지금 겪는 문제</div><div></div><div>분홍튤립</div><div>앱 화면</div></div>{pair_html}</div>
  <h3>앱 사용 흐름</h3>
  <div class="chain"><span>주소로 구역 확인</span><span>문서 읽고 확인</span><span>가게 질문</span><span>답 확인</span><span>할 일</span><span>서류</span><span>요건 점검</span><span>옮길 동네</span></div>
  <h3>누가 무엇을 하나</h3>
  <div class="three">
    <div><h3>AI</h3><p>문서에서 값을 찾아 원문 문장과 함께 보여 줍니다.</p></div>
    <div><h3>정해 둔 규칙</h3><p>요건을 점검하고, 공공데이터로 동네 순서를 계산합니다.</p></div>
    <div><h3>사장님</h3><p>AI가 찾은 값을 보고 맞는지 정합니다.</p></div>
  </div>
  <p class="note"><b>아직 없는 것:</b> 말로 물으면 AI가 되묻고 동네를 찾아 주는 기능. "물어보기"는 AI가 답하지 않고 상담처를 안내합니다.</p>
</section>
"""

# ---------- 5. 앱 화면 ----------
screens = [
    ("시작과 구역 확인", [
        ("start", "첫 화면", "누구를 위한 도구인지와 하지 않는 일을 먼저 말합니다.", "처음부터 금액을 기대하지 않게 합니다."),
        ("addr", "가게 주소", "주소를 검색하거나 직접 적습니다. 건너뛸 수 있습니다.", "구역 안인지가 모든 안내의 출발점입니다. 주소는 저장하지 않습니다."),
        ("zone", "구역 확인 결과", "고시 도면으로 중동5구역 안인지 알려 줍니다. (실제 중동5 주소 예시)", "모르는 주소는 짐작하지 않고 '확인하지 못했어요'라고 합니다."),
        ("project", "사업 종류", "주소로 정해지지 않았을 때만 묻습니다.", "재개발이 아니면 기준이 달라 점검하면 안 됩니다."),
        ("stop", "점검 멈춤", "재개발이 아니거나 가게 주인이면 이유와 물어볼 곳을 보여 줍니다.", "틀린 안내를 하는 것보다 멈추는 것이 안전합니다."),
    ]),
    ("받은 종이 읽기 (여기부터 '가상1구역' 연습 화면)", [
        ("paper", "종이 올리기", "고시문이나 안내문을 찍거나 고릅니다. 없으면 직접 적습니다.", "어려운 문서를 사장님이 직접 해석하지 않게 합니다."),
        ("method", "읽는 방법", "휴대폰 안에서만 읽을지, AI로 읽을지 고릅니다.", "개인정보가 있는 문서가 밖으로 나가지 않게 합니다. 기본은 휴대폰입니다."),
        ("date", "날짜 확인", "찾은 공람 공고일을 원문 문장과 함께 보여 주고 확인받습니다. (가상 날짜)", "이 날짜가 틀리면 점검이 모두 틀립니다. 사람이 승인해야 넘어갑니다."),
        ("zonename", "구역 이름", "문서에서 찾은 이름을 확인합니다.", "다른 구역 문서를 섞지 않게 합니다."),
        ("stage", "지금 단계", "8단계 중 어디인지 고릅니다.", "단계에 따라 지금 할 일이 달라집니다."),
    ]),
    ("가게에 대한 질문 (한 화면에 하나씩)", [
        ("tenure", "빌린 가게인가", "빌렸는지, 내 가게인지 고릅니다.", "우리는 빌린 가게만 점검합니다."),
        ("industry", "업종", "가장 가까운 업종을 고릅니다.", "신고가 필요한 업종인지와 동네 추천에 씁니다."),
        ("startdate", "시작한 날", "내 이름으로 장사를 시작한 날을 적습니다. 모르면 '몰라요'.", "기준 날짜보다 앞인지 비교합니다. 날짜를 지어내지 않습니다."),
        ("permit", "신고·허가", "신고증이나 허가증이 있는지 고릅니다.", "신고 없이 한 영업은 기준이 다를 수 있습니다."),
        ("use", "건물 용도", "건축물대장에 적힌 용도를 고릅니다.", "적법한 장소의 영업인지 살핍니다."),
        ("answers", "답 확인", "답한 것을 한 장으로 보여 주고 고칠 수 있습니다.", "틀린 답으로 결과가 나가지 않게 합니다."),
    ]),
    ("할 일과 서류", [
        ("warn", "먼저 주의", "관리처분 뒤 단계이면 '비우기 전에 확인'을 띄웁니다.", "가장 되돌리기 어려운 실수를 막습니다."),
        ("todo", "지금 할 일", "할 일을 하나씩 보여 줍니다.", "한꺼번에 보여 주면 무엇부터 할지 모릅니다."),
        ("asks", "물어볼 말", "확인이 필요한 항목을 조합에 물어볼 문장으로 만들어 줍니다. 복사할 수 있습니다.", "용어를 몰라도 물어볼 수 있게 합니다."),
        ("docs", "서류 한 장씩", "있어요 / 없어요를 누릅니다.", "빠진 서류를 미리 알게 합니다. 목록은 초안입니다."),
        ("overview", "서류 모아 보기", "챙긴 것과 남은 것을 봅니다.", "다음에 할 일이 분명해집니다."),
    ]),
    ("보상 요건", [
        ("verdicts", "요건 점검", "다섯 가지 요건을 '맞을 수 있음 / 확인 필요' 등으로 보여 줍니다.", "보상을 확정하지 않고, 무엇을 더 확인할지 알려 줍니다."),
        ("verdict", "요건 하나 자세히", "준비할 것, 물어볼 말, 근거 조문을 보여 줍니다.", "왜 그렇게 나왔는지 확인할 수 있어야 믿을 수 있습니다."),
        ("report", "전체 보기", "답, 할 일, 고시문 설명, 상담처를 한 페이지에 모아 인쇄합니다.", "상담하러 갈 때 들고 갈 수 있습니다."),
        ("ask", "물어보기", "질문을 적으면 어디에 물어볼지 안내합니다. 금액은 답하지 않습니다.", "모르는 것을 AI가 지어내지 않게 합니다."),
    ]),
    ("옮길 동네 찾기", [
        ("find", "조건 고르기", "업종, 거리, 가장 중요한 것을 고릅니다.", "가게마다 중요한 조건이 다릅니다."),
        ("problem", "재개발 구역 발견", "추천한 동네에 재개발 구역이 있으면 알립니다. (있을 때만)", "옮긴 곳에서 또 나가는 일을 막습니다."),
        ("ranks", "동네 순서", "조건에 가까운 동네 세 곳을 보여 줍니다.", "한 곳을 정해 주지 않고 비교할 거리를 줍니다."),
        ("compare", "나란히 비교", "점포 수, 학생, 방문인구를 표로 비교합니다.", "숫자를 보고 직접 고릅니다."),
        ("listing", "매물 보기", "예산을 적으면 네이버부동산에서 맞출 조건을 알려 줍니다.", "임대료 자료는 우리가 갖지 않고 연결만 합니다."),
    ]),
]
app_html = ""
for title, items in screens:
    cards = "".join(f'<div class="screen">{img(k)}<div><h3>{n}</h3><p><b>하는 일</b> {do}</p><p class="why"><b>왜</b> {why}</p></div></div>' for k, n, do, why in items)
    app_html += f'<h3 class="group">{title}</h3><div class="screens">{cards}</div>'
app = f'<section class="page"><h2>4. 앱 화면 설명</h2>{app_html}</section>'

# ---------- 6. 발표 ----------
slides = [
    (1, "도입", "표지", "가게가 옮겨도 장사가 이어지게 하자는 한 줄 목표.", "첫 장에서 누구를 돕는지 말해 청중의 눈높이를 맞춥니다.", ""),
    (2, "도입", "목차", "문제정의 → 해결 → 앱 설명 → 시연 → 마무리.", "문제정의를 가장 길게 쓴다는 것을 색으로 표시했습니다.", ""),
    (3, "문제정의", "재개발이란", "동네를 헐고 새로 짓기 전에 누군가는 가게를 비웁니다.", "청중이 재개발을 모른다고 보고, 용어보다 그림 세 장으로 먼저 이해시킵니다.", ""),
    (4, "문제정의", "타겟", "건물 주인, 집 세입자, 가게 세입자 중 우리가 돕는 사람.", "범위를 좁혀야 문제가 선명해집니다. 재건축과 주거 지원은 다루지 않습니다.", ""),
    (5, "문제정의", "왜 부산인가", "착공 전 114/175곳, 조합설립부터 착공까지 12.8년, 10년 넘게 착공 못 하는 비율 69%.", "한 동네의 일이 아니라는 것을 숫자로 보여 줍니다.", "부산시 정비사업 통합홈페이지 자료를 팀이 집계(2026). 기간과 비율은 부산 정비사업 351곳 분석. <b>팀 자료에는 122/215곳이라는 다른 집계도 있어 하나로 정해야 합니다.</b>"),
    (6, "문제정의", "문제 ① 날짜", "기준 날짜는 공람 공고일이며 하루 차이로 결과가 달라질 수 있습니다.", "추상적인 말 대신 중동5의 실제 날짜로 보여 줍니다.", "해운대구 공고 제2021-1162호, 도시정비법 시행령 제54조, 팀 집계. 요건 하나를 설명한 것이며 보상 여부는 다른 요건도 함께 봅니다."),
    (7, "문제정의", "문제 ② 서류", "증명하지 못하면 최소 금액만 받을 수 있습니다.", "금액과 당사자의 말로 '서류가 돈이 된다'를 체감시킵니다.", "한국일보 2014-10-20 보도. 당사자 사이에 다툼이 있던 사안이며 팀이 결과를 확인하지 않았습니다."),
    (8, "문제정의", "문제 ③ 안내", "알려 주긴 하지만 알아듣기 어렵습니다.", "공고문 모양을 그대로 보여 주어 청중이 직접 어려움을 느끼게 합니다.", "중동5 조합 보상계획 열람공고(2026-10-07, 10-21), 해운대구 고시문. 팀이 원문 확인. 화면의 공고문은 표현 일부를 옮겨 구성한 것입니다."),
    (9, "문제정의", "문제 ④ 옮길 곳", "돌아올 자리도 갈 자리도 막막합니다.", "보상 뒤에도 문제가 끝나지 않는다는 것을 보여 줍니다.", "해운대구 고시 제2026-164호, 프레시안 2026-11-27. 뒤의 두 사례는 <b>서울</b> 사례입니다."),
    (10, "문제정의", "한 문장으로", "언제, 무엇, 어디를 모른 채 비워야 합니다.", "네 문제를 한 번 묶어 기억에 남긴 뒤 해결로 넘어갑니다.", ""),
    (11, "해결", "전과 후", "문제 네 개가 '지금 할 일'로 바뀝니다.", "문제와 해결을 같은 순서로 1대1 배치해 차이가 바로 보이게 했습니다.", "보상 대상인지, 금액이 얼마인지는 알려 드리지 않는다고 함께 말합니다."),
    (12, "앱 설명", "흐름", "구역 → 문서 → 질문 → 점검 → 동네의 다섯 화면.", "시연 전에 전체 길을 먼저 보여 줍니다.", "화면의 가게와 문서는 시연용 가상 정보입니다."),
    (13, "앱 설명", "AI의 역할", "AI는 읽고, 규칙이 따지고, 사장님이 정합니다.", "AI가 무엇을 하고 무엇을 하지 않는지 분명히 해 신뢰를 얻습니다.", "점검과 동네 계산은 AI가 아닙니다."),
    (14, "시연", "시연", "가상의 카페 사장님으로 앱을 직접 봅니다.", "말보다 화면이 빠릅니다. 앱이 안 켜지면 '화면 넘기기'로 진행합니다.", "연습 문서는 미리 적어 둔 값이므로 'AI가 방금 읽었다'고 말하면 안 됩니다."),
    (15, "마무리", "되는 것과 남은 것", "지금 되는 것, 아직 아닌 것, 다음 계획.", "한계를 먼저 말해야 질문에 흔들리지 않습니다.", "사용자 인터뷰와 AI 정확도 확인은 아직입니다."),
    (16, "마무리", "감사", "목표 한 줄을 다시 말하고 끝냅니다.", "처음 문장으로 돌아와 기억에 남깁니다.", ""),
]
cards = "".join(
    f'<div class="slide">{img(f"s{n}")}<div class="cols"><div><h3><i>{n}</i> {title}<small>{part}</small></h3><p><b>말하는 것</b> {say}</p></div>'
    f'<div><p><b>왜 이렇게</b> {why}</p>' + (f'<p class="src"><b>출처·주의</b> {src}</p>' if src else "") + "</div></div></div>"
    for n, part, title, say, why, src in slides)
deck = f"""
<section class="page">
  <h2>5. 중간발표 자료 설명</h2>
  <p><b>구성의 기준:</b> 청중은 재개발을 모릅니다. 그래서 용어 풀이를 화면 아래에 두고, 문제정의(3-10장)를 가장 길게 잡아 "정말 문제구나"를 먼저 느끼게 한 뒤, 11장에서 전과 후를 대비시킵니다.</p>
  {cards}
</section>
"""

CSS = """
@page { size: A4; margin: 14mm 13mm 16mm; }
:root { --paper:#f4f1e7; --sheet:#fffdf4; --ink:#21494b; --muted:#56645a; --green:#305c51; --wash:#e0e7d3; --rose:#96566c; --line:#c9d0bd; }
* { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 11pt/1.55 "Noto Sans KR","Malgun Gothic",sans-serif; color: var(--ink); word-break: keep-all; }
.page { break-before: page; } .page:first-child { break-before: auto; }
h1 { font: 400 34pt/1.3 "Noto Serif KR","Batang",serif; margin: 6pt 0 12pt; } h1 em { font-style: normal; color: var(--rose); }
h2 { font: 400 21pt/1.3 "Noto Serif KR","Batang",serif; border-bottom: 2pt solid var(--rose); padding-bottom: 5pt; margin-bottom: 9pt; }
h3 { font-size: 12pt; margin: 9pt 0 4pt; break-after: avoid; }
p { margin: 3pt 0; }
.kicker { color: var(--rose); font-weight: 700; } .lead { font-size: 13pt; }
.box { background: var(--wash); border-radius: 6pt; padding: 10pt 14pt; margin: 14pt 0; } .box .big { font-size: 15pt; line-height: 1.6; }
.three, .who { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 7pt; margin: 6pt 0 10pt; }
.three > div, .who > div { border: 1pt solid var(--line); background: var(--sheet); border-radius: 6pt; padding: 8pt 10pt; } .three h3, .who h3 { margin-top: 0; }
.three .no { border-color: var(--rose); background: #f6e7ea; }
.who span { display: inline-block; margin-top: 5pt; font-size: 9pt; color: var(--muted); } .who .hit { border: 2pt solid var(--rose); } .who .hit span { color: var(--rose); font-weight: 700; }
.toc { padding-left: 18pt; font-size: 12pt; }
.note { border: 1pt dashed var(--ink); border-radius: 6pt; padding: 7pt 10pt; margin-top: 12pt; font-size: 10pt; }
.stages { list-style: none; } .stages li { display: grid; grid-template-columns: 22pt 165pt 1fr; gap: 9pt; align-items: center; border-bottom: 1pt solid var(--line); padding: 6pt 4pt; break-inside: avoid; }
.stages i { font-style: normal; width: 18pt; height: 18pt; border-radius: 50%; background: var(--wash); text-align: center; line-height: 18pt; font-weight: 700; font-size: 9pt; }
.stages div b { display: block; } .stages div span { font-size: 9.5pt; color: var(--muted); display: block; line-height: 1.4; }
.stages p { font-size: 10pt; } .stages .key { background: #f6e7ea; } .stages .key i { background: var(--rose); color: #fff; } .stages .head { font-size: 9pt; color: var(--muted); } .stages .head i { background: none; }
table { width: 100%; border-collapse: collapse; font-size: 10pt; } th { text-align: left; color: var(--muted); font-weight: 400; border-bottom: 1pt solid var(--ink); padding: 3pt 5pt; }
td { border-bottom: 1pt solid var(--line); padding: 4pt 5pt; vertical-align: top; } tr { break-inside: avoid; }
.terms { font-size: 9.5pt; line-height: 1.4; } .terms td { padding: 2.5pt 5pt; } .terms thead { display: none; }
.terms td:first-child, .terms th:first-child { width: 27%; } .terms td:last-child, .terms th:last-child { width: 18%; }
.docs thead { display: table-header-group; }
.docs td:first-child, .docs th:first-child { width: 21%; } .docs td:nth-child(2) { width: 34%; } .docs td:nth-child(3) { width: 33%; } .docs td:last-child, .docs th:last-child { width: 12%; }
.pair { display: grid; grid-template-columns: 58pt 1fr 14pt 1.2fr 66pt; gap: 6pt; align-items: center; margin-bottom: 6pt; break-inside: avoid; }
.pair.head { font-size: 9pt; color: var(--muted); margin-bottom: 3pt; }
.pair .k { font-weight: 700; } .pair .k small { display: block; font-weight: 400; color: var(--muted); font-size: 9pt; }
.before { background: #e8e4d8; padding: 7pt 8pt; border-radius: 5pt; font-size: 10pt; } .after { background: var(--green); color: #fff; padding: 7pt 8pt; border-radius: 5pt; font-size: 10pt; } .arrow { color: var(--rose); font-weight: 700; }
.mini { width: 66pt; height: 92pt; object-fit: cover; object-position: top; border: 2pt solid var(--ink); border-radius: 6pt; }
.chain { display: flex; flex-wrap: wrap; gap: 5pt; margin: 4pt 0; } .chain span { background: var(--wash); border-radius: 99pt; padding: 3pt 10pt; font-size: 10pt; } .chain span:not(:last-child)::after { content: " →"; color: var(--rose); }
.group { background: var(--wash); padding: 4pt 9pt; border-radius: 4pt; margin-bottom: 7pt; }
.screens { display: grid; grid-template-columns: 1fr 1fr; gap: 8pt; }
.screen { display: grid; grid-template-columns: 105pt 1fr; gap: 8pt; break-inside: avoid; border-bottom: 1pt solid var(--line); padding-bottom: 8pt; }
.screen img { width: 105pt; border: 2.5pt solid var(--ink); border-radius: 9pt; display: block; }
.screen h3 { margin-top: 0; } .screen p { font-size: 9.5pt; line-height: 1.5; } .screen p b { display: block; color: var(--rose); font-size: 8.5pt; }
.slide { break-inside: avoid; margin: 8pt 0 12pt; } .slide img { width: 100%; max-height: 82mm; object-fit: contain; object-position: left; display: block; }
.slide img { width: 146mm; border: 1pt solid var(--line); } .cols { display: grid; grid-template-columns: 1fr 1.25fr; gap: 10pt; margin-top: 3pt; font-size: 9.5pt; line-height: 1.5; }
.cols h3 { margin: 0 0 2pt; } .cols h3 i { font-style: normal; color: var(--rose); margin-right: 4pt; } .cols h3 small { font-weight: 400; color: var(--muted); margin-left: 6pt; }
.cols b { color: var(--rose); } .src { color: var(--muted); }
"""

html = f'<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>분홍튤립 팀원용 설명서</title><style>{CSS}</style></head><body>{cover}{basics}{glossary}{overview}{app}{deck}</body></html>'
(here / "guide.html").write_text(html, encoding="utf-8")
print(here / "guide.html")
