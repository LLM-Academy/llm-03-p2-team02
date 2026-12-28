# 상품등록 준비 도우미 소스

`encore-market/`의 사진 입력, 승인, CSV, AI 서버 코드를 가져와 만든 별도 버전입니다. 원본은 고치지 않았습니다. 설치와 실행은 `../앙코르마켓_상품등록_문서/1_실행안내.md`에 있습니다.

| 고칠 것 | 파일 |
| --- | --- |
| AI에게 부탁하는 글, 모델 | `server/jobs.mjs` |
| 필수 항목, 막는 낱말, CSV 열, 승인 규칙 | `src/logic.ts` (CSV 열을 바꾸면 `CSV_VERSION`도 올림) |
| 화면 | `src/main.tsx`, `src/style.css` |

예시 사진 `src/sample.webp`: Giorgio Trovato / [Unsplash](https://unsplash.com/photos/a6PIHHL7d4I), 원본 앱의 P003 사진을 그대로 씀.
