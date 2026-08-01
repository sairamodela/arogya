-- ============================================================
-- Arogya — Supabase Schema (v2, matches app code 1:1)
-- Run this in Supabase Dashboard → SQL Editor → New query → Run
-- Tables: profiles, food_items, meal_entries, water_logs,
--         weight_logs, exercise_logs, meal_presets
-- Security: RLS enabled on every table (users see only their rows)
-- ============================================================

create extension if not exists "uuid-ossp";

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- 1. PROFILES — one row per auth user
-- ============================================================
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  full_name        text not null default '',
  nickname         text,
  sex              text not null default 'male' check (sex in ('male','female','other')),
  age              integer not null default 25 check (age between 13 and 100),
  height_cm        numeric(5,1) not null default 170,
  weight_kg        numeric(5,1) not null default 65,
  activity_level   text not null default 'moderate'
                     check (activity_level in ('sedentary','light','moderate','active','very_active')),
  goal             text not null default 'maintain' check (goal in ('lose','maintain','gain')),
  weekly_target_kg numeric(3,2) not null default 0,
  calorie_target   integer not null default 2000,
  protein_target   integer not null default 120,
  carbs_target     integer not null default 250,
  fat_target       integer not null default 60,
  water_target_ml  integer not null default 2500,
  step_target      integer not null default 8000,
  is_custom_targets boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================
-- 2. FOOD_ITEMS — shared foods + user's custom foods
--    source: 'system' | 'off' (open food facts) | 'user'
-- ============================================================
create table public.food_items (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid references auth.users (id) on delete cascade,  -- null => shared
  source          text not null default 'user' check (source in ('system','off','user')),
  barcode         text,
  name            text not null,
  brand           text,
  serving_size_g  numeric(8,1),
  serving_label   text not null default '1 serving',
  calories        numeric(8,1) not null default 0,
  protein_g       numeric(8,1) not null default 0,
  carbs_g         numeric(8,1) not null default 0,
  fat_g           numeric(8,1) not null default 0,
  fiber_g         numeric(8,1) default 0,
  sugar_g         numeric(8,1) default 0,
  image_url       text,
  created_at      timestamptz not null default now()
);

create index food_items_barcode_idx on public.food_items (barcode);
create index food_items_name_idx on public.food_items (lower(name) text_pattern_ops);
create index food_items_user_idx on public.food_items (user_id);

alter table public.food_items enable row level security;
create policy "food_items_select" on public.food_items
  for select using (user_id is null or auth.uid() = user_id);
create policy "food_items_insert_own" on public.food_items
  for insert with check (auth.uid() = user_id);
create policy "food_items_update_own" on public.food_items
  for update using (auth.uid() = user_id);
create policy "food_items_delete_own" on public.food_items
  for delete using (auth.uid() = user_id);

-- ============================================================
-- 3. MEAL_ENTRIES — every food logged (macros snapshotted)
-- ============================================================
create table public.meal_entries (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  food_item_id    uuid references public.food_items (id) on delete set null,
  food_name       text not null,                       -- name snapshot
  meal_type       text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  quantity        numeric(8,2) not null default 1,
  calories        numeric(8,1) not null default 0,     -- per serving
  protein_g       numeric(8,1) not null default 0,
  carbs_g         numeric(8,1) not null default 0,
  fat_g           numeric(8,1) not null default 0,
  fiber_g         numeric(8,1) not null default 0,
  sugar_g         numeric(8,1) not null default 0,
  logged_at       timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create index meal_entries_user_date_idx on public.meal_entries (user_id, logged_at desc);
alter table public.meal_entries enable row level security;
create policy "meal_entries_select_own" on public.meal_entries for select using (auth.uid() = user_id);
create policy "meal_entries_insert_own" on public.meal_entries for insert with check (auth.uid() = user_id);
create policy "meal_entries_update_own" on public.meal_entries for update using (auth.uid() = user_id);
create policy "meal_entries_delete_own" on public.meal_entries for delete using (auth.uid() = user_id);

-- ============================================================
-- 4. WATER_LOGS
-- ============================================================
create table public.water_logs (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  amount_ml   integer not null default 250,
  logged_at   timestamptz not null default now()
);
create index water_logs_user_date_idx on public.water_logs (user_id, logged_at desc);
alter table public.water_logs enable row level security;
create policy "water_logs_select_own" on public.water_logs for select using (auth.uid() = user_id);
create policy "water_logs_insert_own" on public.water_logs for insert with check (auth.uid() = user_id);
create policy "water_logs_delete_own" on public.water_logs for delete using (auth.uid() = user_id);

-- ============================================================
-- 5. WEIGHT_LOGS
-- ============================================================
create table public.weight_logs (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  weight_kg   numeric(5,1) not null,
  logged_at   timestamptz not null default now()
);
create index weight_logs_user_date_idx on public.weight_logs (user_id, logged_at desc);
alter table public.weight_logs enable row level security;
create policy "weight_logs_select_own" on public.weight_logs for select using (auth.uid() = user_id);
create policy "weight_logs_insert_own" on public.weight_logs for insert with check (auth.uid() = user_id);
create policy "weight_logs_delete_own" on public.weight_logs for delete using (auth.uid() = user_id);

-- ============================================================
-- 6. EXERCISE_LOGS — steps + workouts with estimated burn
-- ============================================================
create table public.exercise_logs (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  type          text not null check (type in ('steps','walking','running','gym','cycling','sports','other')),
  name          text,
  duration_min  integer,
  steps         integer,
  distance_km   numeric(6,2),
  calories      integer not null default 0,
  logged_at     timestamptz not null default now()
);
create index exercise_logs_user_date_idx on public.exercise_logs (user_id, logged_at desc);
alter table public.exercise_logs enable row level security;
create policy "exercise_logs_select_own" on public.exercise_logs for select using (auth.uid() = user_id);
create policy "exercise_logs_insert_own" on public.exercise_logs for insert with check (auth.uid() = user_id);
create policy "exercise_logs_delete_own" on public.exercise_logs for delete using (auth.uid() = user_id);

-- ============================================================
-- 7. MEAL_PRESETS (future: one-tap meals) — created now so the
--    tables exist before the UI lands
-- ============================================================
create table public.meal_presets (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text not null,
  meal_type  text check (meal_type in ('breakfast','lunch','dinner','snack')),
  created_at timestamptz not null default now()
);
create table public.meal_preset_items (
  id           uuid primary key default uuid_generate_v4(),
  preset_id    uuid not null references public.meal_presets (id) on delete cascade,
  food_item_id uuid references public.food_items (id) on delete set null,
  quantity     numeric(8,2) not null default 1
);
alter table public.meal_presets enable row level security;
alter table public.meal_preset_items enable row level security;
create policy "presets_select_own" on public.meal_presets for select using (auth.uid() = user_id);
create policy "presets_insert_own" on public.meal_presets for insert with check (auth.uid() = user_id);
create policy "presets_delete_own" on public.meal_presets for delete using (auth.uid() = user_id);
create policy "preset_items_select_own" on public.meal_preset_items
  for select using (exists (select 1 from public.meal_presets p where p.id = preset_id and p.user_id = auth.uid()));
create policy "preset_items_insert_own" on public.meal_preset_items
  for insert with check (exists (select 1 from public.meal_presets p where p.id = preset_id and p.user_id = auth.uid()));
create policy "preset_items_delete_own" on public.meal_preset_items
  for delete using (exists (select 1 from public.meal_presets p where p.id = preset_id and p.user_id = auth.uid()));

-- ============================================================
-- 8. SEED — curated Indian + common foods (system database)
-- ============================================================
insert into public.food_items (source, name, serving_label, calories, protein_g, carbs_g, fat_g) values
  ('system', 'Idli (steamed rice cake)',          '1 idli (60 g)',        58,  1.9, 12.0, 0.2),
  ('system', 'Plain Dosa',                        '1 dosa (70 g)',       135,  3.2, 24.0, 2.8),
  ('system', 'Cooked White Rice',                 '1 cup (150 g)',       205,  4.4, 45.0, 0.4),
  ('system', 'Dal (lentil soup)',                 '1 cup (200 g)',       180, 11.0, 28.0, 2.5),
  ('system', 'Chapati (roti)',                    '1 chapati (40 g)',    104,  3.0, 18.0, 2.0),
  ('system', 'Mixed Vegetable Curry',             '1 cup (150 g)',       120,  3.0, 15.0, 6.0),
  ('system', 'Paneer Butter Masala',              '1 cup (150 g)',       340, 14.0, 10.0, 27.0),
  ('system', 'Chicken Curry (home style)',        '1 cup (150 g)',       260, 24.0,  6.0, 15.0),
  ('system', 'Masala Omelette',                   '1 omelette (100 g)',  190, 12.0,  2.0, 14.0),
  ('system', 'Masala Chai (with milk & sugar)',   '1 glass (200 ml)',    100,  2.5, 14.0,  4.0),
  ('system', 'Curd / Yogurt (plain)',             '1 cup (150 g)',       100,  6.0,  8.0,  5.0),
  ('system', 'Samosa (fried)',                    '1 samosa (50 g)',     210,  3.5, 22.0, 12.0),
  ('system', 'Mango (fresh)',                     '1 medium (150 g)',     90,  0.8, 22.0,  0.5),
  ('system', 'Banana',                            '1 medium (118 g)',    105,  1.3, 27.0,  0.4),
  ('system', 'Milk (whole)',                      '1 glass (245 ml)',    150,  8.0, 12.0,  8.0),
  ('system', 'Grilled Chicken Breast',            '100 g',               165, 31.0,  0.0,  3.6),
  ('system', 'Boiled Egg',                        '1 egg (50 g)',         78,  6.3,  0.6,  5.3),
  ('system', 'Brown Bread',                       '1 slice (30 g)',       80,  3.0, 14.0,  1.0),
  ('system', 'Peanut Butter',                     '1 tbsp (16 g)',        94,  4.0,  3.5,  8.0),
  ('system', 'Almonds',                           '1 handful (28 g)',    164,  6.0,  6.0, 14.0)
on conflict do nothing;
