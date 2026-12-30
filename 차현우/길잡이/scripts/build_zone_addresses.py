"""중동의 주소가 중동5구역 안인지 미리 계산해 data/zone_addresses.json을 만듭니다.

사용: python scripts/build_zone_addresses.py <부산 상가정보 CSV>   (필요: numpy opencv-python pyproj shapely)
경계는 2024-10-02 고시 도면의 붉은 선입니다. 도면 모서리 좌표는 옛 좌표계(EPSG:5176)일 때 점포 명단 92곳과 맞습니다.
"""
import csv, io, json, re, sys
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np
from pyproj import Transformer
from shapely.geometry import Point, Polygon

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT.parents[1] / "정효림/중동5구역_자료"
LEFT, RIGHT, TOP, BOTTOM = 191, 1987, 331, 2261  # 도면 안쪽 틀의 픽셀 위치
X0, X1, Y0, Y1 = 215484, 216098, 184658, 185318  # 틀 모서리에 적힌 좌표(m)
EDGE = 5  # 경계에서 이 거리(m) 안이면 안팎을 정하지 않습니다


def rows(path):
    return list(csv.DictReader(io.open(path, encoding="utf-8-sig")))


img = cv2.imdecode(np.fromfile(SRC / "중동5_구역경계_변경고시도면_2024-10-02.jpg", np.uint8), 1).astype(int)
red = ((img[..., 2] > 150) & (img[..., 1] < 120) & (img[..., 0] < 120)).astype(np.uint8)
# 점선 사이를 이어 닫힌 모양으로 만듭니다.
ring = cv2.morphologyEx(red, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (33, 33)))
line = max(cv2.findContours(ring, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0, :]
zone = Polygon([(X0 + (x - LEFT) * (X1 - X0) / (RIGHT - LEFT), Y1 - (y - TOP) * (Y1 - Y0) / (BOTTOM - TOP)) for x, y in line]).buffer(0)
assert 65_000 < zone.area < 76_000, zone.area

to_map = Transformer.from_crs(4326, 5176, always_xy=True).transform
listed = {r["지번주소"] for r in rows(SRC / "중동5_구역안_점포목록_2026-09.csv")}
key = lambda a: re.sub(r"\s", "", a.split("해운대구", 1)[1])
found = defaultdict(set)
for r in rows(sys.argv[1]):
    if r["시군구명"] != "해운대구" or r["법정동명"] != "중동":
        continue
    p = Point(*to_map(float(r["경도"]), float(r["위도"])))
    assert zone.contains(p) == (r["지번주소"] in listed), f"점포 명단과 다릅니다: {r['지번주소']}"
    side = "edge" if zone.exterior.distance(p) < EDGE else "in" if zone.contains(p) else "out"
    for a in (r["지번주소"], r["도로명주소"]):
        if a:
            found[key(a)].add(side)
found["중동785-8"].add("in")  # 고시의 대표 지번. 도면에서도 구역 안입니다.

sides = {s: sorted(a for a, v in found.items() if v == {s} or (s == "edge" and len(v) > 1)) for s in ("in", "edge", "out")}
nearby = defaultdict(list)
for z in rows(ROOT / "scripts/재개발구역_지번.csv"):
    if z["법정동"]:
        nearby[z["법정동"]].append(z["구역"])
out = {
    "note": "가게가 하나라도 등록된 주소만 있습니다. 여기에 없는 주소는 안팎을 말하지 않습니다.",
    "map": "부산광역시 고시 제2024-322호(2024-10-02) 지형도면",
    "stores_asof": "2026-09-30",
    "stage": {"name": "관리처분계획인가", "date": "2026-12-18", "notice": "해운대구 고시 제2026-164호", "noticed": "2026-12-23", "source": "https://www.eum.go.kr/web/gs/gv/gvGosiDet.jsp?seq=649912"},
    **sides,
    "nearby": dict(sorted(nearby.items())),
}
(ROOT / "data/zone_addresses.json").write_text(json.dumps(out, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
print("면적", round(zone.area), {k: len(v) for k, v in sides.items()}, "경계", sides["edge"], "\n법정동별 구역", dict(nearby))
