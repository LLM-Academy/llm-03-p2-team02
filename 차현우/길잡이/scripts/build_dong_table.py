"""상가정보(부산)로 data/dong_table.json을 만듭니다. 형식은 이성한 지시서 과제 2와 같습니다.

사용: python scripts/build_dong_table.py <부산 상가정보 CSV> <구역_지번 CSV>
원자료: https://www.data.go.kr/data/15083033/fileData.do (로그인 없이 받음, 이용허락범위 제한 없음)
"""
import csv, io, json, math, sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STORES_ASOF = "2026-09-30"
GUS = ["해운대구", "수영구", "동래구", "금정구", "기장군"]  # 해운대구와 경계가 맞닿은 구·군(행정동 경계 2026-10-01판으로 확인)


def rows(path):
    return list(csv.DictReader(io.open(path, encoding="utf-8-sig")))


def km(a, b):
    (la1, lo1), (la2, lo2) = [tuple(map(math.radians, p)) for p in (a, b)]
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371.0088 * 2 * math.asin(math.sqrt(h))


def center(rs):
    return tuple(sum(float(r[k]) for r in rs) / len(rs) for k in ("위도", "경도"))


def lot(r):
    return r["법정동명"], int(r["지번본번지"] or 0), int(r["지번부번지"] or 0)


stores = [r for r in rows(sys.argv[1]) if r["시군구명"] in GUS]
assert all(r["행정동코드"] and r["위도"] and r["경도"] for r in stores), "행정동이나 좌표가 빈 점포가 있습니다"
items = json.loads((ROOT / "data/industries.json").read_text(encoding="utf-8"))["items"]
subs = {i["small"] for i in items}

mids = defaultdict(set)
majors = {}
for r in stores:
    if r["상권업종소분류명"] in subs:
        mids[r["상권업종소분류명"]].add(r["상권업종중분류명"])
        majors[r["상권업종소분류명"]] = r["상권업종대분류명"]
assert set(mids) == subs, f"원자료에 없는 소분류: {subs - set(mids)}"
assert all(len(m) == 1 for m in mids.values()), f"중분류가 둘인 소분류: {mids}"
mid_of = {s: next(iter(m)) for s, m in mids.items()}

by_dong = defaultdict(list)
for r in stores:
    by_dong[r["행정동코드"]].append(r)

# 출발점: 구역 안 점포 좌표의 평균. 행정동은 같은 점포들이 상가정보에서 속한 동.
schools = json.loads((ROOT.parents[1] / "정효림/길잡이/학교자료/dong_schools.json").read_text(encoding="utf-8"))
# 방문인구(부산시 생활인구)는 이성한이 5개 구·군 62개 동을 받아 두었습니다. 없는 동은 비워 둡니다.
visits = json.loads((ROOT.parents[1] / "이성한/길잡이/out/dong_table.json").read_text(encoding="utf-8"))
visit_of = {d["dong_code"]: d["visit_pop"] for d in visits["dongs"]}
zone_csv = ROOT.parents[1] / "정효림/중동5구역_자료/중동5_구역안_점포목록_2026-09.csv"
zone = rows(zone_csv)
origin = center(zone)
addr = {r["지번주소"] for r in zone}
home = Counter(r["행정동코드"] for r in stores if r["지번주소"] in addr)
assert len(home) == 1, f"구역이 여러 행정동에 걸칩니다: {home}"
home_code = next(iter(home))

# 재개발 구역의 행정동: 대표 지번과 본번이 같은 점포의 동. 없으면 본번이 가장 가까운 점포 다섯 곳이 모두 같은 동일 때만 씁니다.
# 사람이 여러 동을 확인한 구역은 CSV의 행정동 칸(;로 나눔)을 그대로 씁니다. "미확인"이 섞이면 더 걸치는 동이 있을 수 있다는 뜻입니다.
redev = defaultdict(list)
unknown = defaultdict(list)
for z in rows(sys.argv[2]):
    if z["행정동"]:
        for name in z["행정동"].split(";"):
            if name == "미확인":
                unknown[z["구"]].append(z["구역"])
            else:
                code, = {r["행정동코드"] for r in stores if r["시군구명"] == z["구"] and r["행정동명"] == name}
                redev[code].append(z["구역"])
        continue
    found = None
    if z["지번"] != "미확인":
        main = int(z["지번"].split("-")[0])
        near = [r for r in stores if r["시군구명"] == z["구"] and r["법정동명"] == z["법정동"]]
        same = {r["행정동코드"] for r in near if lot(r)[1] == main}
        if not same:
            same = {r["행정동코드"] for r in sorted(near, key=lambda r: abs(lot(r)[1] - main))[:5]}
        if len(same) == 1:
            found = next(iter(same))
    print(z["구"], z["구역"], z["지번"], "->", by_dong[found][0]["행정동명"] if found else "미확인")
    (redev[found] if found else unknown[z["구"]]).append(z["구역"])

redev[home_code].append("중동5")  # 출발 동. 추천 후보가 아니라 비교표의 "지금 동네"에만 쓰입니다.

dongs = []
for code, rs in by_dong.items():
    lat, lng = center(rs)
    sub = Counter(r["상권업종소분류명"] for r in rs)
    mid = Counter(r["상권업종중분류명"] for r in rs)
    gu = rs[0]["시군구명"]
    dongs.append({
        "dong_code": code, "dong_name": rs[0]["행정동명"], "gu": gu,
        "lat": round(lat, 6), "lng": round(lng, 6), "dist_km": round(km(origin, (lat, lng)), 2),
        "total_stores": len(rs),
        "sub_counts": {s: sub[s] for s in sorted(subs)},
        "mid_counts": {m: mid[m] for m in sorted(set(mid_of.values()))},
        "visit_pop": visit_of.get(code),
        "schools": {"count": schools["dongs"][code]["total_count"], "students": schools["dongs"][code]["total_students"]},
        # 위치를 못 찾은 구역이 그 구에 있으면 "없음"이라고 말하지 않습니다.
        "redev_overlap": True if redev[code] else (None if unknown[gu] else False),
        "redev_names": redev[code],
    })
dongs.sort(key=lambda d: d["dist_km"])

table = {
    "meta": {
        "store_data_asof": STORES_ASOF, "visit_pop_asof": visits["meta"]["visit_pop_asof"], "school_year": schools["meta"]["year"], "school_radius_km": schools["meta"]["radius_km"], "target_gus": GUS,
        "origin": {"name": "중동5구역", "address": "부산 해운대구 중동 785-8 일원", "dong_code": home_code,
                   "dong_name": by_dong[home_code][0]["행정동명"], "lat": round(origin[0], 6), "lng": round(origin[1], 6),
                   "coord_source": f"{zone_csv.name} 점포 {len(zone)}곳 좌표의 평균"},
        "center_method": "그 동 점포 좌표의 평균",
        "redev_overlap_method": "구역의 대표 지번이 속한 행정동 수준의 어림입니다. 준공·이전고시·해제된 구역은 뺐습니다. "
                                f"행정동을 다 확인하지 못한 구역 {sum(map(len, unknown.values()))}곳: {', '.join(n for v in unknown.values() for n in v) or '없음'}",
        "categories": [{"sub_name": i["small"], "mid_name": mid_of[i["small"]], "major_name": majors[i["small"]]} for i in items],
        "generated_at": date.today().isoformat(),
    },
    "dongs": dongs,
}

for d in dongs:
    assert d["schools"]["students"] is not None, d["dong_name"]
    assert sum(d["sub_counts"].values()) <= d["total_stores"]
    for m, n in d["mid_counts"].items():
        assert n >= sum(c for s, c in d["sub_counts"].items() if mid_of[s] == m)
bansik = sum(d["sub_counts"]["백반/한정식"] for d in dongs if d["gu"] == "해운대구")
print("동", Counter(d["gu"] for d in dongs), "점포", len(stores), "해운대구 백반/한정식", bansik, "(기획안 1,049)")
print("가까운 동", [(d["dong_name"], d["dist_km"]) for d in dongs[:12]])
print("거리별 후보", {k: sum(d["dist_km"] <= k for d in dongs) - 1 for k in (2, 3, 5, 8)}, "출발", home)
(ROOT / "data/dong_table.json").write_text(json.dumps(table, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
