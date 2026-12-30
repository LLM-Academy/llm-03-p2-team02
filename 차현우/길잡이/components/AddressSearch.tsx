"use client";
import { useEffect, useRef, useState } from "react";

type Picked = { roadAddress: string; jibunAddress: string };
type Postcode = new (o: { oncomplete: (d: Picked) => void; onresize: (s: { height: number }) => void; width: string; height: string }) => { embed: (el: HTMLElement) => void };
const SRC = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

// 스크립트를 두 번 불러오면 고른 주소가 돌아오지 않으므로 한 번만 부릅니다. 실패하면 다음에 다시 부릅니다.
let script: Promise<Postcode> | null = null;
const loadPostcode = () => (script ??= new Promise<Postcode>((ok, no) => {
  const tag = document.createElement("script");
  const fail = () => { script = null; tag.remove(); no(new Error("POSTCODE")); };
  tag.src = SRC;
  tag.onload = () => { const P = (window as unknown as { kakao?: { Postcode?: Postcode } }).kakao?.Postcode; if (P) ok(P); else fail(); };
  tag.onerror = fail;
  document.head.append(tag);
}));

/** 카카오 우편번호 서비스를 화면 안에 끼워 넣습니다. 키가 필요 없습니다. */
export default function AddressSearch({ onPick, onFail }: { onPick: (road: string, lot: string) => void; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const done = useRef({ onPick, onFail });
  useEffect(() => { done.current = { onPick, onFail }; });

  useEffect(() => {
    let off = false;
    loadPostcode().then((Postcode) => {
      if (off || !box.current) return;
      new Postcode({
        oncomplete: (d) => done.current.onPick(d.roadAddress, d.jibunAddress),
        onresize: (s) => { if (box.current) box.current.style.height = s.height + "px"; },
        width: "100%", height: "100%",
      }).embed(box.current);
      setReady(true);
    }).catch(() => { if (!off) done.current.onFail(); });
    return () => { off = true; };
  }, []);

  return (
    <>
      {/* 안내 문구를 창 위에 두면, 문구가 사라질 때 창이 움직여 누른 자리가 어긋납니다. */}
      <div ref={box} className="postcode" />
      {!ready && <p className="notice">주소 검색을 여는 중입니다.</p>}
    </>
  );
}
