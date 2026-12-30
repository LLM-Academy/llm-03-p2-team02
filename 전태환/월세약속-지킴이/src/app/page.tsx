import Home from "@/components/Home";
export const dynamic = "force-dynamic";
/** AI 키가 있으면 대화가 외부 AI로 나가므로, 화면의 개인정보 안내도 그에 맞게 바뀐다. */
export default function Page() { return <Home ai={!!process.env.GROQ_API_KEY} />; }
