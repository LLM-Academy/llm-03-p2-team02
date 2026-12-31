-- 분홍튤립 판례 벡터 DB. 이 PC(PGlite)와 Supabase에서 똑같이 돕니다. 여러 번 실행해도 됩니다.
create extension if not exists vector;

create table if not exists case_rulings (
  prec_id text primary key,            -- 법제처 판례일련번호, 법원 누리집에만 있으면 scourt-게시글번호. 같은 사건번호가 다른 법원에도 있어 번호 대신 씁니다.
  case_no text not null,
  court text not null,
  decided_on date not null,
  case_name text,
  url text not null,
  grade text not null check (grade in ('핵심','보조','대조','참고','뒤집힘')),
  issue text,
  project_type text,
  note text,
  dispute text not null,               -- 같은 분쟁의 2심·3심은 값이 같습니다. 결과에는 하나만 나옵니다.
  reviewed_by text,                    -- 비어 있으면 사람 확인 전
  body text not null
);

create table if not exists case_facts (
  row_no text primary key,             -- 통합표 번호. 쟁점이 둘인 판결은 두 줄(02-1, 02-2)입니다.
  prec_id text not null references case_rulings on delete cascade,
  project_type text,
  right_type text,
  opponent text,
  project_stage text,
  comp_stage text,
  issue text,
  favors text,
  quote text not null,
  detail jsonb not null                -- 통합표 41칸 전부
);

-- 한국어는 조사가 붙어 띄어쓰기로 자르면 낱말이 맞지 않습니다. 두 글자씩 잘라 찾습니다.
create or replace function bigrams(t text) returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct g), '{}') from (
    select substr(s, i, 2) g from (select regexp_replace(t, '[^가-힣a-zA-Z0-9]+', ' ', 'g') s) x, generate_series(1, length(s) - 1) i
  ) y where g !~ ' '
$$;

create table if not exists case_chunks (
  prec_id text not null references case_rulings on delete cascade,
  seq int not null,
  content text not null,
  embedding vector(768) not null,
  grams text[] generated always as (bigrams(content)) stored,
  primary key (prec_id, seq)
);
-- shortcut: 벡터 색인 없이 모두 비교합니다. 조각이 수만 개가 되면 hnsw 색인을 더하세요.

-- 앱 서버(DATABASE_URL)만 씁니다. 접근 제한(RLS)은 표 비우기(truncate)를 막지 못해 권한도 함께 없앱니다.
alter table case_rulings enable row level security;
alter table case_facts enable row level security;
alter table case_chunks enable row level security;
drop policy if exists "read" on case_rulings;
drop policy if exists "read" on case_facts;
drop policy if exists "read" on case_chunks;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then
    revoke all on case_rulings, case_facts, case_chunks from anon, authenticated;
  end if;
end $$;

-- 글자로 찾은 순위와 뜻으로 찾은 순위를 합칩니다(RRF). mode: both, text, meaning
create or replace function search_rulings(q text, q_vec vector(768), k int default 20, mode text default 'both', with_reference boolean default false)
returns table (prec_id text, case_no text, court text, decided_on date, url text, grade text, reviewed_by text, note text, similarity float8, score float8, passage text, facts jsonb)
language sql stable as $$
  with pool as (
    select c.prec_id, c.seq, c.content, c.grams, r.dispute, 1 - (c.embedding <=> q_vec) sim from case_chunks c join case_rulings r using (prec_id)
    where r.grade <> '뒤집힘' and (with_reference or r.grade <> '참고')
  ), hits as materialized (
    select prec_id, seq, g from pool, unnest(grams) g where g in (select unnest(bigrams(q)))
  ), idf as (
    select g, ln(1 + (select count(*) from pool)::float8 / count(*)) w from hits group by g
  ), words as (
    select prec_id, seq, sum(w) kw from hits join idf using (g) group by 1, 2
  ), scored as (
    select p.*, coalesce(w.kw, 0) kw from pool p left join words w using (prec_id, seq)
  ), per_case as (
    select s.prec_id, s.dispute, max(sim) sim, max(kw) kw, (array_agg(content order by sim desc))[1] passage from scored s group by 1, 2
  ), ranked as (
    select *, rank() over (order by sim desc) rm, rank() over (order by kw desc) rt from per_case
  ), fused as (
    select *, case mode when 'text' then 1.0 / (60 + rt) when 'meaning' then 1.0 / (60 + rm) else 1.0 / (60 + rt) + 1.0 / (60 + rm) end s from ranked
  ), one as (
    select distinct on (dispute) * from fused order by dispute, s desc, sim desc
  )
  select r.prec_id, r.case_no, r.court, r.decided_on, r.url, r.grade, r.reviewed_by, r.note, o.sim, o.s::float8, o.passage,
    (select jsonb_agg(f.detail order by f.row_no) from case_facts f where f.prec_id = r.prec_id)
  from one o join case_rulings r using (prec_id) order by o.s desc, o.sim desc limit k
$$;
