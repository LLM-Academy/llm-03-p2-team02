"use client";

export default function MerchantError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <h1>화면을 열지 못했습니다</h1>
      <p>저장한 내용은 그대로 있습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.</p>
      <button type="button" onClick={() => retry()}>다시 열기</button>
    </>
  );
}
