# 분홍튤립 랭그래프

한 장 구조도: [문서/랭그래프_구조도-2026-12-31.png](문서/랭그래프_구조도-2026-12-31.png)

설명 문서는 [문서/](문서/)에 있습니다: [에이전트 구조](문서/랭그래프_에이전트_설명-2026-12-31.md), [설계](문서/랭그래프_구조_설계-2026-12-31.md), [효과 수치](문서/랭그래프_효과_수치-2026-12-31.md). 같은 이름의 PDF도 있습니다.

2026-12-31 · 제안(팀 합의 전) · 화면 문구는 모두 사람 확인 전

화면에서 무엇을 누를 때마다 한 번 돌고, 다음 화면 하나를 돌려줍니다. ① 옮길 동네 상담은 AI 에이전트이고(`src/agent.ts`), ② 판례를 비롯한 나머지는 코드가 정합니다. 상담에서 AI는 무엇을 물을지, 언제 어떤 조건으로 찾을지, 어떻게 설명할지를 정하고, 순위·재개발 동 제외·경고·설명 검사는 코드가 합니다.

## LangGraph를 고른 이유

기준: [LangChain 공식 문서 「Runtimes, frameworks, and harnesses」](https://docs.langchain.com/oss/python/concepts/products) (2026-12-31 확인)

| 문서의 기준 | 도구 | 우리 기획 |
|---|---|---|
| 흐름을 낮은 수준에서 세밀하게 정해야 함 | LangGraph | **맞음.** 질문 순서, 한 장, 판례 보여 주기를 코드가 정함 |
| 정해진 단계와 AI 단계를 섞음 | LangGraph | **맞음.** 듣기·읽기만 AI |
| 오래 돌며 상태를 잃지 않아야 함 | LangGraph | 해당 없음. 한 번 누를 때 한 번 돌고, 사건표는 브라우저에 남음 |
| 배포용 운영 기반이 필요 | LangGraph | 지금은 해당 없음 |
| 에이전트를 빨리 만들기, 모델·도구 반복의 표준 틀 | LangChain | 쓰지 않음. 동네 상담의 도구가 하나라 그래프 노드 두 개로 충분 |
| 복잡한 일을 스스로 계획, 파일·명령 도구 | Deep Agents | 맞지 않음 |

LangChain의 에이전트 층은 쓰지 않습니다. Gemini는 `fetch`로 부릅니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `src/content.ts` | 보기와 문구 |
| `src/core.ts` | 사건표 합치기, 질문 순서, 오늘의 한 장 |
| `src/steps.ts` | 듣기, 읽기, 동네, 판례 |
| `src/agent.ts` | ① 동네 상담 에이전트 (도구 최대 3번) |
| `src/graph.ts` | LangGraph로 잇기. 앱 서버는 `createRunTurn`만 부름 |
| `src/adapters.ts` | Gemini, 판례 벡터 DB(`차현우/판례/벡터DB`), 동네 자료(Supabase 표, 시험용은 `이성한/길잡이/out/dong_table.json`) |

`npm test`로 시험하고 `npm run typecheck`로 타입을 검사합니다. 시험은 가짜 AI와 가짜 DB를 씁니다.

```mermaid
flowchart TD
  S([입력 + 사건표]) -->|말| A[듣기 AI] --> M[반영]
  S -->|종이| B[읽기 AI] --> M
  S -->|단추| M
  S -->|동네 상담| A
  M -->|동네 상담| X[동네에이전트 AI] <-->|최대 3번| Y[동네도구]
  X --> E
  M --> Q[질문흐름] & T[오늘의한장] & D[옮길동네] & P[판례] & G[보따리] --> E([화면 하나 + 새 사건표])
```

## 앱 서버에서 쓰기

```ts
import pg from "pg";
import { createRunTurn } from "./src/graph.ts";
import { caseRulings, gemini, supabaseMoves } from "./src/adapters.ts";

// pg는 랭그래프/에 설치해 두었습니다. 판례와 동네 자료는 서로 다른 Supabase 프로젝트라 주소를 따로 받습니다.
const cases = new pg.Pool({ connectionString: process.env.DATABASE_URL }); // 판례
const dongs = new pg.Pool({ connectionString: process.env.DONG_DATABASE_URL }); // 동네
const ai = gemini(process.env.GEMINI_API_KEY!);
const run = createRunTurn({
  listen: ai.listen,
  readPaper: ai.readPaper,
  rulings: caseRulings(cases, ai.embed),
  moves: supabaseMoves(dongs),
  guide: ai.guide, // 빠지면 동네 상담이 단추 화면으로 돌아갑니다
});
// turn = { event, consent, sheet, asked, blurry }
// 상담: event = { type: "동네 상담", text, history: [{ who: "사장님" | "도우미", text }] }
const { screen, suggest, sheet, asked, blurry, notice } = await run(turn); // suggest: "판례" | "동네" 권하기
```

## 아직 안 된 것

- 동네 상담의 도구는 "동네 찾기" 하나입니다. 학교 자료는 아직 없습니다.
- AI 설명 검사는 숫자, 동 이름, 정해 둔 낱말을 봅니다. 틀린 표현을 모두 막지는 못합니다.
- 앱 화면과의 연결
- 실제 Gemini와 실제 판례 DB로는 돌려 보지 않았습니다.
- 판결 파일에는 비우기 판결 5건에 사람 확인 표시가 있습니다(2026-12-31, 차현우). 나머지는 확인 전이라 보여 주지 않습니다. 실제 판례 DB에 연결해 확인하지는 않았습니다.
- 옮길 동네는 재개발이 없다고 확인된 동만 씁니다(이성한 님 JSON 기준 62개 중 15개, 팀 통합표와 Supabase 내보내기 기준으로는 20개). Supabase `dongs` 표에 `dist_km`, `redev_overlap` 칸이 있는 것은 화면에서 확인했지만, 연결(`supabaseMoves`)은 실제 DB로 돌려 보지 않았습니다.
- 판례 표(`case_rulings` 등)는 `team02-db`가 아니라 차현우 님 조직의 '재개발' 프로젝트에 있습니다. 판결 101건을 화면으로만 확인했고, 연결 전입니다.
- 앱(`차현우/길잡이`)은 고치지 않았습니다. "이전" 단추는 브라우저가 앞 차례의 값을 되돌립니다. 알림은 넣지 않았습니다.
- 동네까지의 거리는 늘 중동5구역에서 잽니다. 다른 구역의 가게에는 맞지 않습니다.
- 앱에서 LangSmith 추적(`LANGSMITH_TRACING`)을 켜지 마세요. 말과 사진이 다른 서비스로 나갑니다.
