"""ES-335와 레스폴 스페셜 사진을 배경에서 오려 흑백 그림과 인쇄 효과용 그림을 만든다. 재즈마스터(jm.webp)는 cut.py가 만든 것을 흑백으로만 바꾼다.
python scripts/cut2.py   준비: pip install opencv-python-headless numpy pillow. 출처와 이용 조건은 src/art/출처.md"""
import cv2, numpy as np
from PIL import Image, ImageFilter
A = 'src/art/'; W, H = 820, 1426
def cut(n, box):
    big = cv2.imdecode(np.fromfile(A + n, 'uint8'), 1); w = 760; im = cv2.resize(big, (w, round(big.shape[0]*w/big.shape[1])), interpolation=cv2.INTER_AREA); h = im.shape[0]
    R = lambda x0, y0, x1, y1: (slice(int(y0*h), int(y1*h)), slice(int(x0*w), int(x1*w))); b, g, r = [im[..., i].astype(int) for i in range(3)]
    if 'es335' in n:
        m = np.full((h, w), cv2.GC_BGD, 'uint8'); m[R(.21, .54, .79, .945)] = cv2.GC_PR_FGD; m[R(.40, .06, .58, .6)] = cv2.GC_PR_BGD; m[(b-g > 10) & (b >= r) & (b > 45)] = cv2.GC_BGD
        m[R(.449, .2, .519, .6)] = cv2.GC_FGD; m[R(.33, .68, .62, .88)] = cv2.GC_FGD
    else:
        q = im.mean(2); m = np.full((h, w), cv2.GC_PR_BGD, 'uint8'); m[q < 95] = cv2.GC_PR_FGD; m[q > 125] = cv2.GC_BGD; m[R(0, 0, .02, 1)] = m[R(.98, 0, 1, 1)] = cv2.GC_BGD; m[R(.24, .4, .8, .88)] = cv2.GC_FGD; m[R(.441, 0, .607, .4)] = cv2.GC_FGD; m[R(.25, .1, .42, .22)] = cv2.GC_FGD
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK); a = np.where((m == 1) | (m == 3), 255, 0).astype('uint8')
    _, l, s, _ = cv2.connectedComponentsWithStats(a); a = np.where(l == 1+s[1:, 4].argmax(), 255, 0).astype('uint8')
    if 'lp' in n:   # 천이 비쳐 끊긴 아래쪽 테두리를 볼록한 선으로 잇는다
        y, x = np.where(a > 0); k = y > h*.6; cv2.fillConvexPoly(a, cv2.convexHull(np.stack([x[k], y[k]], 1).astype('int32')), 255)
    else:
        y, x = np.where(a > 0); k = y > h*.72; cv2.fillConvexPoly(a, cv2.convexHull(np.stack([x[k], y[k]], 1).astype('int32')), 255)
    inv = 255-a; c, l, s, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, c):
        if s[i, 0] > 0 and s[i, 1] > 0 and s[i, 0]+s[i, 2] < w and s[i, 1]+s[i, 3] < h and s[i, 4] < 3000: a[l == i] = 255
    a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((5, 5)))
    al = Image.fromarray(a).filter(ImageFilter.MedianFilter(7)).resize((big.shape[1], big.shape[0]), Image.BICUBIC).filter(ImageFilter.GaussianBlur(big.shape[1]/420)).point(lambda v: max(0, min(255, int((v-140)*4))))
    p = Image.fromarray(big[..., ::-1]).convert('RGBA'); p.putalpha(al); k = big.shape[1]/760; x0, y0, x1, y1 = [int(v*k) for v in box]
    c = Image.new('RGBA', (x1-x0, y1-y0)); c.paste(p, (-x0, -y0)); return c.resize((W, H), Image.LANCZOS)
def gray(p, mix, lo, hi, gam, top=0, fade=.07):
    z = np.asarray(p, 'float32'); v = np.clip(((z[..., :3]*mix).sum(2)/255-lo)/(hi-lo), 0, 1)**gam; h = np.asarray(p.getchannel('A').filter(ImageFilter.GaussianBlur(20)), 'float32')/255
    gy, gx = np.gradient(h); li = np.clip((-gx*.6-gy*.8)*70, -1, 1); e = 1-np.clip((h-.5)*2.4, 0, 1); v = np.clip(v+np.clip(li, 0, 1)*e*.55, 0, 1)   # 검은 바탕에서도 윤곽이 보이게 테두리에 빛을 준다
    y = (np.arange(H)-top)/H; al = z[..., 3]*np.clip(y/fade, 0, 1)[:, None]; return Image.merge('LA', [Image.fromarray((v*255).astype('uint8')), Image.fromarray(al.astype('uint8'))])
def out(n, g):
    g.convert('RGBA').save(A+n+'.webp', quality=74, method=6)
    q = g.resize((W*2, H*2), Image.LANCZOS); z = np.asarray(q, 'float32'); v = np.clip((z[..., 0]/255-.08)/.8, 0, 1); sc = np.abs((np.arange(q.height)[:, None]/15) % 1-.5)*2
    ink = Image.fromarray((((v**.85 > sc*.93+.03) & (z[..., 1] > 128))*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1)).resize(g.size, Image.LANCZOS)
    o = Image.new('LA', g.size, (0, 0)); o.putalpha(ink); o.convert('RGBA').save(A+n+'-ink.webp', quality=50, alpha_quality=55, method=6)
if __name__ == '__main__':
    out('es', gray(cut('1960-es335-original.jpg', (169, 437, 595, 1178)), (.45, .4, .15), .03, .8, .8))
    # 이 사진은 넥 위쪽이 잘려 있어 몸통을 아래에 두고 위는 흐려지게 한다
    out('lp', gray(cut('1998-lp-special-original.jpg', (12, -270, 748, 1010)), (.3, .4, .3), .07, .52, .74, int(H*270/1280), .03))
    jm = Image.open(A+'jm.webp').convert('RGBA'); g = gray(jm, (.42, .5, .08), .05, .8, .9); g.convert('RGBA').save(A+'jz.webp', quality=74, method=6)
