-- 표를 바꾸는 사람은 전태환 한 명입니다. 여러 번 실행해도 안전합니다.
create table if not exists stores (
  id uuid primary key default gen_random_uuid(),
  name_ko text not null,
  name_en text not null,
  created_at timestamptz not null default now()
);

-- 링크가 새면 이 숫자를 올립니다. 그 가게의 옛 링크만 막힙니다.
alter table stores add column if not exists link_version int not null default 1;

-- 가게 양식: 필수 치수와 재는 법 (lib/fields.ts의 Field 목록). 비어 있으면 기본 양식을 씁니다.
alter table stores add column if not exists form jsonb not null default '[]';
alter table stores add column if not exists last_no int not null default 0;  -- 주문 번호 H-01, H-02 …

create table if not exists listings (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  description_ko text not null,
  result jsonb,                       -- AI가 쓴 플랫폼별 글 (lib/ai/schema.ts의 Listing)
  started_at timestamptz not null,    -- 상인이 입력을 시작한 시각 (20분 기준 측정)
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  position int not null,
  data text not null                  -- base64 JPEG
);

create table if not exists inquiries (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  email text not null,
  item text not null,
  needed_by date,
  question text not null,
  consent_at timestamptz not null default now(),
  delete_after date not null default current_date + 14,
  created_at timestamptz not null default now()
);

-- 문의 한 건이 주문서 한 장입니다. 두 언어 화면이 같은 줄을 읽습니다.
alter table inquiries add column if not exists no int not null default 0;
alter table inquiries add column if not exists fields jsonb not null default '[]';    -- 문의가 온 때의 가게 양식. 나중에 양식을 바꿔도 이 주문은 그대로
alter table inquiries add column if not exists intake jsonb;                          -- AI가 손님 글에서 읽은 것 (lib/sheet.ts의 Intake)
alter table inquiries add column if not exists measured jsonb not null default '{}';  -- 착용자가 직접 넣은 치수. AI는 고치지 않음
alter table inquiries add column if not exists wearer_at timestamptz;
alter table inquiries add column if not exists wearer_consent_at timestamptz;
alter table inquiries add column if not exists waived jsonb not null default '[]';    -- 상인이 없어도 된다고 한 치수
alter table inquiries add column if not exists can_make boolean;                      -- 상인이 판단한 제작 가능 여부
alter table inquiries add column if not exists fabric_ko text;
alter table inquiries add column if not exists note_ko text not null default '';
alter table inquiries add column if not exists translation jsonb;                     -- lib/ai/schema.ts의 QuoteText
alter table inquiries add column if not exists price_krw int check (price_krw > 0);
alter table inquiries add column if not exists due_date date;
alter table inquiries add column if not exists version int not null default 1;        -- 손님이 본 내용과 확인한 내용이 같은지 비교
alter table inquiries add column if not exists merchant_confirmed_at timestamptz;
alter table inquiries add column if not exists customer_confirmed_at timestamptz;
alter table inquiries add column if not exists opened_at timestamptz;                 -- 상인이 처음 연 때와 처음 승인한 때. 상담 시간을 잽니다
alter table inquiries add column if not exists first_approved_at timestamptz;

-- 12/24 원안으로 만든 옛 뼈대를 정리합니다. 옛 주문서가 남아 있으면 지우지 않고 멈춥니다.
alter table inquiries drop column if exists ip_hash;
alter table inquiries drop column if exists summary_ko;
do $$
declare n int;
begin
  if to_regclass('orders') is not null then
    execute 'select count(*) from orders' into n;
    if n > 0 then raise exception '옛 주문서 %건이 orders 표에 있습니다. 내 컴퓨터라면 .data 폴더를 지우고 다시 켜세요.', n; end if;
    drop table orders;
  end if;
end $$;

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references inquiries(id) on delete cascade,
  answer_ko text not null,            -- 비어 있으면 AI가 만든 질문
  reply_en text not null,
  back_ko text,                       -- 손님 글이나 직접 쓴 영어 답장이면 비어 있음
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
alter table messages add column if not exists from_customer boolean not null default false;  -- 손님이나 착용자가 쓴 글
alter table messages add column if not exists for_wearer boolean not null default false;     -- 착용자 화면에도 보여 줄 재는 법 설명

create table if not exists cards (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  label text not null,                -- 상인만 보는 구분용 별명. 실명을 적지 않음
  color_en text not null,
  measurements jsonb not null,
  consent_at timestamptz not null default now(),
  delete_after date not null default current_date + 14,
  created_at timestamptz not null default now()
);

-- 하루 횟수 제한: 가게마다 부른 AI, 한 사람이 보낸 문의, 전체 문의. 지난 날의 줄은 매일 지웁니다.
create table if not exists usage (
  key text not null,
  day date not null default current_date,
  count int not null default 1,
  primary key (key, day)
);

create index if not exists listings_store on listings(store_id, created_at desc);
create index if not exists photos_listing on photos(listing_id, position);
create index if not exists inquiries_store on inquiries(store_id, created_at desc);
create index if not exists messages_inquiry on messages(inquiry_id, created_at);
create index if not exists cards_store on cards(store_id, created_at desc);

-- Supabase의 공개 API로는 아무도 읽지 못하게 막습니다. 앱 서버만 직접 연결로 읽습니다.
alter table stores enable row level security;
alter table listings enable row level security;
alter table photos enable row level security;
alter table inquiries enable row level security;
alter table messages enable row level security;
alter table cards enable row level security;
alter table usage enable row level security;

-- Supabase가 새 표에 기본으로 주는 공개 역할의 권한도 거둡니다. 내 컴퓨터에는 이 역할이 없습니다.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon, authenticated;
  end if;
end $$;
