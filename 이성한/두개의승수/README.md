# 두 개의 승수 (화면 시연판)

맑은 날의 사직야구장 모형에서 홈베이스를 눌러 타자 두 명을 비교합니다. 기획안은 송성민의 「선수 가치 평가방법 두 개의 승수」 v1입니다.
화면과 사용 흐름을 확인하는 시연판이며, 기획안의 예측 모델을 재현한 것이 아닙니다.

## 실행

- 바로 보기: `dist/index.html`을 내려받아 더블클릭 (설치 필요 없음)
- 소스를 고친 뒤: `npm install`, `npm run build`로 `dist/index.html`을 다시 만들어 함께 올리기
- 고치면서 보기: `npm run dev`
- 점검: `npm run test`(계산), `python checks/flow.py main`(화면, 그 밖에 errors·repeat·phone·keys·svg)
- 3D 없는 대체 장면 보기: 주소 끝에 `?scene=svg`

글꼴은 Google Fonts에서 받습니다. 인터넷이 없으면 맑은 고딕으로 보이고 기능은 같습니다.

## 시연용인 부분

| 부분 | 파일 | 내용 |
| --- | --- | --- |
| 계산 | `src/model/demoModel.ts` | 600타석 기준 승수 ÷ 600 × 타석. 예상 타석 = max(0, 0.84 × 작년 타석 − 14) |
| 예시 기록 | `src/model/examples.ts` | 가상 선수 두 명 |
| 분석 단계 | `src/App.tsx`의 `STEPS` | 약 3초 연출. 계산은 연출 전에 끝나며 건너뛰어도 결과가 같음 |

최근 3년 가중치, 평균 회귀, 나이 보정, 80% 범위, 투수, 몸값 비교는 넣지 않았습니다.

## 실제 모델 연결 위치

`src/model/index.ts`의 `analyzePlayers()` 안만 바꿉니다. `PlayerResult`(`src/model/types.ts`) 모양으로 돌려주면 화면은 그대로 씁니다.
실제 모델은 최근 3년 기록이 필요하므로, 그때는 입력 항목(`InputCard.tsx`, `validate.ts`)도 함께 바꿔야 합니다.

입력 범위(타석 1~800, 승수 −10~20)는 오타를 걸러 내려고 정한 값입니다. 구장은 공개 사진을 보고 만든 모형이며 실측이 아닙니다.
