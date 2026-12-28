# 앙코르 마켓 프로토타입

부산 국제시장 일대 소규모 패션잡화점의 점주가 고객의 교체 이유를 보고 다음 상품 기획전을 고치는 웹 시연입니다. 고객에게 보이는 조합은 정해 둔 규칙으로 만듭니다.

- **바로 보기:** 한 칸 위 폴더의 `앙코르마켓_최종.html`을 더블클릭합니다. 시연 순서는 `앙코르마켓_최종_90초시연.md`에 있습니다.
- **시연 상품 바꾸기:** `src/data/lineup.json`에 시연 화면에 낼 상품 ID와 대표 기획전(이름, 예산)이 있습니다. 실제 상품과 비교 시험에는 적용되지 않습니다.
- **개발:** `npm install` 뒤 `npm run dev`
- **확인:** `npm test` (조합 규칙), `npm run build` (타입 검사와 묶기, 결과는 `dist/index.html`)

| 고칠 것 | 파일 |
| --- | --- |
| 처음 상품, 매장, 기획전 | `src/data/catalog.json` |
| 조합 규칙과 추천 이유 | `src/logic/recommend.ts` |
| 공용 DB 연결 지점 (아직 연결 안 됨) | `src/data/repository.ts`의 `SharedRepository`를 구현하고 마지막의 `shared`를 교체 |
| 분석 계산과 CSV | `src/logic/stats.ts` |
| 교체 이유 질문, 집계, CSV | `src/logic/reasons.ts` (질문이나 선택지를 바꾸면 `ASK_VERSION`도 올림) |
| 조합에서 상품 빼기 | `src/logic/remove.ts` (동작이나 기록을 바꾸면 `REMOVE_VERSION`도 올림) |
| 흑백 장면 그림 | `python art-tools/render.py src/art` |
| 글자를 새로 썼을 때 글꼴 | `npm run fonts` |

## AI 서버

상품 사진과 점주가 확인한 정보로 분류, 스타일, 음악 테마, 소개글 초안을 제안받습니다. 점주가 승인해야 상품에 반영되고, AI가 실패해도 직접 적어 진행할 수 있습니다. 파일을 더블클릭하면 쓸 수 없습니다.

```bash
npm install
cp .env.example .env   # 키를 넣습니다. 키 대신 ant auth login도 됩니다: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm run ai             # http://localhost:8787
npm run ai:mock        # 키 없이 가짜 응답으로 화면 순서만 연습
```

- **키는 `.env`에만 둡니다.** `.env`와 `logs/`는 저장소에 올라가지 않습니다. 이 저장소는 공개입니다.
- 설치, 정상 작동 확인, 오류 해결은 `../앙코르마켓_실행안내.md`에 있습니다.
- 모든 호출은 `logs/ai-calls.jsonl`에 남습니다. 가짜 응답은 `logs/ai-calls-mock.jsonl`로 나뉩니다. 사진과 키는 적지 않습니다.
- 사진 한 장에 한 번 부르고 사용한 만큼 요금이 나옵니다. 실제 비용은 아직 재지 않았습니다.
- 모델은 `claude-opus-5-6`이고 `server/suggest.mjs`의 `MODEL`에서 바꿉니다. 이 모델은 보낸 내용을 30일 동안 보관하는 조건으로 씁니다. 모델이 안전 문제로 답을 거절하면 다른 Claude 모델이 이어서 답하도록 켜 두었습니다.
- 보내는 것은 줄인 사진과 이름, 종류, 색, 소재입니다. 가격은 보내지 않습니다.
- 부탁하는 내용이나 답의 모양을 바꾸면 `src/logic/suggest.ts`의 `SUGGEST_VERSION`도 올립니다.
- **2026-12-28 현재 실제 AI의 제안은 미확인입니다.** 결과는 `../앙코르마켓_점검기록.md`에 있습니다.
- 전체 흐름 점검: `python checks/flow.py flow` (가짜 응답, 요금 없음)

| 고칠 것 | 파일 |
| --- | --- |
| AI에게 부탁하는 글, 모델 | `server/suggest.mjs` |
| 답 거르기, 승인 조건, 막는 말 | `src/logic/suggest.ts` |
| 점주의 기획전 준비 화면 | `src/screens/admin/Make.tsx` |
| AI 없이 보여 줄 예시 (팀이 쓴 글) | `src/data/samples.json` |

## 시연과 실제 데이터

- JSON의 상품과 매장은 모두 가상입니다. 상품마다 `source`가 `demo` 또는 `real`이고, 한 조합에 섞이지 않습니다.
- 찜, 상품 변경, 이용 기록은 localStorage에만 저장됩니다. **판매 실적이 아닙니다.**
- 관리 화면에는 로그인이 없습니다. 여러 사람이 쓰려면 DB, 관리자 로그인, 서버의 재고 확인이 필요합니다.

## 비교 시험

- A는 일반 상품 목록, B는 음악 테마별 소품 조합입니다. **전체 제시 방식의 차이**를 보며, 음악 자체의 효과를 증명하지 않습니다.
- `점주용 운영 → 비교 시험`에서 필요한 항목을 채우면 시작할 수 있습니다. 그룹은 무작위로 정하고 브라우저에 저장합니다.
- 시연과 미리보기 기록은 시험 결과에서 빠집니다. 여러 기기의 기록은 합쳐지지 않습니다.
- 매장이 확인한 판매는 클릭 기록과 연결하지 않으므로 방문자 기준 구매율을 계산하지 않습니다.

## 데이터 신뢰성

- 상품 ID는 날짜와 무작위 값으로 만들며, 삭제해도 다시 쓰지 않습니다. 예전 ID(`R001` 등)는 그대로 둡니다.
- 시험을 시작하면 상품, 가격, 분류, 촉진 대상, 규칙 버전, 초기 예산을 보관합니다. 앱에는 이 기록을 고치는 기능이 없습니다. 다만 localStorage는 개발자 도구로 바꿀 수 있어, 완전한 위조 방지는 서버가 필요합니다.
- 시험 중 잠금은 `src/data/repository.ts`가 저장 직전에 확인합니다. 판매 상태, 현재 수량, 재고 확인일은 바꿀 수 있고 이력이 남습니다.
- 조합 규칙을 바꾸면 `src/logic/recommend.ts`의 `RULE_VERSION`을 올립니다. 잊으면 테스트가 실패합니다.

## 휴대폰 앱 (LP 플레이어)
웹 최종본과 추천 규칙, 상품은 같고 화면이 다르다. 조합에서 상품 빼기(`combo_remove`)는 웹에만 있다. 저장 이름(`encore.app.*`)이 달라 웹 기록과 섞이지 않는다.

- 화면: `src/app/`(main.tsx, Dial.tsx, sound.ts, app.css). `npm run app` → `dist-app/app.html`
- 소리: `sound.ts`가 계산해서 만든다. 녹음한 곡이나 남의 음원은 없다
- 첫 화면 그림을 바꾸면 `python art-tools/app_strips.py`로 앱용 그림도 다시 만든다
- 비교 시험(A/B)은 앱 관리 화면에서 뺐다. 앱은 화면이 달라 웹 시험과 섞으면 안 된다
- 안드로이드 껍데기: `C:\SungHan\encore-android`, Git Bash에서 `tools/build_apk.sh`. `keys/`의 서명 열쇠는 저장소에 올리지 않고, 잃어버리면 같은 앱으로 업데이트할 수 없다
