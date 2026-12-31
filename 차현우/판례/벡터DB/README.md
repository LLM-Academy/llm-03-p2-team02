# 판례 벡터 DB

2026-12-31 · 차현우 (Claude와 함께 작성) · **판결 내용은 사람 확인 전**

서비스 기획서 6-3의 1단계, "글자로 찾은 순위와 뜻으로 찾은 순위를 합쳐 20건 고르기"를 합니다. 앱에는 아직 연결하지 않았습니다.

## 들어 있는 것

| 표 | 내용 | 수 |
| --- | --- | --- |
| `case_rulings` | 판결, 등급, 같은 분쟁 표시, 원문 | 60건 |
| `case_facts` | 사건표(송성민 통합표 41칸) | 37줄(34건) |
| `case_chunks` | 700자씩 자른 판결문과 벡터(768칸) | 464개 |

- 뒤집힌 판결 10건은 기록만 있고 검색에는 나오지 않습니다. 참고 판결(주거 세입자 등)은 따로 켜야 나옵니다.
- 같은 분쟁의 2심과 3심은 하나만 나옵니다(`같은분쟁.json`).
- 추가한 13건의 "보조" 등급은 Claude가 임시로 붙였습니다.
- **사장님의 말은 DB에 저장하지 않습니다.** 다만 벡터를 만들 때 Gemini로 보내므로, 앱에 붙일 때는 먼저 동의를 받아야 합니다.

## 쓰는 법

```
npm install
npm run build
npm run search -- "조합에서 가게를 비우래요"
npm test
```

- `npm run build`는 판례 파일을 읽어 DB를 다시 만듭니다. **파일이 원본이고 DB는 사본입니다.** 이미 만든 벡터는 `vectors.json`에서 다시 쓰므로 키가 없어도 됩니다.
- 이 PC의 DB는 `사용자 폴더/.bunhong-case-db`에 생깁니다. OneDrive 안에서는 열리지 않아 밖에 둡니다. 지워도 `npm run build`로 다시 만듭니다.
- 검색과 시험에는 `차현우/길잡이/.env.local`이나 이 폴더의 `.env.local`에 `GEMINI_API_KEY`가 필요합니다.

## Supabase에 넣기 (2026-12-31 서울 프로젝트에 넣고 시험함)

1. Supabase에서 프로젝트를 만들고, 화면 위쪽 Connect에서 **Session pooler** 주소를, Database Settings의 SSL Configuration에서 인증서를 받습니다. 인증서는 이 폴더에 `supabase-ca.crt`로 둡니다.
2. 이 폴더의 `.env.local`에 적습니다. 주소와 인증서는 git에 올라가지 않습니다.
   `PGPASSWORD=DB_비밀번호`와 `DATABASE_URL=비밀번호를_뺀_주소?sslmode=verify-full&sslrootcert=supabase-ca.crt`
3. `npm run build`를 실행합니다. `case_`로 시작하는 표 3개만 만들고, 다시 실행하면 그 표만 비우고 새로 넣습니다.

- 외부 역할(`anon`, `authenticated`)은 읽기도 할 수 없습니다. 앱에서는 서버가 `DATABASE_URL`로 읽어야 합니다.
- 인증서는 [Supabase 공식 파일](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt)을 썼습니다.

## 찾기 시험 (2026-12-31)

| 방법 | 1위 | 3위 안 | 20위 안 |
| --- | --- | --- | --- |
| 글자로만 | 2/12 | 6/12 | 11/12 |
| 뜻으로만 | 4/12 | 6/12 | 12/12 |
| **글자 + 뜻** | **5/12** | **7/12** | **12/12** |

질문 12개와 정답은 Claude가 만든 연습용입니다. 기획서 12장의 본시험(사람이 정답을 정한 20개)은 아직 하지 않았습니다.
