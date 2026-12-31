begin;
-- 분홍튤립 Supabase 표 초안 (1차: 동네, 업종, 동네별 점포 수, 학교)
-- 작성: 김이지 (Claude와 함께) · 2026-12-31 · SQL Editor에서 이 파일을 먼저, data.sql을 다음에 실행
-- 모든 표는 RLS를 켜고 '읽기'만 허용합니다. 쓰기, 수정, 삭제는 열지 않습니다.

create table public.dongs (
  dong_code text primary key,          -- 행정동번호
  dong_name text not null,
  gu text not null,
  lat double precision,
  lng double precision,
  total_stores integer check (total_stores >= 0),
  visit_pop integer check (visit_pop >= 0),  -- 일평균 방문인구(명), 모르면 빈칸
  store_data_asof date,
  visit_pop_asof text                   -- 기준 월
);

create table public.industries (
  industry_code text primary key,       -- 소분류코드
  major_name text not null,
  mid_name text not null,
  sub_name text not null unique,
  permit_required text,                 -- 신고·허가 필요 여부
  permit_kind text,
  law_name text,
  law_article text,
  checked_by text,
  checked_date date,
  note text                             -- 비고
);

create table public.dong_store_counts (
  dong_code text not null references public.dongs,
  industry_code text not null references public.industries,
  store_count integer not null check (store_count >= 0),
  asof date,
  primary key (dong_code, industry_code)
);

create table public.schools (
  school_code text primary key,
  school_name text not null,
  school_level text not null,
  gu text,
  legal_dong_code text,
  road_address text,
  lat double precision,
  lng double precision,
  student_count integer check (student_count >= 0),
  disclosure_year integer,
  note text
);

alter table public.dongs enable row level security;
create policy "read_dongs" on public.dongs for select to anon using (true);
grant select on public.dongs to anon;

alter table public.industries enable row level security;
create policy "read_industries" on public.industries for select to anon using (true);
grant select on public.industries to anon;

alter table public.dong_store_counts enable row level security;
create policy "read_dong_store_counts" on public.dong_store_counts for select to anon using (true);
grant select on public.dong_store_counts to anon;

alter table public.schools enable row level security;
create policy "read_schools" on public.schools for select to anon using (true);
grant select on public.schools to anon;

commit;
