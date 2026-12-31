# 분홍튤립 랭그래프

한 장 구조도: [문서/랭그래프_구조도-2026-12-31.png](문서/랭그래프_구조도-2026-12-31.png)

설명 문서는 [문서/](문서/)에 있습니다: [구조 상세](문서/랭그래프_구조_상세-2026-12-31.md), [구조 설명](문서/랭그래프_에이전트_설명-2026-12-31.md), [설계](문서/랭그래프_구조_설계-2026-12-31.md), [효과 수치](문서/랭그래프_효과_수치-2026-12-31.md). 같은 이름의 PDF도 있습니다.

2026-12-31 · 제안(팀 합의 전) · 화면 문구는 모두 사람 확인 전

화면에서 무엇을 누를 때마다 한 번 돌고, 다음 화면 하나를 돌려줍니다. 사장님은 단추와 종이 사진으로 답하며 **글 입력은 없습니다.** AI는 종이 읽기와 판례 뜻 검색에만 쓰고, 무엇을 묻고 보여 줄지는 코드가 정합니다.

## LangGraph를 고른 이유

기준: [LangChain 공식 문서 「Runtimes, frameworks, and harnesses」](https://docs.langchain.com/oss/python/concepts/products) (2026-12-31 확인)

| 문서의 기준 | 도구 | 우리 기획 |
|---|---|---|
| 흐름을 낮은 수준에서 세밀하게 정해야 함 | LangGraph | **맞음.** 질문 순서, 한 장, 판례 보여 주기를 코드가 정함 |
| 정해진 단계와 AI 단계를 섞음 | LangGraph | **맞음.** 종이 읽기와 판례 뜻 검색만 AI |
| 오래 돌며 상태를 잃지 않아야 함 | LangGraph | 해당 없음. 한 번 누를 때 한 번 돌고, 사건표는 브라우저에 남음 |
| 배포용 운영 기반이 필요 | LangGraph | 지금은 해당 없음 |
| 에이전트를 빨리 만들기, 모델·도구 반복의 표준 틀 | LangChain | 쓰지 않음. 도구를 부르는 에이전트가 없음 |
| 복잡한 일을 스스로 계획, 파일·명령 도구 | Deep Agents | 맞지 않음 |

LangChain의 에이전트 층은 쓰지 않습니다. Gemini는 `fetch`로 부릅니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `src/content.ts` | 보기와 문구 |
| `src/core.ts` | 사건표 합치기, 질문 순서, 오늘의 한 장 |
| `src/steps.ts` | 종이 읽기, 동네, 판례 두 단계 |
| `src/input.ts` | 브라우저가 보낸 값 검사 |
| `src/graph.ts` | LangGraph로 잇기. 앱 서버는 `createRunTurn`만 부름 |
| `src/adapters.ts` | Gemini, 판례 벡터 DB(`차현우/판례/벡터DB`), 동네 자료(Supabase 표, 시험용은 `이성한/길잡이/out/dong_table.json`) |

`npm test`로 시험하고 `npm run typecheck`로 타입을 검사합니다. `npm run demo`는 위험 상황 세 가지를 눈으로 보여 주고, `npm run measure`는 효과 수치를, `npm run graph`는 코드에서 그래프 그림을 뽑습니다. 시험은 가짜 AI와 가짜 DB를 씁니다.

```mermaid
flowchart TD
  S([입력 + 사건표]) -->|종이| B[읽기 AI] --> M[반영]
  S -->|단추| M
  M --> U[긴급] & C[종이확인] & Q[다음질문] & T[오늘의한장] & I[내정리] & F[서류] & H[전화] & D[옮길동네] & P[판례준비]
  P -->|확인받음| R[판례검색 AI + DB]
  P --> E([화면 하나 + 새 사건표])
  U & C & Q & T & I & F & H & D & R --> E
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
  readPaper: ai.readPaper,
  rulings: caseRulings(cases, ai.embed),
  moves: supabaseMoves(dongs),
});
// turn = { event, consent, sheet, asked, blurry }
const { screen, suggest, sheet, asked, blurry, notice } = await run(turn); // suggest: "판례" | "동네" 권하기
```

## 아직 안 된 것

- **앱에 붙일 때:** `긴급` 화면에는 돌아갈 탭 `back`, `종이 확인` 화면에는 `clash: [{ cell, before, now }]`가 있습니다. 둘 중 하나를 `답`으로 보내면 풀립니다. 사건표 칸의 `other`는 받은 그대로 다시 보냅니다. 입력 모양이 틀리면 `BadInput` 오류가 나니 서버는 400으로 답합니다. `보낸 날`·`기한`의 답은 `YYYY-MM-DD`, "모르겠어요", 종이에서 읽힌 다른 값만 받습니다.
- **팀이 정할 것:** 기한이 며칠 남으면 132로 안내할지(지금 7일), 공탁 질문을 질문 흐름에 둘지(지금은 두어 질문이 10개).
- 종이를 "나중에"로 넘기면 확인하지 않은 `기한`은 남지만 다시 묻지 않습니다. 그동안은 날짜가 멀어도 132에 묻게 합니다.
- **사진:** `input.ts`는 jpeg·png·webp만, 데이터 4,000,000자까지 받습니다. 앱에서 먼저 줄이거나 바꿔서 보내야 합니다.
- 사이트의 `글로 시작하기`(`차현우/길잡이/lib/graph/`)는 이 모듈의 옛 복사본이라 글 입력이 남아 있습니다.
- 앱 화면과의 연결
- 실제 Gemini와 실제 판례 DB로는 돌려 보지 않았습니다.
- 판결 파일에는 비우기 판결 5건에 사람 확인 표시가 있습니다(2026-12-31, 차현우). 나머지는 확인 전이라 보여 주지 않습니다. 실제 판례 DB에 연결해 확인하지는 않았습니다.
- 옮길 동네는 재개발이 없다고 확인된 동만 씁니다(이성한 님 JSON 기준 62개 중 15개, 팀 통합표와 Supabase 내보내기 기준으로는 20개). Supabase `dongs` 표에 `dist_km`, `redev_overlap` 칸이 있는 것은 화면에서 확인했지만, 연결(`supabaseMoves`)은 실제 DB로 돌려 보지 않았습니다.
- 판례 표(`case_rulings` 등)는 `team02-db`가 아니라 차현우 님 조직의 '재개발' 프로젝트에 있습니다. 판결 101건을 화면으로만 확인했고, 연결 전입니다.
- 앱(`차현우/길잡이`)은 고치지 않았습니다. "이전" 단추는 브라우저가 앞 차례의 값을 되돌립니다. 알림은 넣지 않았습니다.
- 동네까지의 거리는 늘 중동5구역에서 잽니다. 다른 구역의 가게에는 맞지 않습니다.
- 앱에서 LangSmith 추적(`LANGSMITH_TRACING`)을 켜지 마세요. 사진이 다른 서비스로 나갑니다.
