# 분홍튤립 에이전트 모듈

2026-12-31 · 제안(팀 합의 전) · 화면 문구는 모두 사람 확인 전

화면에서 무엇을 누를 때마다 한 번 돌고, 다음 화면 하나를 돌려줍니다. AI는 듣고 읽기만 하고, 무엇을 묻고 보여 줄지는 코드가 정합니다.

## LangGraph를 고른 이유

기준: [LangChain 공식 문서 「Runtimes, frameworks, and harnesses」](https://docs.langchain.com/oss/python/concepts/products) (2026-12-31 확인)

| 문서의 기준 | 도구 | 우리 기획 |
|---|---|---|
| 흐름을 낮은 수준에서 세밀하게 정해야 함 | LangGraph | **맞음.** 질문 순서, 한 장, 판례 보여 주기를 코드가 정함 |
| 정해진 단계와 AI 단계를 섞음 | LangGraph | **맞음.** 듣기·읽기만 AI |
| 오래 돌며 상태를 잃지 않아야 함 | LangGraph | 해당 없음. 한 번 누를 때 한 번 돌고, 사건표는 브라우저에 남음 |
| 배포용 운영 기반이 필요 | LangGraph | 지금은 해당 없음 |
| 에이전트를 빨리 만들기, 모델·도구 반복의 표준 틀 | LangChain | 맞지 않음. AI가 도구를 골라 반복하지 않음 |
| 복잡한 일을 스스로 계획, 파일·명령 도구 | Deep Agents | 맞지 않음 |

LangChain의 에이전트 층은 쓰지 않습니다. Gemini는 `fetch`로 부릅니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `src/content.ts` | 보기와 문구 |
| `src/core.ts` | 사건표 합치기, 질문 순서, 오늘의 한 장 |
| `src/steps.ts` | 듣기, 읽기, 동네, 판례 |
| `src/graph.ts` | LangGraph로 잇기. 앱 서버는 `createRunTurn`만 부름 |
| `src/adapters.ts` | Gemini, 판례 벡터 DB(`차현우/판례/벡터DB`), 동네 자료(Supabase 표 또는 `이성한/길잡이/out/dong_table.json`) |

`npm test`로 시험하고 `npm run typecheck`로 타입을 검사합니다. 시험은 가짜 AI와 가짜 DB를 씁니다.

```mermaid
flowchart TD
  S([입력 + 사건표]) -->|말| A[듣기 AI] --> M[반영]
  S -->|종이| B[읽기 AI] --> M
  S -->|단추| M
  M --> Q[질문흐름] & T[오늘의한장] & D[옮길동네] & P[판례] & G[보따리] --> E([화면 하나 + 새 사건표])
```

## 앱 서버에서 쓰기

```ts
import pg from "pg";
import { createRunTurn } from "./src/graph.ts";
import { caseRulings, gemini, supabaseMoves } from "./src/adapters.ts";

// pg는 앱에서 설치합니다. 두 DB가 같은 Supabase 프로젝트인지는 확인 전이라 주소를 따로 받습니다.
const cases = new pg.Pool({ connectionString: process.env.DATABASE_URL }); // 판례
const dongs = new pg.Pool({ connectionString: process.env.DONG_DATABASE_URL }); // 동네
const ai = gemini(process.env.GEMINI_API_KEY!);
const run = createRunTurn({
  listen: ai.listen,
  readPaper: ai.readPaper,
  rulings: caseRulings(cases, ai.embed),
  moves: supabaseMoves(dongs, new URL("../../../이성한/길잡이/out/dong_table.json", import.meta.url)),
});
// turn = { event, consent, sheet, asked, blurry }
const { screen, sheet, asked, blurry, notice } = await run(turn);
```

## 아직 안 된 것

- 앱 화면과의 연결
- 실제 Gemini와 실제 판례 DB로는 돌려 보지 않았습니다.
- 확인을 마친 판결이 없어 판례는 "아직 없어요"만 나옵니다.
- 옮길 동네는 재개발이 없다고 확인된 동만 씁니다(62개 중 15개). Supabase 표에는 이 값이 없어 JSON 파일에서 가져옵니다. Supabase 연결(`supabaseMoves`)은 실제 DB로 돌려 보지 않았습니다.
- 앱(`차현우/길잡이`)은 고치지 않았습니다. "이전" 단추는 브라우저가 앞 차례의 값을 되돌립니다. 알림은 넣지 않았습니다.
- 동네까지의 거리는 늘 중동5구역에서 잽니다. 다른 구역의 가게에는 맞지 않습니다.
- 앱에서 LangSmith 추적(`LANGSMITH_TRACING`)을 켜지 마세요. 말과 사진이 다른 서비스로 나갑니다.
