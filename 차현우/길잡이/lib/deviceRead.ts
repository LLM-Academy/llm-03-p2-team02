/** 회부심의 영수증 판독과 같은 방법입니다. 사진을 이 기기 안에서만 읽고 어디로도 보내지 않습니다. */
type Say = (message: string) => void;
type Tesseract = { PSM: { SINGLE_BLOCK: string; AUTO: string }; createWorker: (lang: string, oem: number, options: object) => Promise<{ setParameters: (p: object) => Promise<unknown>; recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> }> };

// 판독 파일은 번들에 넣지 않고, 사진을 읽을 때 public에서 불러옵니다.
const PADDLE = "/paddleocr.js", PREP = "/prep.js";
const paint = () => new Promise((ok) => setTimeout(ok));

async function tesseract(): Promise<Tesseract> {
  const w = window as unknown as { Tesseract?: Tesseract };
  if (!w.Tesseract) await new Promise((ok, no) => {
    const tag = document.createElement("script");
    tag.src = "/vendor/tesseract.min.js";
    tag.onload = ok;
    tag.onerror = () => { tag.remove(); no(new Error("Tesseract")); };
    document.head.append(tag);
  });
  return w.Tesseract!;
}

export async function readOnDevice(file: File, say: Say): Promise<{ text: string; model: string }> {
  const { cropReceiptPaper, prepare } = await import(/* webpackIgnore: true */ PREP);
  // 배경이 넓으면 글자가 작아지므로 종이만 잘라 냅니다. 못 자르면 사진 그대로 읽습니다.
  const paper: Blob = (await cropReceiptPaper(file).catch(() => null)) ?? file;
  try {
    say("휴대폰에서 읽을 준비를 하고 있습니다. 처음 한 번은 약 30MB를 내려받습니다.");
    const { canvasRGBA, loadPaddle } = await import(/* webpackIgnore: true */ PADDLE);
    const engine = await loadPaddle(), image = await createImageBitmap(paper);
    try {
      const { text } = await engine.read(canvasRGBA(image), (p: number) => { say(`휴대폰 안에서 읽는 중 ${Math.round(p * 100)}%`); return paint(); });
      if (text) return { text, model: "PaddleOCR korean_PP-OCRv5 (기기)" };
    } finally {
      image.close();
    }
  } catch {
    // 오래된 브라우저이거나 내려받지 못한 경우입니다. 아래의 다른 방법으로 읽습니다.
  }
  say("다른 방법으로 한 번 더 읽고 있습니다.");
  const T = await tesseract();
  const worker = await T.createWorker("kor", 1, { workerPath: "/vendor/worker.min.js", corePath: "/vendor/core", langPath: "/vendor/tessdata", gzip: false, logger: (m: { status: string; progress: number }) => { if (m.status === "recognizing text") say(`휴대폰 안에서 읽는 중 ${Math.round(m.progress * 100)}%`); } });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: paper === file ? T.PSM.AUTO : T.PSM.SINGLE_BLOCK });
    return { text: (await worker.recognize(await prepare(paper))).data.text, model: "Tesseract kor (기기)" };
  } finally {
    await worker.terminate();
  }
}
