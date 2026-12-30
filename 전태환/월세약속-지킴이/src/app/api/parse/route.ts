import path from "node:path";
import type Tesseract from "tesseract.js";
import { NextResponse } from "next/server";
import type { Line } from "@/lib/locate";

// pdf-parse and tesseract.js rely on Node.js APIs, so this route must run on
// the Node.js runtime rather than the Edge runtime.
export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

type ExtractionMethod = "direct" | "pdf-parse" | "tesseract-ocr";

interface SupportedType {
  extensions: string[];
  mimeTypes: string[];
  method: ExtractionMethod;
}

const SUPPORTED_TYPES: SupportedType[] = [
  { extensions: [".txt"], mimeTypes: ["text/plain"], method: "direct" },
  { extensions: [".pdf"], mimeTypes: ["application/pdf"], method: "pdf-parse" },
  {
    extensions: [".jpg", ".jpeg", ".png"],
    mimeTypes: ["image/jpeg", "image/png"],
    method: "tesseract-ocr",
  },
];

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot).toLowerCase();
}

/**
 * Resolve which extraction method to use based on the file's extension first,
 * falling back to its MIME type. Returns null for unsupported files.
 */
function resolveExtractionMethod(file: File): ExtractionMethod | null {
  const ext = getExtension(file.name);
  const mime = file.type.toLowerCase();

  for (const type of SUPPORTED_TYPES) {
    if (type.extensions.includes(ext)) return type.method;
  }
  for (const type of SUPPORTED_TYPES) {
    if (mime && type.mimeTypes.includes(mime)) return type.method;
  }
  return null;
}

async function extractDirect(buffer: Buffer): Promise<string> {
  return buffer.toString("utf-8");
}

async function extractPdf(buffer: Buffer): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  return result.text;
}

async function extractImage(buffer: Buffer): Promise<[string, string, Line[]]> {
  let createWorker: (typeof import("tesseract.js"))["createWorker"];
  try {
    ({ createWorker } = await import("tesseract.js"));
  } catch {
    throw new Error(
      "OCR is not available in this environment. Please upload a PDF or text file instead."
    );
  }
  const worker = await createWorker(["kor"], 1, {
    // 한글 인식 데이터는 프로젝트 안(ocr-data)에 있어서 인터넷 없이도 읽는다.
    langPath: path.join(process.cwd(), "ocr-data"),
    cacheMethod: "none",
    gzip: true,
  });
  try {
    // 작은 글자도 읽히게 키우고, 같은 사진을 서로 다른 방식으로 두 번 읽는다.
    const { PSM } = await import("tesseract.js");
    const { default: sharp } = await import("sharp");
    const { data: image, info } = await sharp(buffer).rotate().flatten({ background: "#fff" }).grayscale().normalise()
      .resize({ width: 1600 }).png().toBuffer({ resolveWithObject: true });
    const lines: Line[] = [];
    const read = async (mode: Tesseract.PSM) => {
      await worker.setParameters({ tessedit_pageseg_mode: mode });
      const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
      // 화면에서 사진 위에 표시할 수 있게 낱말 위치를 비율로 남긴다.
      for (const block of data.blocks ?? []) for (const par of block.paragraphs) for (const line of par.lines)
        lines.push({ text: line.text.trim(), words: line.words.map((w) => ({ t: w.text, x: w.bbox.x0 / info.width, y: w.bbox.y0 / info.height, w: (w.bbox.x1 - w.bbox.x0) / info.width, h: (w.bbox.y1 - w.bbox.y0) / info.height })) });
      return data.text;
    };
    const first = await read(PSM.SINGLE_BLOCK);
    const second = await read(PSM.SINGLE_COLUMN);
    return [first, second, lines];
  } finally {
    await worker.terminate();
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const file = formData.get("file");
    const documentType = (formData.get("documentType") as string) ?? "";
    const jurisdiction = (formData.get("jurisdiction") as string) ?? "";
    const language = (formData.get("language") as string) ?? "";

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "No file was provided in the request." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { success: false, error: "The uploaded file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          error: "File is too large. Maximum size is 10MB.",
        },
        { status: 413 }
      );
    }

    const extractionMethod = resolveExtractionMethod(file);
    if (!extractionMethod) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported file type. Use PDF, JPG, PNG, or TXT.",
        },
        { status: 415 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    let rawText: string;
    let secondText = "";
    let lines: Line[] = [];
    switch (extractionMethod) {
      case "direct":
        rawText = await extractDirect(buffer);
        break;
      case "pdf-parse":
        rawText = await extractPdf(buffer);
        break;
      case "tesseract-ocr":
        [rawText, secondText, lines] = await extractImage(buffer);
        break;
    }

    rawText = rawText.trim() || secondText.trim();

    if (rawText.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No readable text could be extracted from the document. It may be empty, image-only, or corrupted.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        rawText,
        secondText,
        lines,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        documentType,
        jurisdiction,
        language,
        extractionMethod,
        charCount: rawText.length,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred.";
    return NextResponse.json(
      { success: false, error: `Failed to parse document: ${message}` },
      { status: 500 }
    );
  }
}
