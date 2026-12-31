// 고친 세 상황을 눈으로 봅니다: npm run demo (가짜 AI라 키가 필요 없습니다)
import { createRunTurn } from "../src/graph.ts";
import type { Turn } from "../src/core.ts";

const run = createRunTurn({
  readPaper: async () => ({ "보낸 사람": { value: "조합", sure: false }, "기한": { value: "2027-01-05", sure: true } }),
  rulings: async () => ({ similar: [], opposite: null, ask: [] }),
  moves: async () => ({ dongs: [], industries: [], origin: "", asof: { store: "", visit: null } }),
  today: () => "2026-12-31",
});
const yes = (v: string) => ({ v, s: "확인" as const });
const paper = { type: "종이" as const, data: "x", mime: "image/png" };

async function scene(title: string, sheet: Turn["sheet"], events: [string, Turn["event"]][]) {
  console.log(`\n■ ${title}`);
  let state: Turn = { event: { type: "시작" }, consent: { words: false, photo: true }, sheet, asked: [], blurry: [] };
  for (const [label, event] of events) {
    const { screen, sheet, asked, blurry } = await run({ ...state, event });
    state = { ...state, sheet, asked, blurry };
    console.log(`  ${label}\n    → ${JSON.stringify(screen)}`);
  }
}
const base = { "재결서·소장": yes("아니에요"), "사업 종류": yes("재개발"), "권리": yes("빌렸어요"), "공탁": yes("아니에요") };

await scene("1. 판례 탭에서 재결서를 받았다고 답함", { "요구": yes("가게 비우기") }, [
  ["받았어요", { type: "답", cell: "재결서·소장", value: "받았어요", tab: "판례" }],
  ["전화 안내를 보고 판례 탭으로 돌아감", { type: "열기", tab: "판례" }],
]);
await scene("2. 새 종이의 기한이 전에 확인한 기한과 다름", { ...base, "보낸 사람": yes("조합"), "기한": yes("2027-03-31") }, [
  ["새 종이를 찍음", paper],
  ["1월 5일을 고름", { type: "답", cell: "기한", value: "2027-01-05" }],
]);
await scene("3. 흐리게 읽힌 보낸 사람을 확인하지 않고 나중에", base, [
  ["종이를 찍음", paper],
  ["나중에", { type: "나중에" }],
  ["오늘 탭", { type: "열기", tab: "오늘" }],
]);
