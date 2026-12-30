import { check } from "../src/lib/rules";
import { guessKind, readByRule } from "../src/lib/docs";
const base = { notice: { project: "주택재개발사업", zone: "가상1구역", baseDate: "2021-05-10", dueDate: "2027-01-15" }, biz: { shop: "가", owner: "김가상", openDate: "2019-03-02", address: "부산광역시 예시구 바다로 12, 1층" }, lease: { tenant: "김가상", address: "부산 예시구 바다로 12 1층", startDate: "2019-03-02" } };
const no = { permit: "no", illegal: "no" } as const;
type P = Partial<Record<keyof typeof base, object>>;
const run = (p: P, a: any = no, today = "2026-12-30") => { const x: any = structuredClone(base); for (const k in p) Object.assign(x[k], (p as any)[k]); return check(x, x, today, a).filter((f) => f.level !== "ok").map((f) => f.id).sort().join(); };
const T: [string, string, string][] = [
  ["문제 없음", run({}), ""], ["재건축", run({ notice: { project: "재건축사업" } }), "project"], ["가로주택", run({ notice: { project: "가로주택정비사업" } }), "project"],
  ["촉진지구", run({ notice: { zone: "가상촉진4구역" } }), "promo"], ["2012-08-01 공고", run({ notice: { baseDate: "2012-08-01" } }), "old"], ["2012-08-02 공고 뒤 개업", run({ notice: { baseDate: "2012-08-02" } }), "lease,open"],
  ["개업일이 기준일과 같음", run({ biz: { openDate: "2021-05-10" } }), "open"], ["개업일이 하루 전", run({ biz: { openDate: "2021-05-09" } }), ""], ["계약만 새로 함", run({ lease: { startDate: "2023-03-02" } }), "lease"],
  ["주소 다름", run({ lease: { address: "부산광역시 예시구 바다로 21, 1층" } }), "address"], ["도로명과 지번", run({ lease: { address: "부산 예시구 예시동 33-1" } }), "address"], ["이름 다름", run({ lease: { tenant: "정다름" } }), "name"],
  ["마감 지남", run({}, no, "2027-01-16"), "due"], ["마감 7일 전", run({}, no, "2027-01-08"), "due"], ["마감 8일 전", run({}, no, "2027-01-07"), ""], ["빈칸", run({ biz: { openDate: "" } }), "missing"],
  ["허가 업종", run({}, { permit: "yes", illegal: "no" }), "permit"], ["무허가 건물", run({}, { permit: "no", illegal: "yes" }), "illegal"], ["둘 다 모름", run({}, { permit: "unknown", illegal: "unknown" }), "illegal,permit"],
];
let ok = 0; for (const [n, g, w] of T) { if (g === w) ok++; else console.log("틀림", n, "결과", g, "기대", w); }
console.log(`규칙 시험 ${ok}/${T.length}`);
const free = ["정비구역 지정을 위한 주민공람은 2021. 5. 10.에 공고하였습니다.", "우리 구역은 2021년 5월 10일 공람 공고를 마쳤습니다.", "기준일(공람공고일)은 2021.5.10.입니다.", "2021-05-10자 공람공고 당시 영업 중인 분이 대상입니다.", "공람공고일 : 2021년 5월 10일"];
console.log(`문장으로 풀어 쓴 안내문에서 기준일 읽기(AI 없이) ${free.filter((t) => readByRule("notice", t).fields.baseDate === "2021-05-10").length}/${free.length}`);

const g: [string, string][] = [["사업자등록증 개업연월일 사업장소재지", "biz"], ["상가 임대차계약서 임대인 임차인 보증금", "lease"], ["영업보상 안내 공람공고일 조합 제출서류: 사업자등록증, 임대차계약서", "notice"], ["영수증 합계 12,000원", "null"]];
console.log(`서류 종류 고르기 ${g.filter(([t, w]) => String(guessKind(t)) === w).length}/${g.length}`);
const e: any = { notice: base.notice, biz: base.biz, lease: { tenant: "", address: "", startDate: "" } };
console.log("계약서 없음:", check(e, e, "2026-12-30", no, ["lease"]).filter((f) => f.level !== "ok").map((f) => f.id).join() === "no-lease" ? "통과" : "실패");
