// 영수증 글자 읽기 (2026-12-08): PaddleOCR — 글자 위치 PP-OCRv3 mobile det + 한국어 글자 PP-OCRv5 mobile rec, onnxruntime-web(wasm).
// 사진은 기기 밖으로 나가지 않는다. 모델 파일은 /vendor/paddle, 실행기는 /vendor/ort (출처·검증은 /vendor/README.txt).
// 순수 계산 함수(크기 바꾸기·위치 후처리·글자 풀기·줄 묶기)는 화면 없이 Node에서 시험한다(test/paddleocr.test.js).
// shortcut: 글자 상자는 기울지 않은 직사각형으로 본다(영수증은 거의 수평, 종이 자르기·기울기 보정은 prep.js가 먼저 한다).
export const DET_MAX = 1600, DET_THRESH = 0.3, BOX_THRESH = 0.5, UNCLIP = 1.6, REC_H = 48, REC_MAX_W = 1600;
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

// RGBA {data, width, height}의 (x0,y0,w,h) 영역을 dw×dh로 쌍선형 축소·확대
export function resizeRGBA(img, x0, y0, w, h, dw, dh) {
  const out = new Uint8ClampedArray(dw * dh * 4), { data, width, height } = img;
  const sx = w / dw, sy = h / dh; // 자른 영역 밖 화소는 섞지 않는다
  const xMin = Math.max(0, x0), xMax = Math.min(width - 1, x0 + w - 1), yMin = Math.max(0, y0), yMax = Math.min(height - 1, y0 + h - 1);
  for (let y = 0; y < dh; y++) {
    const fy = Math.min(yMax, Math.max(yMin, y0 + (y + 0.5) * sy - 0.5)), y1 = Math.floor(fy), y2 = Math.min(height - 1, y1 + 1), ty = fy - y1;
    for (let x = 0; x < dw; x++) {
      const fx = Math.min(xMax, Math.max(xMin, x0 + (x + 0.5) * sx - 0.5)), x1 = Math.floor(fx), x2 = Math.min(width - 1, x1 + 1), tx = fx - x1;
      const a = (y1 * width + x1) * 4, b = (y1 * width + x2) * 4, c = (y2 * width + x1) * 4, d = (y2 * width + x2) * 4, o = (y * dw + x) * 4;
      for (let k = 0; k < 3; k++) out[o + k] = (data[a + k] * (1 - tx) + data[b + k] * tx) * (1 - ty) + (data[c + k] * (1 - tx) + data[d + k] * tx) * ty;
      out[o + 3] = 255;
    }
  }
  return { data: out, width: dw, height: dh };
}

// 글자 위치 모델 입력: 긴 변 DET_MAX 이하, 가로·세로 32의 배수, BGR 순서 정규화 (PaddleOCR 학습과 같게)
export function detInput(img, max = DET_MAX) {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.max(32, Math.round((img.width * k) / 32) * 32), h = Math.max(32, Math.round((img.height * k) / 32) * 32);
  const r = resizeRGBA(img, 0, 0, img.width, img.height, w, h), n = w * h, t = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) t[c * n + i] = (r.data[i * 4 + 2 - c] / 255 - MEAN[c]) / STD[c];
  return { tensor: t, w, h, sx: img.width / w, sy: img.height / h };
}

// 확률 지도 → 글자 상자 [{x0,y0,x1,y1,score}] (원본 좌표). 연결 영역마다 바깥 직사각형을 UNCLIP만큼 넓힌다(DB 후처리 단순판).
export function detBoxes(prob, w, h, sx = 1, sy = 1, { thresh = DET_THRESH, boxThresh = BOX_THRESH, unclip = UNCLIP } = {}) {
  const seen = new Uint8Array(w * h), boxes = [], stack = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || prob[s] <= thresh) continue;
    let top = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, count = 0, sum = 0;
    stack[top++] = s; seen[s] = 1;
    while (top) {
      const p = stack[--top], x = p % w, y = (p - x) / w;
      count++; sum += prob[p];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1])
        if (q >= 0 && !seen[q] && prob[q] > thresh) { seen[q] = 1; stack[top++] = q; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (Math.min(bw, bh) < 2 || sum / count < boxThresh) continue;
    const d = (bw * bh * unclip) / (2 * (bw + bh));
    boxes.push({ x0: Math.max(0, (x0 - d) * sx), y0: Math.max(0, (y0 - d) * sy), x1: Math.min(w * sx, (x1 + 1 + d) * sx), y1: Math.min(h * sy, (y1 + 1 + d) * sy), score: sum / count });
  }
  return boxes;
}

// 글자 모델 입력: 높이 48, 비율 유지, (x/255-0.5)/0.5, BGR. 폭이 REC_MIN_W보다 좁으면 오른쪽을 0(정규화 후 회색)으로 채운다
// — PaddleOCR이 학습·추론 때 하는 방식(PaddleOCR 기본은 최소 폭 320, 여기서는 속도 때문에 96: 실제 영수증에서 결과 같음). 채우지 않으면 수량 "1" 같은 좁은 글자를 못 읽는다 (2026-12-08 실제 영수증)
export const REC_MIN_W = 96;
export function recInput(img, box) {
  const cw = box.x1 - box.x0, ch = box.y1 - box.y0, w = Math.max(8, Math.min(REC_MAX_W, Math.ceil((REC_H * cw) / ch))), W = Math.max(w, REC_MIN_W);
  const r = resizeRGBA(img, box.x0, box.y0, cw, ch, w, REC_H), n = W * REC_H, t = new Float32Array(3 * n);
  for (let y = 0; y < REC_H; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) t[c * n + y * W + x] = r.data[(y * w + x) * 4 + 2 - c] / 127.5 - 1;
  return { tensor: t, w: W };
}

// CTC 풀기: 0=빈칸, 1..dict.length=글자, 그다음=띄어쓰기
export function ctcDecode(logits, steps, classes, dict) {
  let text = "", prev = 0, conf = 0, kept = 0;
  for (let t = 0; t < steps; t++) {
    let best = 0, bv = -Infinity;
    for (let c = 0, o = t * classes; c < classes; c++) if (logits[o + c] > bv) { bv = logits[o + c]; best = c; }
    if (best !== prev && best !== 0) { text += best <= dict.length ? dict[best - 1] : " "; conf += bv; kept++; }
    prev = best;
  }
  return { text: text.trim(), conf: kept ? conf / kept : 0 };
}

// 상자들을 줄로 묶어 위→아래, 왼→오른 순서의 글로 (영수증 칸 사이는 띄어쓰기 두 칸 → 규칙 해석기가 칸을 나눈다)
export function joinLines(items) {
  const lines = [];
  for (const it of [...items].sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1))) {
    const cy = (it.y0 + it.y1) / 2, hh = it.y1 - it.y0;
    const line = lines.find((l) => Math.abs(l.cy - cy) < 0.45 * Math.min(l.h, hh));
    if (line) { line.items.push(it); line.cy = (line.cy * (line.items.length - 1) + cy) / line.items.length; }
    else lines.push({ cy, h: hh, items: [it] });
  }
  return lines.sort((a, b) => a.cy - b.cy).map((l) => l.items.sort((a, b) => a.x0 - b.x0).map((x) => x.text).join("  ")).join("\n");
}

// 엔진: ort = onnxruntime-web 모듈, det/rec = 모델 주소 또는 바이트, dict = 글자 목록
export async function createPaddle(ort, det, rec, dict) {
  const [d, r] = await Promise.all([ort.InferenceSession.create(det), ort.InferenceSession.create(rec)]);
  return {
    async read(img, progress = () => {}) {
      const di = detInput(img), out = await d.run({ [d.inputNames[0]]: new ort.Tensor("float32", di.tensor, [1, 3, di.h, di.w]) });
      const boxes = detBoxes(out[d.outputNames[0]].data, di.w, di.h, di.sx, di.sy).filter((b) => b.x1 - b.x0 >= (b.y1 - b.y0) * 0.25); // 세로로 긴 상자만 뺀다 (수량 "1"처럼 좁은 글자는 남김)
      const items = [];
      for (let i = 0; i < boxes.length; i++) {
        await progress(i / boxes.length); // 분홍튤립: 진행률이 화면에 그려지게 기다린다
        const ri = recInput(img, boxes[i]), o = await r.run({ [r.inputNames[0]]: new ort.Tensor("float32", ri.tensor, [1, 3, REC_H, ri.w]) });
        const lg = o[r.outputNames[0]], [, steps, classes] = lg.dims, { text, conf } = ctcDecode(lg.data, steps, classes, dict);
        if (text && (conf >= 0.5 || (/^d$/.test(text) && conf >= 0.3))) items.push({ ...boxes[i], text, conf });
      }
      return { text: joinLines(items), items };
    },
  };
}

// 브라우저용: 처음 부를 때 한 번만 받는다(약 30MB, 이후 브라우저 캐시)
let engine = null;
export function loadPaddle() {
  return (engine ??= (async () => {
    const ort = await import("/vendor/ort/ort.wasm.min.mjs");
    ort.env.wasm.wasmPaths = "/vendor/ort/";
    if (!globalThis.crossOriginIsolated) ort.env.wasm.numThreads = 1;
    const dict = (await (await fetch("/vendor/paddle/korean_dict.txt")).text()).split(/\r?\n/).filter((c, i, a) => c || i < a.length - 1);
    return createPaddle(ort, "/vendor/paddle/det.onnx", "/vendor/paddle/rec.onnx", dict);
  })().catch((e) => { engine = null; throw e; }));
}

// 캔버스·이미지 → RGBA (긴 변 maxSide 이하)
export function canvasRGBA(source, maxSide = 2400) {
  const k = Math.min(1, maxSide / Math.max(source.width, source.height)), w = Math.round(source.width * k), h = Math.round(source.height * k);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true }); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(source, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  return { data: d.data, width: w, height: h };
}
