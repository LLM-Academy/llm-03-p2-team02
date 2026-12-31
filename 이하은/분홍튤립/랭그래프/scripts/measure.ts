// 효과 문서의 수치를 다시 만드는 코드: node scripts/measure.ts
import { createRunTurn } from "../src/graph.ts";
import { apply, card, type Turn, type Sheet } from "../src/core.ts";
import { neighborhoods, render, type Deps } from "../src/steps.ts";
import { jsonMoves } from "../src/adapters.ts";

const moves = jsonMoves(new URL("../../../../이성한/길잡이/out/dong_table.json", import.meta.url));
const calls = { listen: 0, readPaper: 0, rulings: 0 };
const deps: Deps = {
  listen: async () => (calls.listen++, { "보낸 사람": { value: "조합", quote: "조합" } }),
  readPaper: async () => (calls.readPaper++, { "보낸 날": { value: "2026-12-28", sure: true } }),
  rulings: async () => (calls.rulings++, { similar: [], opposite: null, ask: [] }),
  moves,
};
const base: Turn = { event: { type: "시작" }, consent: { words: true, photo: true }, sheet: {}, asked: [], blurry: [] };

// 1. 화면설계를 한 바퀴 도는 시연 한 번의 AI 호출
const answer = (cell: string, value: string): Turn["event"] => ({ type: "답", cell, value });
const session: Turn["event"][] = [
  { type: "시작" }, { type: "말", text: "조합에서 비우래요" },
  answer("재결서·소장", "아니에요"), answer("사업 종류", "재개발"), answer("권리", "빌렸어요"),
  { type: "종이", data: "x", mime: "image/png" }, { type: "종이 확인" },
  answer("보상 이야기", "아직이요"), answer("연 방법", "직접 차렸어요"), answer("지금 영업", "영업 중이에요"), answer("건물 용도", "상가예요"),
  { type: "열기", tab: "내 정리" }, { type: "열기", tab: "서류" }, { type: "열기", tab: "전화" },
  answer("업종", "카페"), { type: "열기", tab: "동네", km: 2, by: "사람 많음" },
  answer("요구", "가게 비우기"), answer("공탁", "아니에요"), { type: "열기", tab: "판례", confirmed: true },
];
const run = createRunTurn(deps);
let state = base;
let last = "";
for (const event of session) {
  const r = await run({ ...state, event });
  state = { ...state, sheet: r.sheet, asked: r.asked, blurry: r.blurry };
  last = r.screen.kind;
}
console.log("1 차례", session.length, "호출", calls, "마지막 화면", last);

// 2. 오늘의 한 장: 가능한 사건표를 모두 넣어 봅니다
const cells = (values: string[], statuses: ("들음" | "확인")[]) => [undefined, ...values.flatMap((v) => statuses.map((s) => ({ v, s: v === "모르겠어요" && s === "확인" ? ("알아볼 것" as const) : s })))];
const space: [string, ReturnType<typeof cells>][] = [
  ["재결서·소장", cells(["받았어요", "아니에요", "모르겠어요"], ["들음", "확인"])],
  ["사업 종류", cells(["재개발", "재건축", "모르겠어요"], ["들음", "확인"])],
  ["권리", cells(["빌렸어요", "내 건물이에요", "모르겠어요"], ["들음", "확인"])],
  ["보낸 사람", cells(["조합", "건물주", "모르겠어요"], ["확인"])],
  ["공탁", cells(["맡겼대요", "아니에요", "모르겠어요"], ["확인"])],
];
let sheets: Sheet[] = [{}];
for (const [k, options] of space) sheets = sheets.flatMap((s) => options.map((c) => (c ? { ...s, [k]: c } : s)));
const calm = sheets.filter((s) => card(s).id === "기본");
const bad = calm.filter((s) => s["사업 종류"]?.v !== "재개발" || s["권리"]?.v !== "빌렸어요" || s["재결서·소장"]?.v !== "아니에요" || ["맡겼대요", "모르겠어요"].includes(s["공탁"]?.v ?? "") || ["건물주", "모르겠어요"].includes(s["보낸 사람"]?.v ?? "") || [s["사업 종류"], s["권리"], s["재결서·소장"]].some((c) => c?.s !== "확인"));
console.log("2 조합", sheets.length, "서둘러 비우지 마세요", calm.length, "금지 조건에서 나온 것", bad.length);

// 3. 옮길 동네: 화면설계 12쪽의 숫자와 대조
const m = await moves();
const drawn: [number, "사람 많음" | "카페 모임" | "카페 적음", string][] = [
  [2, "사람 많음", "좌4동:5397,좌1동:4658,좌2동:4291"],
  [5, "카페 모임", "재송1동:74,송정동:44,좌1동:41"],
  [2, "카페 적음", "좌3동:10,좌4동:21,좌2동:40"],
];
for (const [km, by, want] of drawn) {
  const got = neighborhoods(m.dongs, { km, by, industry: "카페", origin: m.origin }).map((d) => `${d.dong_name}:${by === "사람 많음" ? d.visit_pop : d.sub_counts["카페"]}`).join(",");
  console.log("3", km, by, got === want ? "같음" : `다름 ${got}`);
}
console.log("3 동", m.dongs.length, "쓸 수 있는 동", m.dongs.filter((d) => d.redev_overlap === false).length);

// 4. LangGraph를 거치는 비용: 같은 단추 누르기를 그래프 있이/없이
const press: Turn = { ...base, event: answer("권리", "빌렸어요") };
const time = async (f: () => Promise<unknown>) => { for (let i = 0; i < 200; i++) await f(); const t = performance.now(); for (let i = 0; i < 5000; i++) await f(); return (performance.now() - t) / 5000; };
for (let i = 0; i < 3; i++) console.log("4 ms 직접", (await time(() => render(apply(press), deps))).toFixed(4), "그래프", (await time(() => run(press))).toFixed(4));
