-- 강낭콩 데이터베이스 구조
-- Supabase > SQL Editor에 붙여 넣고 Run을 누르세요. 여러 번 실행해도 괜찮아요.

-- 1. 성분 사전 -------------------------------------------------------------
create table if not exists ingredients (
  id text primary key,                 -- ING-0001
  name_ko text not null,               -- 표준 이름
  name_en text,                        -- INCI
  aliases text,                        -- 다른 이름 (쉼표 구분)
  role text,                           -- 세정제, 보습제 ...
  risk_grade text not null default '등급 미정'
    check (risk_grade in ('등급 미정','낮은 위험','중간 위험','높은 위험')),
  evidence_level text,
  source_url text,
  risk_reason text,                    -- 등급 사유
  purpose text,                        -- 배합 목적
  purpose_cats text[] not null default '{}',  -- 목적 분류
  allergy_group text,                  -- 알레르기 묶음
  note text,
  reviewed_by text,
  reviewed_at date,
  updated_at timestamptz not null default now()
);

-- 2. 제품 -----------------------------------------------------------------
create table if not exists products (
  id text primary key,                 -- SH-0001
  brand text not null,
  name text not null,
  category text not null,              -- 샴푸, 물티슈, 발바닥 밤, 영양제
  volume text,
  ref_price integer,                   -- 대표 참고 가격
  barcode text,
  manufacturer text,
  origin text,
  classification text,                 -- 동물용 의약외품 등
  claims text,                         -- 이런 점에 초점을 맞췄어요
  target text,
  scent text,
  source text,                         -- 내부용: 가격 출처
  checked_at date,                     -- 내부용: 확인일
  note text,                           -- 내부용 메모
  created_at timestamptz not null default now()
);
create index if not exists products_barcode_idx on products (barcode);

-- 3. 제품-성분 연결 (라벨 표기 순서) ----------------------------------------
create table if not exists product_ingredients (
  product_id text not null references products(id) on delete cascade,
  position integer not null,
  ingredient_id text not null references ingredients(id),
  label_name text,
  primary key (product_id, position)
);

-- 4. 판매처별 가격 ---------------------------------------------------------
create table if not exists product_prices (
  id bigserial primary key,
  product_id text not null references products(id) on delete cascade,
  seller text not null,
  price integer not null,
  checked_at date,
  link text,                           -- 제휴 링크
  shipping integer
);

-- 5. 우리 아이 프로필 (회원 1명당 1개) ---------------------------------------
create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dog_name text not null default '우리 아이',
  breed text,
  age integer,
  concerns text[] not null default '{}',
  allergies text[] not null default '{}',
  avoid_ingredients text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- 6. 리뷰 -----------------------------------------------------------------
create table if not exists reviews (
  id bigserial primary key,
  product_id text not null references products(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  answers jsonb not null default '{}',  -- 피부 반응, 향 강도 ...
  body text check (char_length(body) <= 500),
  dog_summary text,                     -- 비숑 프리제 · 3살 · 건성
  created_at timestamptz not null default now()
);
create index if not exists reviews_product_idx on reviews (product_id);

-- 7. 제품 등록 요청 --------------------------------------------------------
create table if not exists product_requests (
  id bigserial primary key,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  name text not null,
  brand text,
  barcode text,
  memo text,
  photo_paths text[] not null default '{}',
  status text not null default '접수됨',
  created_at timestamptz not null default now()
);

-- 보안 규칙 (RLS) -----------------------------------------------------------
alter table ingredients enable row level security;
alter table products enable row level security;
alter table product_ingredients enable row level security;
alter table product_prices enable row level security;
alter table profiles enable row level security;
alter table reviews enable row level security;
alter table product_requests enable row level security;

-- 제품·성분·가격: 누구나 읽기만 가능 (수정은 Supabase 관리 화면에서만)
drop policy if exists "read ingredients" on ingredients;
create policy "read ingredients" on ingredients for select using (true);
drop policy if exists "read products" on products;
create policy "read products" on products for select using (true);
drop policy if exists "read product_ingredients" on product_ingredients;
create policy "read product_ingredients" on product_ingredients for select using (true);
drop policy if exists "read product_prices" on product_prices;
create policy "read product_prices" on product_prices for select using (true);

-- 프로필: 본인 것만
drop policy if exists "own profile select" on profiles;
create policy "own profile select" on profiles for select using (auth.uid() = user_id);
drop policy if exists "own profile insert" on profiles;
create policy "own profile insert" on profiles for insert with check (auth.uid() = user_id);
drop policy if exists "own profile update" on profiles;
create policy "own profile update" on profiles for update using (auth.uid() = user_id);

-- 리뷰: 누구나 읽기, 쓰기·삭제는 본인 것만
drop policy if exists "read reviews" on reviews;
create policy "read reviews" on reviews for select using (true);
drop policy if exists "own review insert" on reviews;
create policy "own review insert" on reviews for insert with check (auth.uid() = user_id);
drop policy if exists "own review delete" on reviews;
create policy "own review delete" on reviews for delete using (auth.uid() = user_id);

-- 등록 요청: 로그인한 사람만 보내고, 본인 것만 보기
drop policy if exists "own request insert" on product_requests;
create policy "own request insert" on product_requests for insert with check (auth.uid() = user_id);
drop policy if exists "own request select" on product_requests;
create policy "own request select" on product_requests for select using (auth.uid() = user_id);

-- 등록 요청 사진 저장 공간 (비공개) ------------------------------------------
insert into storage.buckets (id, name, public)
values ('request-photos', 'request-photos', false)
on conflict (id) do nothing;

drop policy if exists "upload own request photos" on storage.objects;
create policy "upload own request photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'request-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "read own request photos" on storage.objects;
create policy "read own request photos" on storage.objects for select to authenticated
  using (bucket_id = 'request-photos' and (storage.foldername(name))[1] = auth.uid()::text);
