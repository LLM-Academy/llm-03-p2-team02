import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "../src/components/App";
import { clean, prompt } from "../src/pipeline/2-find";
import type { Think } from "../src/pipeline/run";
type Sample = { json: (input: string, opts?: { signal?: AbortSignal; cache?: number | false }) => Promise<unknown> };
declare global { interface Window { claude?: { use: (n: string) => Promise<unknown> } } }
/** 체험판에서는 보는 사람의 Claude에게 묻는다. 쓸 수 없는 곳(파일로 열었을 때 등)에서는 규칙만 쓴다. */
function Page() {
  const [think, setThink] = useState<Think | null>(null);
  useEffect(() => { window.claude?.use("sample").then((s) => { if (s) setThink(() => (async (m, who, signal) => clean(await (s as Sample).json(prompt(m, who), { signal }))) as Think); }).catch(() => {}); }, []);
  return <App think={think} demo base="." />;
}
createRoot(document.getElementById("app")!).render(<Page />);
