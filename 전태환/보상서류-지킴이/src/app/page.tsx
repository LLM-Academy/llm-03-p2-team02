import App from "@/components/App";
export const dynamic = "force-dynamic";
/** AI 키가 있으면 서류 글자가 외부 AI로 나가므로, 화면의 개인정보 안내를 그에 맞게 바꾼다. */
export default function Page() { return <App ai={!!process.env.GROQ_API_KEY} />; }
