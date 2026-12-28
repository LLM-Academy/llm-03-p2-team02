"""앱용으로 움직이는 그림 띠를 줄인다. 장마다 따로 줄여 옆 장이 번지지 않게 한다. encore-market 폴더에서 실행"""
from PIL import Image
for name, n, w in (('speaker', 8, 400), ('mic', 10, 400), ('bridge', 15, 600)):
    im = Image.open(f'src/art/{name}.webp').convert('RGB'); fw = im.width // n; h = round(im.height * w / fw)
    out = Image.new('RGB', (w * n, h))
    for i in range(n): out.paste(im.crop((i * fw, 0, (i + 1) * fw, im.height)).resize((w, h), Image.LANCZOS), (i * w, 0))
    out.save(f'src/app/art/{name}.webp', quality=72, method=6); print(name, out.size)
