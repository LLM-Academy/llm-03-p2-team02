"use client";
import { useEffect, useRef, useState } from "react";
import { HERO, notice, pack, truck, tul3 } from "./art";

const Art = ({ html, className }: { html: string; className?: string }) => <span aria-hidden="true" className={className} dangerouslySetInnerHTML={{ __html: html }} />;

/** 손으로 오린 듯한 가장자리 */
function wavy(e: HTMLElement) {
  const w = e.offsetWidth, h = e.offsetHeight, p: number[][] = [];
  if (!w) return;
  const f = (t: number, k: number) => 3 + 2.4 * Math.sin(t / 97 + k) + 1.5 * Math.sin(t / 41 + k * 2);
  for (let x = 0; x <= w; x += 16) p.push([x, f(x, 1)]);
  for (let y = 0; y <= h; y += 16) p.push([w - f(y, 2), y]);
  for (let x = w; x >= 0; x -= 16) p.push([x, h - f(x, 3)]);
  for (let y = h; y >= 0; y -= 16) p.push([f(y, 4), y]);
  e.style.clipPath = `path("M${p.map((q) => q.map((n) => n.toFixed(1)).join(" ")).join("L")}Z")`;
}

const Sample = ({ rows }: { rows: [string, string, string, string][] }) => <ul className="tb">{rows.map(([k, v, t, s]) => <li key={k}><div className={`r ${t === "ask" ? "now" : ""}`}><span className="k">{k}</span><span className="v">{v}</span><span className={`st ${t}`}>{s}</span></div></li>)}</ul>;

export default function Landing({ begun, demo, busy, start, paper, move, resume, check }: { begun: boolean; demo: boolean; busy: boolean; start: (text: string) => void; paper: () => void; move: () => void; resume: () => void; check: () => void }) {
  const [text, setText] = useState("");
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const ro = new ResizeObserver((l) => l.forEach((x) => wavy(x.target as HTMLElement)));
    box.current!.querySelectorAll<HTMLElement>(".wavy").forEach((e) => ro.observe(e));
    return () => ro.disconnect();
  }, []);

  return (
    <main ref={box}>
      <section className="hero">
        <div className="pic wavy">
          <div className="sea"><svg preserveAspectRatio="none" viewBox="0 0 1000 200" aria-hidden="true"><g fill="#5f8db2"><path d="M60 30q60-9 130 0q-60 8-130 0zM420 22q80-9 150 0q-70 9-150 0zM760 34q60-9 140 0q-70 8-140 0z" /><path style={{ animationDelay: "-3s" }} d="M220 62q60-9 140 0q-70 8-140 0zM600 66q70-9 150 0q-70 9-150 0zM10 80q40-7 90 0q-50 7-90 0zM880 76q50-8 110 0q-60 8-110 0z" /></g></svg></div>
          <Art html={HERO} />
          <div className="txt"><h1 tabIndex={-1}>가게 옮기는 일,<br />저희가 챙길게요</h1><p data-say>무슨 일인지 한 줄만 적어 주세요. 오늘 할 일 하나를 알려 드려요.</p></div>
        </div>
        <form className="start" onSubmit={(e) => { e.preventDefault(); start(text.trim()); }}>
          <label className="sr" htmlFor="first">가게 이야기</label>
          <input id="first" autoComplete="off" maxLength={500} placeholder="예: 조합에서 가게를 비우래요" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn go" disabled={busy}>{busy ? "잠시만요" : "시작하기"}</button>
        </form>
        <div className="under">
          {begun && <button className="btn sm" disabled={busy} onClick={resume}>하던 이야기 이어서 하기</button>}
          <button className="btn sm" disabled={busy} onClick={paper}>받은 종이가 있어요</button>
          <button className="btn sm" disabled={busy} onClick={move}>옮길 동네 찾기</button>
          {demo && <button className="btn sm" onClick={check}>가상 가게로 점검 해 보기</button>}
        </div>
      </section>

      <div className="steps">
        {([
          ["var(--butter)", <>적으시면<br />사건표가 채워져요</>, "칸을 찾아 적으실 필요가 없어요. 한 줄로 적으시면 알맞은 칸에 나눠 담고, 빠진 것만 하나씩 여쭤봐요. 단추만 눌러도 돼요.", tul3,
            <div className="card" key="c"><p className="said" style={{ margin: "0 0 1rem" }}>조합에서 가게를 비우래요. 건물은 빌렸어요.</p><Sample rows={[["보낸 사람", "조합", "new", "확인 전"], ["권리", "빌렸어요", "new", "확인 전"], ["재결서·소장", "지금 여쭤보는 중", "ask", "지금"]]} /></div>],
          ["var(--leaf)", <>서류는 필요할 때<br />한 장만 보여 주세요</>, "조합에서 온 종이면 돼요. 읽은 날짜를 보여 드리고, 날짜는 꼭 다시 여쭤봐요.", notice,
            <div className="card" key="c"><h3>종이에서 읽은 예시</h3><Sample rows={[["보낸 사람", "조합", "ok", "확인"], ["기한", "2027-01-31", "ok", "확인"], ["보낸 날", "2026-12-28", "new", "확인 전"]]} /></div>],
          ["var(--sky)", <>기억나지 않으면<br />할 일로 적어 둘게요</>, "“모르겠어요”도 답이에요. 어디서 확인하는지 알려 드리고, 다시 오시면 멈춘 곳부터 이어 가요.", pack,
            <div className="card" key="c"><h3>알아볼 것의 예시</h3><Sample rows={[["건물 용도", "건축물대장에 적혀 있어요", "un", "할 일"]]} /></div>],
          ["var(--pink)", <>끝나면 오늘 할 일<br />하나를 드려요</>, "보낼 말까지 써 드려요. 서류와 전화번호, 판례는 보따리에 담아 두고, 옮길 동네도 조건을 골라 찾아요.", truck,
            <div className="card" key="c" style={{ background: "var(--ink)", color: "#fff" }}><p>오늘 할 일</p><h3 style={{ fontSize: "2rem" }}>조합에 글로 물어보세요</h3><p style={{ background: "#ffffff1c", padding: ".9rem 1rem" }}>보상이 어디까지 왔는지, 언제까지 비워야 하는지 글로 알려 주세요.</p></div>],
        ] as const).map(([c, title, body, art, card], k) => <section className="step wavy" key={k} style={{ "--c": c } as React.CSSProperties}><div className="sl"><h2>{title}</h2><p>{body}</p><Art html={art} /></div>{card}</section>)}
      </div>

      <section className="more"><div className="wrap">
        <h2>사장님 정보는 이렇게 다뤄요</h2>
        <div className="trio">
          <div><h3>이름은 묻지 않아요</h3><p>주민등록번호와 매출액도 받지 않아요. 종이를 찍기 전에 이름, 주소, 전화번호, 계좌번호는 가려 주세요.</p></div>
          <div><h3>보내기 전에 여쭤봐요</h3><p>글이나 사진을 외부 AI로 보내야 할 때는 먼저 동의를 받아요. 동의하지 않아도 단추로 답하면서 쓸 수 있어요.</p></div>
          <div><h3>언제든 지울 수 있어요</h3><p>답은 다음 화면을 정하려고 저희 서버를 거치지만 서버에 저장하지 않고, 이 기기의 브라우저에만 남아요. ‘내 정리’에서 한 번에 지워요.</p></div>
        </div>
        <div className="faq"><h2>시작하기 전에<br />읽어 주세요</h2><div>
          {[
            ["보상금이 얼마인지 알려 주나요?", "금액과 대상 여부는 정하지 않아요. 실제 보상 여부와 금액은 조합과 관계 기관의 절차에서 정해져요. 저희는 그 전에 챙길 것과 물어볼 말을 준비해 드려요."],
            ["잘못 누르면 어떡하죠?", "‘이전’을 누르면 답하기 전으로 돌아가요. 휴대폰이나 브라우저의 뒤로 가기를 눌러도 똑같아요."],
            ["AI가 잘못 읽으면 어떡하죠?", "그럴 수 있어요. 그래서 찾은 내용은 꼭 보여 드리고, 맞다고 하신 것만 ‘확인’으로 적어요."],
            ["가게를 당장 비워야 하나요?", "계약을 끝내거나, 가게를 비우거나, 서류에 서명하기 전에 조합, 구청 또는 전문가에게 확인해 주세요."],
            ["가게에서 살기도 하는데요?", "주거이전비와 이사비는 이 서비스에서 확인하지 않아요. 조합이나 구청에 따로 확인하세요."],
            ["재건축인데 써도 되나요?", "재건축은 보상 기준이 달라서 보상 점검은 하지 않아요. 옮길 동네 찾기는 쓰실 수 있어요."],
          ].map(([q, a], k) => <details key={q} open={!k}><summary>{q}</summary><div>{a}</div></details>)}
        </div></div>
      </div></section>
      <section className="end wavy"><h2>무슨 일이 있으셨어요?</h2><button className="btn go" disabled={busy} onClick={() => start("")}>이야기 시작하기</button></section>
      <footer>재개발 구역에서 가게를 빌려 장사하는 사장님을 위한 준비 도우미예요. 시연 구역은 부산 해운대구 중동5구역이에요.</footer>
    </main>
  );
}
