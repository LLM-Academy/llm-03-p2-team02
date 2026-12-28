"""1965년산 재즈마스터 사진(src/art/1965-jazzmaster-original.jpg)을 배경에서 오려 화면용 그림 두 장을 만든다. python scripts/cut.py
사진: VACANT FEVER, CC BY-SA 2.0. 자세한 출처는 src/art/출처.md"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
im = Image.open('src/art/1965-jazzmaster-original.jpg').convert('RGB'); W = im.width; k = W/900
a = np.asarray(im.filter(ImageFilter.GaussianBlur(3)), 'float32'); r, g, b = a[..., 0], a[..., 1], a[..., 2]
red = (r-g > 88) & (r-b > 25) & (r > 118)
m = Image.fromarray((red*255).astype('uint8')).resize((900, 900), Image.BILINEAR).point(lambda v: 255 if v > 127 else 0)
d = ImageDraw.Draw(m)
d.polygon([(372, 36), (431, 36), (437, 150), (443, 206), (458, 212), (462, 290), (375, 300)], fill=255)      # 넥
d.polygon([(300, 240), (372, 262), (470, 300), (545, 295), (560, 340), (545, 440), (600, 620), (592, 636), (520, 590), (470, 545), (360, 540)], fill=255)   # 픽가드
d.rectangle((366, 585, 480, 700), fill=255)                                                                       # 브리지 판
m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)); 
out = m.copy(); ImageDraw.floodfill(out, (2, 2), 128); o = np.asarray(out); m = Image.fromarray(np.where(o == 128, 0, 255).astype('uint8'))
lab = m.copy(); ImageDraw.floodfill(lab, (420, 420), 77); m = Image.fromarray(np.where(np.asarray(lab) == 77, 255, 0).astype('uint8'))        # 기타와 이어진 것만
m = m.filter(ImageFilter.MedianFilter(7)).resize((W, W), Image.BICUBIC).filter(ImageFilter.GaussianBlur(5)).point(lambda v: max(0, min(255, int((v-140)*4))))
box = tuple(int(v*k) for v in (228, 36, 656, 780)); rgb, al = im.crop(box), m.crop(box)
# 가장자리로 갈수록 빛이 꺾이도록 두께를 준다. 필름 효과로 사라진 입체감을 되살린다
h = np.asarray(al.filter(ImageFilter.GaussianBlur(26)), 'float32')/255; gy, gx = np.gradient(h); li = np.clip((-gx*.6-gy*.8)*90, -1, 1)[..., None]
c = np.asarray(rgb, 'float32'); edge = (1-np.clip((h-.5)*2.4, 0, 1))[..., None]
c = c*(1-.42*edge*(li < .1))+255*np.clip(li, 0, 1)*edge*.75; c = np.clip(c, 0, 255)
y = np.linspace(0, 1, c.shape[0]); fade = np.clip(y/.05, 0, 1)[:, None]
pic = Image.fromarray(c.astype('uint8')).convert('RGBA'); pic.putalpha(Image.fromarray((np.asarray(al)*fade).astype('uint8')))
pic = pic.resize((820, round(820*pic.height/pic.width)), Image.LANCZOS); pic.save('src/art/jm.webp', quality=80, method=6)
# 한 색 인쇄용: 투명한 곳 = 종이, 불투명한 곳 = 잉크. 가로줄 굵기로 밝기를 나타낸다
q = pic.resize((820*2, pic.height*2), Image.LANCZOS); z = np.asarray(q, 'float32'); lum = (.42*z[..., 0]+.58*z[..., 1])/255
lum = np.clip((lum-.12)/.62, 0, 1); yy = np.arange(q.height)[:, None]; sc = np.abs((yy/15) % 1-.5)*2
ink = (lum**.85 > sc*.93+.03) & (z[..., 3] > 128)
Image.fromarray((ink*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1)).resize(pic.size, Image.LANCZOS).save('src/art/_ink.png')
bit = Image.new('LA', pic.size, (0, 0)); bit.putalpha(Image.open('src/art/_ink.png')); bit.convert('RGBA').save('src/art/jm-ink.webp', quality=60, alpha_quality=70, method=6)
print(pic.size)
