"""동네마다 1km 안 초등학생과 65세 이상 주민 수를 모아 data/dong_people.json을 만듭니다. 자료는 정효림 님이 모은 표입니다."""
import csv, json, pathlib

app = pathlib.Path(__file__).resolve().parent.parent
src = app.parent.parent / "정효림" / "분홍튤립"
codes = [d["dong_code"] for d in json.loads((app / "data/dong_table.json").read_text("utf8"))["dongs"]]
schools = json.loads((src / "학교자료/dong_schools.json").read_text("utf8"))
with open(src / "인구총조사/부산_행정동별_인구_요약_2025.csv", encoding="utf-8-sig") as f:
    old = {r["행정동코드"]: int(r["65세이상"]) for r in csv.DictReader(f)}
dongs = {c: {"kids": schools["dongs"][c]["elem_students"], "old": old[c]} for c in codes}
out = {"meta": {"kids": "한국교육학술정보원 학교알리미 2026년 공시, 동 중심에서 직선 1km 안 초등학생", "old": "KOSIS 인구총조사 2025-11-01, 65세 이상"}, "dongs": dongs}
(app / "data/dong_people.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", "utf8", newline="\n")
print(len(dongs), "개 동")
