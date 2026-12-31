import data from "../data/rules.json" with { type: "json" };

export type Verdict = "맞을 수 있음" | "맞지 않을 수 있음" | "확인 필요" | "확인 불가";

export type Input = {
  projectType: "재개발" | "기타" | "재정비촉진지구" | "모름" | "";
  tenure: "임차" | "소유" | "모름" | "";
  industry: string;
  permitNeed: "필요" | "불필요" | "모름";
  startDate: string;
  /** 가게를 인수하거나 상속받았는지 */
  takeover: "예" | "아니오" | "모름" | "";
  registered: "예" | "아니오" | "";
  regDate: string;
  permit: "있음" | "없음" | "모름" | "";
  permitDate: string;
  buildingUse: "상가용" | "주거용" | "상가와 주거 함께" | "모름" | "";
  unlicensed: "예" | "아니오" | "모름" | "";
  /** 1989년 1월 24일에 이미 무허가 건물이었는지 */
  old1989: "예" | "아니오" | "모름" | "";
  operating: "영업 중" | "휴업 중" | "폐업" | "";
  noticeDate: string;
  /** "날짜를 모릅니다"를 고른 칸 */
  unknown?: string[];
};

export type Result = { id: string; group: string; title: string; law: string; status: string; verified: boolean; verdict: Verdict | null; why: string; prep: string[]; ask: string; links?: { name: string; url: string }[] };

export const RULES_VERSION = data.version;

/** 달력 기준으로 n개월 뒤. 말일을 넘으면 그 달의 말일로 맞춥니다. */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

/** 점검 자체를 하지 않는 이유. docType과 zoneName은 문서에서 읽은 사업 유형과 구역 이름입니다. */
export function stopReasons(i: Input, docType = "", zoneName = ""): string[] {
  const r: string[] = [];
  if (i.projectType === "기타") r.push("이 서비스는 재개발 사업만 점검합니다.");
  if (i.projectType === "재정비촉진지구") r.push("재정비촉진지구는 기준이 되는 공람이 다를 수 있어 점검하지 않습니다.");
  if (i.projectType === "모름") r.push("재개발 사업이 맞는지 먼저 확인해야 합니다.");
  if (i.tenure === "소유") r.push("가게를 소유한 사장님의 보상과 상가 분양은 이 서비스에서 다루지 않습니다. 조합에 문의하세요.");
  if (i.tenure === "모름") r.push("빌린 가게인지 먼저 확인해야 합니다. 임대차계약서가 있는지 찾아보세요.");
  const other = [docType, zoneName].find((x) => /재건축|촉진|소규모|가로\s*주택/.test(x));
  if (i.projectType === "재개발" && other) r.push(`재개발이라고 답하셨는데 문서에는 "${other}"(으)로 적혀 있습니다. ${/촉진/.test(other) ? "재정비촉진지구는 재개발과 기준이 다를 수 있고, 기준이 되는 공람도 다를 수 있습니다." : /가로\s*주택/.test(other) ? "가로주택정비는 재개발과 다른 사업이고, 시행자가 구청·LH 같은 공공인지 조합인지에 따라 보상이 다릅니다. 시행자를 확인하세요." : /소규모/.test(other) ? "소규모 정비사업은 재개발과 근거 법과 기준이 다릅니다." : "이 서비스는 재개발 사업만 점검합니다."} 어느 쪽인지 먼저 확인해야 합니다.`);
  return r;
}

/** 점검은 하되, 서비스가 판단하지 않고 사람에게 확인하라고 넘기는 이유. */
export function holdReasons(i: Input): string[] {
  const r: string[] = [];
  if (!i.noticeDate) r.push("공람 공고일을 모릅니다. 정비구역 지정일로 대신하지 않습니다.");
  return r;
}

type Out = [Verdict, string];
const noNotice: Out = ["확인 불가", "공람 공고일을 알아야 따져 볼 수 있습니다."];
const NO_PERMIT = " 신고나 허가 없이 하던 영업에는 따로 정한 기준(시행규칙 제52조)이 있습니다. 조합에 확인하세요.";
const LAND = " 허가 없이 땅의 모양이나 쓰임을 바꾼 곳이거나 물건을 쌓아 두면 안 되는 곳이면 달라질 수 있으니, 모르면 구청에 확인하세요.";
const blank: Out = ["확인 필요", "아직 답하지 않았거나 모르는 칸이 있습니다."];
// 시행규칙 부칙: 1989년 1월 24일 당시의 무허가 건물은 적법한 건축물로 봅니다. 그 뒤에 생겼다고 답한 경우에만 1년 조건으로 결론 냅니다.
const late = (i: Input, why: string): Out => i.old1989 === "아니오" ? ["맞지 않을 수 있음", why + " 영업보상 요건에 맞지 않을 수 있으니 조합에 확인하세요."] : ["확인 필요", why + " 다만 1989년 1월 24일에 이미 무허가 건물이었다면 기준이 달라질 수 있으니, 언제부터 그랬는지 구청에 확인하세요."];

function evalRule(id: string, i: Input): Out | null {
  // 이보다 앞서 공람한 구역은 기준일을 어느 날로 볼지 팀이 확정하지 못해 결론을 내지 않습니다(수정 요청 3-3).
  if (["B01", "B03", "B04"].includes(id) && i.noticeDate && i.noticeDate < "2012-08-02")
    return ["확인 필요", `공람 공고일(${i.noticeDate})이 2012년 8월 2일보다 앞입니다. 사업시행계획인가 고시일 등 다른 날이 기준일 수 있으니 조합이나 구청에 확인하세요.`];
  switch (id) {
    case "B01":
      if (i.takeover === "예" || i.takeover === "모름") return ["확인 필요", "가게를 인수하거나 상속받았다면 영업을 시작한 때를 어떻게 볼지 확인이 필요합니다. 인수·상속 서류를 챙겨 조합에 확인하세요."];
      if (!i.startDate || !i.takeover) return blank;
      if (!i.noticeDate) return noNotice;
      return i.startDate < i.noticeDate
        ? ["맞을 수 있음", `영업 시작일(${i.startDate})이 공람 공고일(${i.noticeDate})보다 앞입니다. 영업에 필요한 사람과 시설을 갖추고 있는지도 확인하세요.`]
        : ["맞지 않을 수 있음", `영업 시작일(${i.startDate})이 공람 공고일(${i.noticeDate})과 같거나 뒤입니다. 영업보상 요건에 맞지 않을 수 있으니 조합에 확인하세요.`];
    case "B02":
      if (!i.registered) return blank;
      if (i.unlicensed === "예") return null; // 무허가 건물의 사업자등록은 B04에서 봅니다.
      if (i.registered === "아니오") return ["확인 필요", "사업자등록을 하지 않았다고 답하셨습니다. 어떤 자료로 영업 사실을 확인하는지 조합에 물어보세요."];
      // 3개월은 법이 아니라 팀이 정한 기준입니다(규칙표 v1.1).
      if (i.regDate && i.startDate && (i.regDate > addMonths(i.startDate, 3) || i.startDate > addMonths(i.regDate, 3)))
        return ["확인 필요", `사업자등록일(${i.regDate})과 영업 시작일(${i.startDate})이 3개월 넘게 다릅니다. 영업 사실을 보여 줄 자료를 준비하세요.`];
      return ["맞을 수 있음", `사업자등록을 했다고 답하셨습니다${i.regDate ? `(등록일 ${i.regDate})` : ""}.`];
    case "B03":
      if (i.permitNeed === "불필요") return ["맞을 수 있음", "신고가 필요 없는 업종으로 분류되어 있습니다."];
      if (i.permitNeed === "모름") return ["확인 필요", "이 업종에 영업신고나 허가가 필요한지 확인하지 못했습니다."];
      if (!i.permit) return blank;
      if (i.permit === "모름") return ["확인 필요", "영업신고증이나 허가증이 있는지 먼저 확인해 주세요."];
      if (i.permit === "없음") return ["확인 필요", "영업신고(허가)가 필요한 업종인데 없다고 답하셨습니다." + NO_PERMIT];
      if (!i.takeover) return blank;
      // 전 주인의 신고일이 내 신고일처럼 쓰이지 않게 합니다(규칙표 v1.6).
      if (i.takeover !== "아니오") return ["확인 필요", "가게를 넘겨받았거나 상속받았다면 신고증에 전 주인 때의 날짜가 있을 수 있습니다. 내 이름으로 바꾸는 신고를 했는지 구청에 확인하세요. 음식점은 넘겨받은 사람이 영업자의 지위를 이어받고, 1개월 안에 신고해야 합니다(식품위생법 제39조). 보상 요건까지 이어받는지는 조합에 따로 확인하세요."];
      if (!i.permitDate) return ["확인 필요", "신고(허가)를 받은 날짜를 알아야 따져 볼 수 있습니다."];
      if (!i.noticeDate) return ["확인 필요", "신고(허가)를 공람 공고일보다 먼저 받았는지 봐야 하는데, 공람 공고일을 모릅니다."];
      return i.permitDate < i.noticeDate
        ? ["맞을 수 있음", `신고(허가)일(${i.permitDate})이 공람 공고일(${i.noticeDate})보다 앞입니다. 신고한 내용대로 영업하고 있는지도 확인하세요.`]
        : ["확인 필요", `신고(허가)일(${i.permitDate})이 공람 공고일(${i.noticeDate})과 같거나 뒤입니다.` + NO_PERMIT];
    case "B04":
      if (i.unlicensed === "예") {
        if (!i.takeover) return blank;
        if (i.takeover !== "아니오") return ["확인 필요", "무허가 건물의 가게를 넘겨받았거나 상속받았다면 사업자등록과 영업을 시작한 때를 어떻게 볼지 확인이 필요합니다. 인수·상속 서류를 챙겨 조합에 확인하세요."];
        if (!i.registered) return blank;
        if (i.registered === "아니오") return late(i, "무허가 건물을 빌린 경우 사업자등록을 한 지 1년이 넘었는지 봅니다. 등록하지 않았다고 답하셨습니다.");
        if (!i.regDate || !i.startDate || !i.noticeDate) return ["확인 필요", "무허가 건물을 빌린 경우 공람 공고일 1년 전부터 사업자등록을 하고 영업했는지 봅니다. 아직 모르는 날짜가 있습니다."];
        if (addMonths(i.regDate, 12) > i.noticeDate) return late(i, `무허가 건물을 빌린 경우의 기준입니다. 사업자등록일(${i.regDate})이 공람 공고일(${i.noticeDate})보다 1년 이상 앞서지 않습니다.`);
        // 원문이 "1년 이전부터 등록을 하고 행하고 있는 영업"이라, 영업만 늦게 시작했으면 결론 내지 않습니다.
        if (addMonths(i.startDate, 12) > i.noticeDate) return ["확인 필요", "사업자등록은 공람 공고일보다 1년 이상 앞서지만 영업 시작일은 그렇지 않습니다."];
        return ["맞을 수 있음", `무허가 건물을 빌린 경우의 기준입니다. 공람 공고일(${i.noticeDate})보다 1년 이상 앞서 사업자등록(${i.regDate})을 하고 영업했습니다.${LAND}`];
      }
      if (!i.unlicensed || !i.buildingUse) return blank;
      if (i.unlicensed === "모름" || i.buildingUse === "모름") return ["확인 필요", "건축물대장에서 건물 용도와 허가 여부를 확인해 주세요."];
      if (i.buildingUse === "주거용") return ["확인 필요", "주거용 건물에서 영업하고 계십니다. 용도에 맞게 쓰는 것인지 확인이 필요합니다."];
      if (i.buildingUse === "상가와 주거 함께") return ["확인 필요", "상가와 주택이 함께 있는 건물입니다. 가게 자리의 용도가 무엇인지 건축물대장에서 확인해 주세요."];
      return ["맞을 수 있음", "상가로 쓸 수 있는 건물이라고 답하셨습니다." + LAND];
    case "B05":
      if (!i.operating) return blank;
      if (i.operating === "폐업") return ["확인 필요", "문을 닫았다고 답하셨습니다. 문을 닫은 때와 이유에 따라 달라질 수 있으니 조합에 확인하세요."];
      if (i.operating === "휴업 중") return ["확인 필요", "쉬는 기간이 있으면 계속 영업으로 볼지 확인이 필요합니다."];
      return ["맞을 수 있음", "지금 영업 중이라고 답하셨습니다. 공람 공고일 뒤에 오래 문을 닫은 적이 있으면 조합에 확인하세요."];
  }
  return null;
}

/** 원문 대조가 끝나지 않은 규칙은 결론을 내보내지 않습니다. showUnverified는 개발·시험용입니다. */
export function check(i: Input, showUnverified = false): Result[] {
  return data.rules.flatMap((r) => {
    const out = evalRule(r.id, i);
    if (!out) return [];
    const verified = r.status === "원문 확인";
    const show = verified || showUnverified;
    return [{ ...r, verified, verdict: show ? out[0] : null, why: show ? out[1] : "" }];
  });
}

export type State = "NEED_INFO" | "CONFIRM" | "RESULT" | "HOLD" | "ERROR";

/** 돈·소송·분양 질문은 답을 만들지 않고 멈춥니다. */
export function answerQuestion(q: string): { state: State; text: string } {
  if (/소송|승소|이길|위법|불법|고소|고발/.test(q)) return { state: "HOLD", text: "법률 판단은 이 서비스가 하지 않습니다. 변호사나 대한법률구조공단 같은 상담 창구에 물어보세요." };
  if (/분양/.test(q)) return { state: "HOLD", text: "상가 분양 순위는 이 서비스에서 다루지 않습니다. 조합에 확인하세요." };
  if (/주거\s*이전비|이사비/.test(q)) return { state: "HOLD", text: "주거이전비와 이사비는 이 서비스에서 확인하지 않습니다. 조합이나 구청에 따로 확인하세요." };
  if (/얼마|금액|보상금|보상액|몇\s*만|원\s*(정도|나오|받)/.test(q)) return { state: "HOLD", text: "금액은 이 서비스가 계산하거나 짐작하지 않습니다. 영업보상은 감정평가를 거쳐 정해집니다. 산정 방법과 일정을 조합에 물어보고, 금액이 걱정되면 전문가 상담을 받아 보세요." };
  if (/(어디|어느).*(좋|나아|낫)/.test(q)) return { state: "RESULT", text: "한 곳을 정해 드리지는 않습니다. '옮길 동네'에서 고른 조건에 가까운 순서와 이유를 보고, 직접 가 본 뒤 정하세요." };
  return { state: "HOLD", text: "이 질문에는 확인된 근거로 답할 수 없습니다. 조합이나 구청 정비사업 담당 부서에 물어보세요." };
}
