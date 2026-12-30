import { useState } from "react";
import { Choice } from "./ui";

type Answer = "예" | "아니요" | "모르겠어요";
const ASK: { q: string; say: Record<Answer, string> }[] = [
  { q: "조합에서 가게를 계속 써도 된다는 답을 문자나 서면으로 받았나요?", say: { 예: "받은 답을 보관하고, 언제까지인지 확인하세요.", 아니요: "말로만 들었거나 답이 없다면 문자나 서면으로 답을 요청하세요.", 모르겠어요: "조합에 물어보세요." } },
  { q: "보상에 합의했고 보상금을 모두 받았나요?", say: { 예: "보상이 끝났을 수 있습니다. 가게를 넘겨줄 날을 조합에 확인하세요.", 아니요: "합의서와 입금 내역을 모으고, 남은 절차를 조합에 물어보세요.", 모르겠어요: "합의서와 통장을 먼저 확인하세요." } },
  { q: "재결서(위원회 결정문)를 받았나요?", say: { 예: "적힌 \"수용 개시일\"을 확인하고, 서류를 가지고 상담 창구에 물어보세요.", 아니요: "받으면 날짜부터 확인하세요.", 모르겠어요: "우편물과 조합 연락을 확인하세요." } },
];
const LETTER = `안녕하세요. 구역 안에서 가게를 빌려 영업하고 있습니다. 아래 세 가지를 문자나 서면으로 알려 주시면 고맙겠습니다.
1. 제 가게의 보상 절차가 지금 어디까지 진행됐나요?
2. 보상이 끝날 때까지 가게를 계속 써도 되나요?
3. 총회 회의록과 관리처분계획서를 세입자가 볼 수 있는 인터넷 주소와 보는 방법을 알려 주실 수 있나요?`;

/** 답은 이 칸에만 두고 저장하거나 점검 결과에 넣지 않습니다. 예외인지는 정하지 않습니다. */
export default function Exception() {
  const [answers, setAnswers] = useState<Partial<Record<number, Answer>>>({});
  const [copied, setCopied] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(LETTER);
      setCopied("복사했습니다. 문자나 카카오톡에 붙여 넣으세요.");
    } catch {
      setCopied("복사하지 못했습니다. 글을 길게 눌러 복사해 주세요.");
    }
  }
  return (
    <section>
      <h4>나는 예외인가요? 빠르게 확인하기</h4>
      {ASK.map(({ q, say }, k) => {
        const a = answers[k];
        return (
          <div key={q}>
            <Choice legend={q} value={a ?? ""} onChange={(v) => setAnswers({ ...answers, [k]: v })} options={(["예", "아니요", "모르겠어요"] as const).map((v) => ({ value: v, label: v }))} />
            <div aria-live="polite">{a && <p className="notice">{say[a]}</p>}</div>
          </div>
        );
      })}
      <p className="small">이 답으로 예외인지 정하지 않습니다. 점검 결과에도 넣지 않습니다. 조합에 확인하세요.</p>
      <h4>조합에 보낼 글</h4>
      <p className="notice" style={{ whiteSpace: "pre-line" }}>{LETTER}</p>
      <button type="button" className="plain no-print" onClick={copy}>조합에 보낼 글 복사하기</button>
      <p className="small" aria-live="polite">{copied}</p>
      <p>조합은 총회 회의록과 관리처분계획서 등을 만들거나 바꾼 뒤 15일 안에, 세입자도 알 수 있게 인터넷과 다른 방법으로 함께 공개해야 합니다. 찾기 어려우면 조합에 인터넷 주소를 물어보세요.</p>
      <p className="small">근거: <a href="https://www.law.go.kr/법령/도시및주거환경정비법/제124조" target="_blank" rel="noreferrer">도시정비법 제124조 제1항 (새 창)</a>. 사람 확인 전입니다.</p>
    </section>
  );
}
