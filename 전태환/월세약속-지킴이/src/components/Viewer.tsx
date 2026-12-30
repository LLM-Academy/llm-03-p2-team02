"use client";
import { useEffect, useRef, useState } from "react";
import type { Box } from "@/lib/locate";
export type Mark = Box & { tone: "red" | "yellow" | "blue" };
export type Pic = { src: string; ratio: number };

/** 원본 사진. target 이 바뀌면 그 자리로 옮겨 가며 확대한다. */
export function Viewer({ pic, name, marks, target, tall }: { pic?: Pic | null; name: string; marks: Mark[]; target: Box | null; tall?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState(1);
  const key = target ? `${name}${target.x}${target.y}` : name;
  useEffect(() => { setZ(target ? Math.min(2.4, Math.max(1, 0.92 / (target.w + 0.06))) : 1); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key]);
  useEffect(() => {
    const el = box.current; if (!el || !pic) return;
    const W = el.clientWidth * z, H = W / pic.ratio, t = target ?? { x: 0, y: 0, w: 1, h: 0 };
    el.scrollTo({ left: (t.x + t.w / 2) * W - el.clientWidth / 2, top: (t.y + t.h / 2) * H - el.clientHeight / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [z, key, pic]);
  if (!pic) return <p className="nopic">미리 볼 사진이 없어요.</p>;
  return <div className="viewer">
    <div ref={box} className={tall ? "stage tall" : "stage"} tabIndex={0} role="group" aria-label={`${name} 원본. 밀어서 움직일 수 있어요`}>
      <div className="page" style={{ width: `${z * 100}%` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pic.src} alt={`${name} 원본`} />
        {marks.map((m, i) => { const r = m.tone === "red", px = m.h * (r ? 0.5 : 0.15), py = m.h * (r ? 0.45 : 0.15) * pic.ratio * 0.8;
          const st = { left: `${(m.x - px) * 100}%`, top: `${(m.y - py) * 100}%`, width: `${(m.w + px * 2) * 100}%`, height: `${(m.h + py * 2) * 100}%` };
          return r ? <svg key={i} className="pen" style={st} viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M58 4C28 0 4 10 3 25c-1 15 26 22 52 21 27-1 43-10 42-23C96 9 70 2 40 6" /></svg> : <i key={i} className={`hl ${m.tone}`} style={st} />; })}
      </div>
    </div>
    <div className="zoom"><span>{name} 원본</span><button aria-label="작게 보기" disabled={z <= 1} onClick={() => setZ((v) => Math.max(1, v - 0.5))}>−</button><button aria-label="크게 보기" disabled={z >= 3} onClick={() => setZ((v) => Math.min(3, v + 0.5))}>+</button></div>
  </div>;
}
