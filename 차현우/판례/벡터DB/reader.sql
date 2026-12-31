-- 사이트 서버가 쓰는 읽기 전용 계정입니다. Supabase의 SQL Editor에서 한 번 실행합니다.
-- 아래 비밀번호를 직접 정한 긴 값으로 바꿔 실행하고, 바꾼 파일은 저장하지 마세요.
create role case_reader login password '여기에_새_비밀번호';
grant usage on schema public to case_reader;
grant select on case_rulings, case_facts to case_reader;
create policy "site_reader" on case_rulings for select to case_reader using (true);
create policy "site_reader" on case_facts for select to case_reader using (true);
