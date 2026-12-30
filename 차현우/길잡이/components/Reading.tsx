"use client";
import { useEffect, useRef } from "react";
import type { Extraction } from "@/lib/extract";

const SHOWN = [["zoneName", "구역 이름"], ["noticeDate", "공람 공고일"], ["stage", "사업 단계"]] as const;

/** 문서를 읽는 동안 보여 줍니다. 찾은 값은 판독이 끝난 뒤에 받은 실제 값입니다. */
export default function Reading({ url, onBroken, message, note, found, children }: { url?: string; onBroken?: () => void; message: string; note: string; found: Extraction | null; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollIntoView({ block: "center" }); }, []);
  const percent = /(\d+)%/.exec(message)?.[1];
  return (
    <div className="read" ref={box}>
      <div className="read-view" data-done={found ? "" : undefined} aria-hidden="true">
        {url ? <img src={url} alt="" onError={onBroken} /> : children ?? <div className="read-blank"><s /><s /><s /><s /><s /></div>}
      </div>
      <p>{found ? "다 읽었습니다. 찾은 값입니다." : message}</p>
      {percent && !found && <div className="read-bar" aria-hidden="true"><i style={{ transform: `scaleX(${Number(percent) / 100})` }} /></div>}
      {found && <dl>{SHOWN.map(([k, name], n) => <div key={k} style={{ "--n": n } as React.CSSProperties}><dt>{name}</dt><dd>{found[k].value ?? "찾지 못했습니다"}</dd></div>)}</dl>}
      <p className="small">{note}</p>
    </div>
  );
}
