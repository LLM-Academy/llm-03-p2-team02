export const MAX = 4 * 1024 * 1024;

/** 고시문 PDF는 도면 때문에 4MB를 자주 넘습니다. 전태환 정답표의 문서 10건은 필요한 값이 모두 1~2쪽에 있어 앞 5쪽(그래도 크면 2쪽)만 보냅니다. */
export async function firstPages(file: File): Promise<File> {
  const { PDFDocument } = await import("pdf-lib");
  const src = await PDFDocument.load(await file.arrayBuffer());
  for (const n of [5, 2]) {
    const out = await PDFDocument.create();
    for (const p of await out.copyPages(src, src.getPageIndices().slice(0, n))) out.addPage(p);
    const f = new File([(await out.save()) as BlobPart], `${file.name} (앞 ${out.getPageCount()}쪽만 읽음)`, { type: "application/pdf" });
    if (f.size <= MAX) return f;
  }
  return file;
}
