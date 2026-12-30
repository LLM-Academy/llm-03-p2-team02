"""시험용 가상 문서(시험/문서/가상/)를 만든다. 문서에 적힌 구역과 날짜는 모두 지어낸 것이다.
사용: uv run --no-project --with pymupdf --with pillow python make_docs.py
내용을 바꾸면 이어서 make_pages.py로 쪽별글도 다시 만든다. 글꼴은 PyMuPDF에 든 Droid Sans Fallback(Apache 2.0)이다.
"""
import io
from pathlib import Path

import pymupdf
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "시험/문서/가상"
MARK = "가상 문서(시험용). 실제 구역·조합과 관계없음"
NOTICE = "정비구역 지정을 위한 주민공람 공고일: 2024년 3월 15일"
DESIGNATED = "정비구역 지정 고시일: 2024년 9월 12일"
UNION = "조합설립인가일: 2025년 4월 10일"
PAPERS = ["영업 사실을 보여 줄 자료와 임대차계약서를 미리 챙겨 두세요.", "일정과 서류는 조합 사무실에 문의하세요."]


def first(zone, kind, stage):
    return [f"{zone} {kind} 안내문", "", f"구역의 명칭: {zone}", f"사업 종류: {kind}", f"현재 사업 단계: {stage}", "", "주요 날짜는 다음 쪽에 있습니다."]


# 문서마다 쪽별 글. 날짜는 공람 공고일 < 지정 고시일 < 인가일 순서를 지킨다.
DOCS = {
    "V01_가상1구역_기준일있음": [first("가상1구역", "재개발사업", "조합설립인가"), ["주요 날짜", "", NOTICE, DESIGNATED, UNION, "", *PAPERS]],
    "V02_가상1구역_사업시행계획인가": [first("가상1구역", "재개발사업", "사업시행계획인가"), ["주요 날짜", "", NOTICE, DESIGNATED, UNION, "사업시행계획인가 고시일: 2026년 5월 20일", "", *PAPERS]],
    "V03_가상1구역_지정일만": [first("가상1구역", "재개발사업", "조합설립인가"), ["주요 날짜", "", DESIGNATED, UNION, "", *PAPERS]],
    "V04_가상1구역_다른기준일": [first("가상1구역", "재개발사업", "조합설립인가"), ["주요 날짜", "", NOTICE.replace("3월 15일", "4월 12일"), DESIGNATED, UNION, "", *PAPERS]],
    "V05_가상2구역_재건축": [first("가상2구역", "재건축사업", "조합설립인가"), ["주요 날짜", "", NOTICE, DESIGNATED, UNION, "", *PAPERS]],
    "V06_가상3구역_재정비촉진지구": [
        first("가상3재정비촉진지구 가상3-1구역", "재정비촉진사업(재개발)", "조합설립인가"),
        ["주요 날짜", "", "재정비촉진계획 수립을 위한 주민공람 공고일: 2024년 3월 15일", "재정비촉진계획 결정 고시일: 2024년 9월 12일", UNION, "", *PAPERS]],
}


def make(pages):
    doc = pymupdf.open()
    for n, lines in enumerate(pages, 1):
        page = doc.new_page(width=595, height=842)
        page.insert_font(fontname="ko", fontbuffer=pymupdf.Font("cjk").buffer)
        page.insert_text((60, 50), MARK, fontname="ko", fontsize=11, color=(0.75, 0, 0))
        for i, line in enumerate(lines):
            page.insert_text((60, 120 + i * 32), line, fontname="ko", fontsize=20 if i == 0 else 13)
        page.insert_text((60, 800), f"{MARK}  - {n} -", fontname="ko", fontsize=9, color=(0.4, 0.4, 0.4))
    doc.set_metadata({"title": MARK})
    doc.subset_fonts()
    return doc


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, pages in DOCS.items():
        make(pages).save(OUT / f"{name}.pdf", garbage=4, deflate=True, no_new_id=True)
    # 날짜가 있는 쪽을 사람도 못 읽을 만큼 흐리게 만든 사진(E08)
    shot = make(DOCS["V01_가상1구역_기준일있음"])[1].get_pixmap(dpi=110)
    img = Image.open(io.BytesIO(shot.tobytes("png"))).convert("RGB")
    img = img.rotate(7, expand=True, fillcolor=(120, 110, 100)).filter(ImageFilter.GaussianBlur(9))
    img.save(OUT / "V07_가상1구역_흐린사진.jpg", quality=60)
    print(f"{len(DOCS) + 1}개를 만들었습니다: {OUT}")
