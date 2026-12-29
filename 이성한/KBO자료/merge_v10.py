"""선수DB v9(2026-11-16)에 12-29까지의 이적을 얹어 v10을 만든다. 원본은 읽기만 한다.
실행: python -I merge_v10.py "<KBO 자료 모음 폴더>/1_선수·팀 자료"
"""
import collections, csv, json, pathlib, sys

sys.stdout.reconfigure(encoding="utf-8")
SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parent
TEAM = {"SSG": "SSG 랜더스", "한화": "한화 이글스", "롯데": "롯데 자이언츠", "LG": "LG 트윈스", "KIA": "KIA 타이거즈",
        "삼성": "삼성 라이온즈", "두산": "두산 베어스", "키움": "키움 히어로즈", "NC": "NC 다이노스", "KT": "KT 위즈",
        "FREE": "FREE", "미계약": "FA 미계약", "떠남": "KBO 떠남"}
JKN = "https://news.jkn.co.kr/post/1184905"
FA = "https://many-information.com/kbo-fa-2027-22-players-tracker-hub-202612/"
DS = "https://www.news1.kr/sports/baseball/6393871"
TR = "https://www.news1.kr/sports/baseball/6393616"
UN = "https://www.news1.kr/sports/baseball/6399344"
SG = "https://www.segye.com/newsView/20261227507516"
DL = "https://www.dailian.co.kr/news/view/1732306/"
AQ = "http://www.civilreporter.co.kr/news/articleView.html?idxno=550045"
S100 = "https://www.segye.com/newsView/20261215515897"
KPS = "https://www.kpopstarz.co.kr/post/186117"
SPO = "https://www.spotvnews.co.kr/news/articleView.html?idxno=1024856"

# 이름, 11-16 구단, 12-29 구단, 변동, 날짜, 2027 계약, 출처
MOVES = [
 ("구자욱","삼성","SSG","FA 이적","","8년 최대 308억",JKN),
 ("홍창기","LG","KIA","FA 이적","","4년 최대 100억",JKN),
 ("김호령","KIA","키움","FA 이적","2026-12-20","4년 최대 55억",FA),
 ("박동원","LG","두산","FA 이적","2026-12-21","4년 최대 50억",DS),
 ("배정대","KT","두산","사인 앤드 트레이드","2026-12-21","3년 최대 14억",TR),
 ("박시후","SSG","삼성","보상선수(구자욱)","2026-12-11","",JKN),
 ("박민","KIA","LG","보상선수(홍창기)","2026-12-18","","https://v.daum.net/v/20261218140452242"),
 ("박지훈","두산","LG","보상선수(박동원)","2026-12-27","","https://www.starnewskorea.com/sports/2026/12/27/2026122714302735744"),
 ("김기연","두산","KT","트레이드(배정대)","2026-12-21","",TR),
 ("천현재","두산","KT","트레이드(배정대)","2026-12-21","",TR),
 ("함덕주","FREE","키움","자유계약 입단","2026-12-14","2년 최대 12억","https://www.starnewskorea.com/sports/2026/12/14/2026121410510999900"),
 ("김민식","FREE","LG","자유계약 입단","2026-11-26","","https://www.fnnews.com/news/202611261100046083"),
 ("원태인","삼성","삼성","FA 잔류","","4년 최대 195억",JKN),
 ("최지훈","SSG","SSG","FA 잔류","","4년 최대 67억",FA),
 ("양의지","두산","두산","FA 잔류","","2년 최대 55억",DS),
 ("정수빈","두산","두산","FA 잔류","","4년 최대 44억",DS),
 ("박상원","한화","한화","FA 잔류","","2+2년 최대 27억",FA),
 ("김태군","KIA","KIA","FA 잔류","","3년 25억",FA),
 ("김상수","KT","KT","FA 잔류","2026-12-14","2+1년 최대 18억",FA),
 ("문승원","SSG","SSG","FA 잔류","","2+1년 최대 15억",FA),
 ("전병우","삼성","삼성","FA 잔류","","4년 최대 14억",FA),
 ("오태곤","SSG","SSG","FA 잔류","","3년 11억",FA),
 ("전상현","KIA","KIA","재계약","","4년 최대 56억","https://fnnews.com/news/202612280056487649"),
] + [(n, t, "미계약", "FA 미계약", "", "", UN) for n, t in [("김민혁","KT"),("김민수","KT"),("한승혁","KT"),
     ("오윤석","KT"),("박치국","두산"),("최재훈","한화"),("권희동","NC")]] + [
 (n, t, t, "외국인 재계약", "", c, s) for n, t, c, s in [
  ("오스틴","LG","200만 달러",DL),("톨허스트","LG","",SG),("케네디","LG","",SG),("왕옌청","한화","30만 달러",KPS),
  ("아빌라","SSG","최대 2년 310만 달러","https://www.newspim.com/news/view/20261112001064"),
  ("후라도","삼성","170만 달러",SG),("디아즈","삼성","140만 달러",SG),("토다","NC","",SG),("힐리어드","KT","",SG),
  ("대니엘","KT","",SG),("레이예스","롯데","180만 달러",DL),("로드리게스","롯데","130만 달러",SPO),
  ("비슬리","롯데","110만 달러",SPO),("이이무라","롯데","",SG),("네일","KIA","180만 달러",SG),("올러","KIA","150만 달러",DL),
  ("카스트로","KIA","130만 달러",DL),("시라카와","KIA","",AQ),("타카다","두산","22만 달러",KPS),
  ("알칸타라","키움","100만 달러",KPS),("데이비슨","키움","110만 달러",KPS),("히우라","키움","80만 달러",KPS)]] + [
 ("왓슨","한화","한화","외국인 신규","2026-11-11","100만 달러","https://isplus.com/article/view/isp202611110107"),
 ("리차드슨","SSG","SSG","외국인 신규","2026-11-12","100만 달러","https://sports.khan.co.kr/article/202611121444003"),
 ("트리스탄","LG","LG","외국인 신규","","",DL)] + [
 (n, t, "떠남", "외국인 떠남", "", c, s) for n, t, c, s in [
  ("페덱","삼성","일본 지바 롯데로 이적",SG),("사토시","삼성","",SG),("라일리","NC","뉴욕 메츠로 이적",DL),
  ("테일러","NC","",DL),("블레인","NC","",DL),("로건","KT","",KPS),("잭로그","두산","",DL),("벤자민","두산","",DL),
  ("세베리노","두산","",DL),("가나쿠보","키움","",SG),("화이트","한화","",DL),("페라자","한화","",DL),("에레디아","SSG","",DL)]]
# 이름, 구단, 구분, 위치, 나이2027(출생 연도를 확인한 선수만), 날짜, 계약, 출처. P = 투수(보직 미정), OF = 외야수
NEW = [
 ("숄튼스","한화","외국인","P",33,"2026-11-22","87.5만 달러","https://www.fnnews.com/news/202611221055529143"),
 ("페어차일드","한화","외국인","CF",None,"2026-12-23","80만 달러","https://m.news.nate.com/view/20261223n15077"),
 ("하인즈","SSG","외국인","OF",None,"","87.8만 달러","https://www.spotvnews.co.kr/news/articleView.html?idxno=1023067"),
 ("이와시타","SSG","아시아쿼터","P",None,"","15만 달러","https://supple.kr/news/cmx15wfwf7kp2kwp8ep0f8ota"),
 ("마타","삼성","외국인","P",None,"2026-12-18","최대 90만 달러","https://www.news1.kr/sports/baseball/6391875"),
 ("오러클린","삼성","아시아쿼터","P",None,"","",AQ),
 ("알렉산더","NC","외국인","P",34,"2026-12-18","최대 90만 달러","https://sports.khan.co.kr/article/202612181512003/"),
 ("줄리엔","NC","외국인","1B",None,"2026-12-18","100만 달러","https://sports.khan.co.kr/article/202612181512003/"),
 ("우드포드","NC","외국인","P",31,"2026-12-28","최대 90만 달러","https://www.newspim.com/news/view/20261228000723"),
 ("로렌젠","KT","외국인","P",None,"2026-12-22","100만 달러",S100),
 ("소프","KT","아시아쿼터","P",None,"2026-12-03","최대 20만 달러","https://www.news1.kr/sports/baseball/6374645"),
 ("수아레즈","두산","외국인","P",None,"","100만 달러",S100),
 ("후쿠타니","키움","아시아쿼터","P",None,"","20만 달러",KPS)]

db = json.loads((SRC / "선수DB_v9_2026-11-16 시점.json").read_text(encoding="utf-8"))
P = db["선수"]
before = collections.Counter(p["구단"] for p in P)
for p in P:
    p.update({"구단_2026-11-16": p["구단"], "변동": "", "변동일": "", "계약2027": "", "변동출처": ""})
for n, a, b, kind, day, deal, src in MOVES:
    hit = [p for p in P if p["이름"] == n and p["구단_2026-11-16"] == TEAM[a]]
    assert len(hit) == 1, (n, a, len(hit))
    assert not hit[0]["변동"], n
    hit[0].update({"구단": TEAM[b], "변동": kind, "변동일": day, "계약2027": deal, "변동출처": src})
base = list(P[0])
for n, t, g, pos, age, day, deal, src in NEW:
    assert not [p for p in P if p["이름"] == n], n
    r = {k: None for k in base}
    r.update({"이름": n, "구단": TEAM[t], "위치": pos, "나이2027": age, "외국인": True, "구분": g, "기록": [], "구단_2026-11-16": "",
              "변동": g + " 신규", "변동일": day, "계약2027": deal, "변동출처": src, "출처": src})
    P.append(r)
for t in list(TEAM.values())[:10]:
    f = [p for p in P if p["구단"] == t and p["외국인"]]
    assert len(f) == (2 if t == TEAM["두산"] else 4), (t, [p["이름"] for p in f])

db["명단시점"] = "2026-12-29 (선수DB v9 2026-11-16 판에 이후 이적을 얹음)"
db["확인일"] = "2026-12-29"
db["v10 설명"] = ("연봉억·남은계약·종합·잠재력은 v9 값 그대로라 새 계약이 반영되지 않음. 새 계약은 계약2027 칸(기사 숫자 그대로). "
                "새 외국인의 능력치·연봉은 자료가 없어 null. 빈 칸은 확인하지 못한 값.")
(OUT / "선수DB_v10_2026-12-29 시점.json").write_text(json.dumps(db, ensure_ascii=False, indent=1), encoding="utf-8")
cols = ["이름","구단_2026-11-16","구단","위치","나이2027","외국인","구분","FA등급","변동","변동일","계약2027","변동출처","연봉억","출처"]
with open(OUT / "선수명단_v10_2026-12-29 시점.csv", "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, cols, extrasaction="ignore")
    w.writeheader()
    w.writerows(sorted(P, key=lambda p: list(TEAM.values()).index(p["구단"])))
after = collections.Counter(p["구단"] for p in P)
print("전체", len(P), "/ 변동", collections.Counter(p["변동"] for p in P if p["변동"]))
for t in TEAM.values():
    print(f"| {t} | {before[t]} | {after[t]} |")

# 사무국 허락 범위가 '친구들끼리만'이라 기록DB 새 판은 원본 폴더에만 저장한다(저장소에 넣지 않음).
if "--local-records" in sys.argv:
    rec = json.loads((SRC / "KBO 선수 기록DB_v2_2026-12-13.json").read_text(encoding="utf-8"))
    miss = []
    for r in rec["players"]:
        r["team_2026-12-29"] = r["team"]
    for n, a, b, kind, day, deal, src in MOVES:
        if a == b: continue
        hit = [r for r in rec["players"] if r["name"] == n and (r["team"] == TEAM[a] or a == "FREE")
               and (n != "박민" or r["pos"] == "내야수")]  # KIA에 동명이인이 있음
        if len(hit) != 1: miss.append((n, a, [r["team"] for r in rec["players"] if r["name"] == n])); continue
        hit[0]["team_2026-12-29"] = TEAM[b]; hit[0]["move"] = kind
    (SRC / "KBO 선수 기록DB_v3_2026-12-29.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    print("기록DB에서 한 명으로 정해지지 않아 안 바꾼 선수:", miss)
