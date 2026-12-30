"""deck.html의 {{이름}}을 이미지(data URI)로 바꿔 파일 하나로 만듭니다. 사용: python build.py <캡처 폴더>"""
import base64, pathlib, re, sys

here = pathlib.Path(__file__).parent
shots = pathlib.Path(sys.argv[1])
files = {"shop": here.parent.parent / "길잡이/public/shop.webp", **{f"d{k}": shots / f"d{k}.jpg" for k in range(9)}}
html = (here / "deck.html").read_text(encoding="utf-8")
for name, path in files.items():
    mime = "image/webp" if path.suffix == ".webp" else "image/jpeg"
    html = html.replace("{{" + name + "}}", f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode())
assert not re.search(r"\{\{\w+\}\}", html), "빠진 이미지가 있습니다"
out = here.parent / "분홍튤립_중간발표.html"
out.write_text(html, encoding="utf-8")
print(out, out.stat().st_size)
