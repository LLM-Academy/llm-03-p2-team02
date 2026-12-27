/** 선정 배경과 검증 범위. 고객의 상품 선택 흐름과 떼어 놓은 설명 화면이다. 확인한 것과 가설을 섞지 않는다 */
const A = ({ href, children }: { href: string; children: string }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>
export function About() {
  return <><section className="top"><div className="wrap"><h1>선정 배경과 <i>검증 범위</i></h1><p className="plate">부산 국제시장 일대 소규모 패션잡화점의 고객 반응 데이터를 활용한 상품 기획전 개선</p></div></section>
    <div className="wrap sheetlike about">
      <section><h2>공식 자료로 확인한 사실</h2><ul>
        <li>국제시장의 품목에 의류, 가방, 악세사리, 가죽제품, 일반잡화류가 있습니다. 주변 시장에도 옷, 가방, 가죽 제품 상가가 가깝습니다. <A href="https://www.bsjunggu.go.kr/board/view.junggu?boardId=LIFE&dataSid=56208&menuCd=DOM_000000205002001000&startPage=1">부산 중구청 국제시장 소개</A></li>
        <li>부산경제진흥원은 2026년에 만 40세 이상 부산 소상공인 30개사를 대상으로 온라인 판로 확대와 디지털 전환 교육생을 모집했습니다. 교육 내용에 상세페이지와 사진 보정, 온라인 판매와 홍보가 있습니다. <A href="https://bepa.kr/kor/view.do?idx=19457&no=1502&state=ing&view=view">모집 공고</A></li></ul>
        <p className="hint">지역과 업종을 고른 배경입니다. 특정 가게의 재고 문제나 이 서비스가 필요하다는 증거는 아닙니다.</p></section>
      <section><h2>우리 팀의 문제 가설</h2><p>점주가 상품별 고객 반응과 교체 이유를 체계적으로 정리하기 어려워, 다음 기획전에서 무엇을 바꿀지 판단할 근거가 부족하다고 봤습니다. 현장 조사로 확인하지 않았습니다.</p></section>
      <section><h2>실제로 만든 기능</h2><ul><li>상품 등록과 음악 테마 기획전 구성</li><li>옷 색, 스타일, 예산에 맞춘 소품 조합과 고정, 교체. 정해 둔 규칙으로 추천하며 음악 취향을 예측하지 않습니다</li><li>교체 이유 질문(답은 선택), 상품별 집계, 변경 메모, 다음 구성 수정, CSV 저장</li><li>상품 소개 초안을 AI에게 받는 보조 기능. 별도 서버가 필요하며 실제 AI의 답은 아직 확인하지 못했습니다. 파일로 열면 팀이 작성한 예시 제안만 볼 수 있습니다</li></ul></section>
      <section><h2>데이터가 저장되는 곳</h2><p>한 브라우저에서 상품, 행동 기록, 집계를 확인하는 프로토타입입니다. 고객 휴대폰의 기록이 점주의 다른 컴퓨터로 모이지 않습니다. 여러 기기에서 쓰려면 공용 DB, 점주 로그인, 서버의 재고 확인을 나중에 개발해야 합니다.</p></section>
      <section><h2>내부에서 점검한 것</h2><p>시연 데이터로 자동 점검을 해, 교체 이유가 점주 화면에 모이고 점주가 구성을 고치면 다음 조합이 달라지는 것까지 작동했습니다. 실제 고객 검증이 아닙니다. 팀원이 가설 페르소나 역할을 맡는 내부 사용성 점검은 아직 기록이 없습니다.</p></section>
      <section><h2>아직 확인하지 못한 것</h2><ul><li>실제 점주가 이 문제를 겪는지, 이 도구를 쓰려고 하는지</li><li>실제 점주가 반응을 읽고 다음 구성을 정할 수 있는지</li><li>고객이 상품을 바꾸거나 사지 않은 진짜 원인. 교체 이유는 고객이 골라 준 답일 뿐입니다</li><li>구매, 매출, 재고에 주는 영향</li></ul></section>
      <a className="btn line" href="#home">처음 화면으로</a>
    </div></>
}
