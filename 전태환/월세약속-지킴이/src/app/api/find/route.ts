import { NextResponse } from "next/server";
import { chatCompletion } from "@/lib/groq";
import { parseLLMJson } from "@/lib/llm-json";
import { hide } from "@/pipeline/1-read";
import { clean, prompt } from "@/pipeline/2-find";
import type { Msg } from "@/pipeline/types";
export const runtime = "nodejs";

/** AI에게 '바뀐 약속'을 묻는다. 키가 없거나 실패하면 화면이 규칙으로 이어 간다. */
export async function POST(request: Request) {
  const b = await request.json().catch(() => null), list = b?.msgs;
  if (!Array.isArray(list) || !list.length || list.length > 80 || typeof b.landlord !== "string") return NextResponse.json({ ok: false }, { status: 400 });
  if (!process.env.GROQ_API_KEY) return NextResponse.json({ ok: false });
  const msgs = list.map((m: Msg) => ({ id: +m.id, date: String(m.date).slice(0, 10), time: "", who: String(m.who).slice(0, 20), text: hide(String(m.text)).slice(0, 300) }));
  try { return NextResponse.json({ ok: true, found: clean(parseLLMJson(await chatCompletion("JSON만 답하는 도구다.", prompt(msgs, b.landlord.slice(0, 20)), { temperature: 0, max_tokens: 3000 }))) }); }
  catch { return NextResponse.json({ ok: false }); }
}
