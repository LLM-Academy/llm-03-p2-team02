// OCR 전처리: 사진 조명 불균일을 없애고(배경으로 나누기) 글자 크기를 키운 뒤 대비를 늘린다.
// 실제 메뉴판 사진 3장(가격 46개)에서 원본 59% → 이 방식 85%를 읽었다. 캔버스 필터(iOS 사파리 미지원)에 기대지 않고 직접 계산한다.
// shortcut: 배경은 박스 평균(적분영상)이라 가우시안 블러와 약간 다름. 4000px급 사진은 3600px로 줄여 처리.
const TARGET = 3600, MAX_SCALE = 3;

// 순수 계산(화면 없음, Node에서 시험 가능): 회색조 → 조명 평탄화 + 자동 대비
export function flatten(gray, w, h) {
  const n = w * h, W = w + 1, sat = new Uint32Array(W * (h + 1)); // 적분영상: 255*9.7M < 2^32
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += gray[y * w + x]; sat[(y + 1) * W + x + 1] = sat[y * W + x + 1] + row; } }
  const r = Math.max(20, Math.round(Math.max(w, h) * 0.02)), out = new Uint8Array(n), hist = new Uint32Array(256);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const bg = (sat[y1 * W + x1] - sat[y0 * W + x1] - sat[y1 * W + x0] + sat[y0 * W + x0]) / ((x1 - x0) * (y1 - y0));
      const v = Math.min(255, (255 * gray[y * w + x]) / (bg + 1)); out[y * w + x] = v; hist[v | 0]++;
    }
  }
  let lo = 0, hi = 255, acc = 0; // 양끝 1%를 잘라 0~255로 늘림
  while (lo < 255 && (acc += hist[lo]) < n * 0.01) lo++;
  acc = 0; while (hi > 0 && (acc += hist[hi]) < n * 0.01) hi--;
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < n; i++) out[i] = Math.max(0, Math.min(255, ((out[i] - lo) * 255) / span));
  return out;
}

export async function prepare(file) {
  const bmp = await createImageBitmap(file); // EXIF 회전은 브라우저가 반영
  const k = Math.min(MAX_SCALE, TARGET / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const img = ctx.getImageData(0, 0, w, h), px = img.data, gray = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) gray[i] = (px[j] * 299 + px[j + 1] * 587 + px[j + 2] * 114) / 1000;
  const out = flatten(gray, w, h);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) { px[j] = px[j + 1] = px[j + 2] = out[i]; px[j + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  return cv;
}

function receiptPaperBounds(pixels, width, height) {
  const size = width * height, mask = new Uint8Array(size), queue = new Int32Array(size);
  for (let i = 0; i < size; i++) {
    const r = pixels[i * 4], g = pixels[i * 4 + 1], b = pixels[i * 4 + 2];
    if (r >= 185 && g >= 155 && b >= 90 && r - g <= 65) mask[i] = 1;
  }
  let best = null;
  for (let start = 0; start < size; start++) {
    if (!mask[start]) continue;
    let length = 1, left = width, top = height, right = 0, bottom = 0;
    queue[0] = start;
    mask[start] = 0;
    const enqueue = (index) => {
      if (mask[index]) {
        mask[index] = 0;
        queue[length++] = index;
      }
    };
    for (let cursor = 0; cursor < length; cursor++) {
      const index = queue[cursor], x = index % width, y = Math.floor(index / width);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      if (x > 0) enqueue(index - 1);
      if (x + 1 < width) enqueue(index + 1);
      if (y > 0) enqueue(index - width);
      if (y + 1 < height) enqueue(index + width);
    }
    const wide = right - left + 1, tall = bottom - top + 1;
    if (length < size * 0.12 || wide < width * 0.24 || tall < height * 0.24 ||
        length / (wide * tall) < 0.70 || wide * tall > size * 0.82) continue;
    if (!best || length > best.length) best = { left, top, right, bottom, length };
  }
  return best;
}

export async function cropReceiptPaper(file) {
  const bitmap = await createImageBitmap(file);
  const sample = document.createElement("canvas");
  const scale = Math.min(1, 200 / Math.max(bitmap.width, bitmap.height));
  sample.width = Math.max(1, Math.round(bitmap.width * scale));
  sample.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  try {
    ctx.drawImage(bitmap, 0, 0, sample.width, sample.height);
    const { data } = ctx.getImageData(0, 0, sample.width, sample.height);
    const paper = receiptPaperBounds(data, sample.width, sample.height);
    if (!paper) return null;

    const xScale = bitmap.width / sample.width, yScale = bitmap.height / sample.height;
    const x = Math.max(0, Math.floor((paper.left - 2) * xScale));
    const y = Math.max(0, Math.floor((paper.top - 2) * yScale));
    const width = Math.min(bitmap.width, Math.ceil((paper.right + 3) * xScale)) - x;
    const height = Math.min(bitmap.height, Math.ceil((paper.bottom + 3) * yScale)) - y;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, x, y, width, height, 0, 0, width, height);
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
  } finally {
    bitmap.close?.();
  }
}
