-- =====================================================================
-- GAME ZONE — Supabase schema
-- Run this whole file once in Supabase Dashboard → SQL Editor → New query.
-- It is safe to re-run: objects are created with IF NOT EXISTS / OR REPLACE.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------
-- 1. Availability settings (opening hours, slot length, station count)
-- ---------------------------------------------------------------------
create table if not exists public.availability_settings (
  id              int primary key default 1 check (id = 1),
  open_min        int  not null default 660  check (open_min between 0 and 1439),   -- 11:00
  close_min       int  not null default 1380 check (close_min between 1 and 1440),  -- 23:00
  slot_step_min   int  not null default 60   check (slot_step_min in (30, 60)),
  stations        int  not null default 1    check (stations between 1 and 50),     -- consoles that can run in parallel
  max_days_ahead  int  not null default 30   check (max_days_ahead between 1 and 365),
  whatsapp_number text not null default '919345386055',
  timezone        text not null default 'Asia/Kolkata',
  updated_at      timestamptz not null default now(),
  check (close_min > open_min)
);
insert into public.availability_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 2. Games (pricing is per group per hour, by number of players)
-- ---------------------------------------------------------------------
create table if not exists public.games (
  id          text primary key,
  title       text not null,
  tagline     text,
  description text,
  genre       text,
  price_1     int  not null default 150 check (price_1 >= 0),
  price_2     int  not null default 200 check (price_2 >= 0),
  price_3     int  not null default 250 check (price_3 >= 0),
  max_players int  not null default 3   check (max_players between 1 and 3),
  active      boolean not null default true,
  sort_order  int  not null default 0,
  image_url   text,
  accent      text not null default '#ffc400',
  shape       text,            -- particle character key used on the website
  updated_at  timestamptz not null default now()
);

insert into public.games (id, title, tagline, description, genre, price_1, price_2, price_3, max_players, sort_order, accent, shape, image_url) values
 ('gta-vi', 'GTA VI', 'Welcome back to Vice.', 'Neon nights, fast cars and a sun-drenched state full of trouble.', 'Open World · Crime', 140, 140, 140, 3, 1, '#ff4fa3', 'vice', '/games/gta-vi.webp'),
 ('god-of-war-ragnarok', 'God of War Ragnarök', 'Fimbulwinter is ending.', 'Axe in hand, travel the Nine Realms in one of the most cinematic games ever made.', 'Action · Adventure', 150, 200, 250, 3, 2, '#e8443a', 'warrior', '/games/god-of-war-ragnarok.webp'),
 ('mortal-kombat-2', 'Mortal Kombat 2', 'Get over here.', 'Brutal one-on-one fights and finishers. Bring a rival and play first to five.', 'Fighting', 150, 200, 250, 3, 3, '#ffc400', 'ninja', '/games/mortal-kombat-2.webp'),
 ('nba-2k27', 'NBA 2K27', 'Run the court with your crew.', 'Pick your squad, call the plays and settle it on the hardwood.', 'Sports', 150, 200, 250, 3, 4, '#ff3b3b', 'ball', '/games/nba-2k27.webp'),
 ('asphalt-8', 'Asphalt 8: Airborne', 'Nitro on. Rivals off.', 'High-speed arcade racing with jumps, drifts and supercars. Race your friends head to head.', 'Racing', 150, 200, 250, 3, 5, '#ff3b30', 'car', '/games/asphalt-8.webp'),
 ('ghost-of-tsushima', 'Ghost of Tsushima', 'Honour dies on the battlefield.', 'Duel, sneak and ride across feudal Japan as the last samurai of Tsushima.', 'Action · Samurai', 150, 200, 250, 3, 6, '#e8e2d4', 'samurai', '/games/ghost-of-tsushima.webp'),
 ('spider-man-2', 'Marvel''s Spider-Man 2', 'Swing through a living New York.', 'Two heroes, one city. Web-swing across Manhattan and Brooklyn.', 'Action · Open World', 150, 200, 250, 3, 7, '#e62429', 'spidey', '/games/spider-man-2.webp')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 3. Customers
-- ---------------------------------------------------------------------
create table if not exists public.customers (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  phone           text not null unique,
  created_at      timestamptz not null default now(),
  last_booking_at timestamptz
);

-- ---------------------------------------------------------------------
-- 4. Bookings
-- ---------------------------------------------------------------------
create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  booking_code  text not null unique,
  customer_id   uuid references public.customers(id) on delete set null,
  customer_name text not null,
  phone         text not null,
  game_id       text references public.games(id) on delete set null,
  game_title    text not null,
  players       int  not null check (players between 1 and 3),
  booking_date  date not null,
  start_min     int  not null check (start_min between 0 and 1439),
  duration_min  int  not null check (duration_min between 30 and 720 and duration_min % 30 = 0),
  station       int  not null default 1 check (station >= 1),
  hourly_rate   int  not null,
  total_amount  int  not null,
  status        text not null default 'pending'
                check (status in ('pending','confirmed','arrived','completed','no_show','cancelled')),
  source        text not null default 'web' check (source in ('web','walk_in')),
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (start_min + duration_min <= 1440),
  -- The database itself refuses two active bookings on the same station at overlapping times.
  constraint bookings_no_overlap exclude using gist (
    station with =,
    booking_date with =,
    int4range(start_min, start_min + duration_min) with &&
  ) where (status in ('pending','confirmed','arrived','completed'))
);

create index if not exists bookings_date_idx   on public.bookings (booking_date);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_phone_idx  on public.bookings (phone);

-- ---------------------------------------------------------------------
-- 5. Admin users (link Supabase Auth users that may use /admin)
-- ---------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;

drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings for each row execute function public.touch_updated_at();
drop trigger if exists games_touch on public.games;
create trigger games_touch before update on public.games for each row execute function public.touch_updated_at();
drop trigger if exists settings_touch on public.availability_settings;
create trigger settings_touch before update on public.availability_settings for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security
-- Customers never read bookings or customers directly: they book through
-- create_booking() and see availability through get_booked_ranges(),
-- which exposes no names or phone numbers.
-- ---------------------------------------------------------------------
alter table public.availability_settings enable row level security;
alter table public.games        enable row level security;
alter table public.customers    enable row level security;
alter table public.bookings     enable row level security;
alter table public.admin_users  enable row level security;

drop policy if exists settings_read  on public.availability_settings;
drop policy if exists settings_admin on public.availability_settings;
create policy settings_read  on public.availability_settings for select using (true);
create policy settings_admin on public.availability_settings for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists games_read  on public.games;
drop policy if exists games_admin on public.games;
create policy games_read  on public.games for select using (active or public.is_admin());
create policy games_admin on public.games for all    using (public.is_admin()) with check (public.is_admin());

drop policy if exists customers_admin on public.customers;
create policy customers_admin on public.customers for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists bookings_admin on public.bookings;
create policy bookings_admin on public.bookings for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists admin_self on public.admin_users;
create policy admin_self on public.admin_users for select using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Public availability: only times and station numbers, no personal data
-- ---------------------------------------------------------------------
create or replace function public.get_booked_ranges(p_date date)
returns table (start_min int, duration_min int, station int)
language sql stable security definer set search_path = public as $$
  select b.start_min, b.duration_min, b.station
  from public.bookings b
  where b.booking_date = p_date
    and b.status in ('pending','confirmed','arrived','completed');
$$;

-- ---------------------------------------------------------------------
-- create_booking: validates everything server-side, computes the price,
-- assigns a free station and generates a unique booking ID.
-- Anonymous callers always get status 'pending' (awaiting WhatsApp confirmation).
-- ---------------------------------------------------------------------
create or replace function public.create_booking(
  p_name         text,
  p_phone        text,
  p_game_id      text,
  p_players      int,
  p_date         date,
  p_start_min    int,
  p_duration_min int,
  p_status       text default 'pending',
  p_source       text default 'web',
  p_notes        text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s          public.availability_settings%rowtype;
  g          public.games%rowtype;
  v_admin    boolean := public.is_admin();
  v_local    timestamp;
  v_today    date;
  v_now_min  int;
  v_phone    text;
  v_name     text := btrim(coalesce(p_name, ''));
  v_rate     int;
  v_total    int;
  v_station  int;
  v_cust     uuid;
  v_code     text;
  v_id       uuid;
  v_status   text := 'pending';
  v_source   text := 'web';
  v_pending  int;
  v_min_dur  int;
  v_max_dur  int;
begin
  select * into s from public.availability_settings where id = 1;
  v_local   := now() at time zone s.timezone;
  v_today   := v_local::date;
  v_now_min := extract(hour from v_local)::int * 60 + extract(minute from v_local)::int;

  if length(v_name) < 2 or length(v_name) > 80 then raise exception 'INVALID_NAME'; end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(v_phone) = 12 and left(v_phone, 2) = '91' then v_phone := substr(v_phone, 3);
  elsif length(v_phone) = 11 and left(v_phone, 1) = '0' then v_phone := substr(v_phone, 2); end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'INVALID_PHONE'; end if;

  select * into g from public.games where id = p_game_id;
  if not found or (not g.active and not v_admin) then raise exception 'INVALID_GAME'; end if;
  if p_players is null or p_players < 1 or p_players > g.max_players then raise exception 'INVALID_PLAYERS'; end if;

  v_min_dur := case when v_admin then 30 else 60 end;
  v_max_dur := case when v_admin then 720 else 240 end;
  if p_duration_min is null or p_duration_min % 30 <> 0 or p_duration_min < v_min_dur or p_duration_min > v_max_dur then
    raise exception 'INVALID_DURATION';
  end if;

  if p_date is null or p_start_min is null then raise exception 'INVALID_SLOT'; end if;
  if p_start_min < s.open_min or p_start_min + p_duration_min > s.close_min then raise exception 'OUTSIDE_HOURS'; end if;

  if v_admin then
    v_status := coalesce(nullif(p_status, ''), 'confirmed');
    v_source := coalesce(nullif(p_source, ''), 'walk_in');
    if v_status not in ('pending','confirmed','arrived','completed') then raise exception 'INVALID_STATUS'; end if;
    if v_source not in ('web','walk_in') then v_source := 'walk_in'; end if;
    if p_start_min % 30 <> 0 then raise exception 'INVALID_SLOT'; end if;
  else
    if (p_start_min - s.open_min) % s.slot_step_min <> 0 then raise exception 'INVALID_SLOT'; end if;
    if p_date < v_today or (p_date = v_today and p_start_min <= v_now_min) then raise exception 'SLOT_IN_PAST'; end if;
    if p_date > v_today + s.max_days_ahead then raise exception 'TOO_FAR_AHEAD'; end if;
    -- simple abuse guard: at most 3 upcoming unconfirmed bookings per phone number
    select count(*) into v_pending from public.bookings
      where phone = v_phone and status = 'pending' and booking_date >= v_today;
    if v_pending >= 3 then raise exception 'TOO_MANY_PENDING'; end if;
  end if;

  v_rate  := case p_players when 1 then g.price_1 when 2 then g.price_2 else g.price_3 end;
  v_total := round(v_rate * p_duration_min / 60.0);

  -- serialise bookings for the same date so two people cannot grab the same station at once
  perform pg_advisory_xact_lock(hashtext('gz-booking-' || p_date::text));

  select st into v_station
  from generate_series(1, s.stations) st
  where not exists (
    select 1 from public.bookings b
    where b.booking_date = p_date
      and b.station = st
      and b.status in ('pending','confirmed','arrived','completed')
      and int4range(b.start_min, b.start_min + b.duration_min) && int4range(p_start_min, p_start_min + p_duration_min)
  )
  order by st
  limit 1;
  if v_station is null then raise exception 'SLOT_TAKEN'; end if;

  insert into public.customers (name, phone, last_booking_at)
  values (v_name, v_phone, now())
  on conflict (phone) do update set name = excluded.name, last_booking_at = now()
  returning id into v_cust;

  loop
    v_code := 'GZ' || to_char(p_date, 'MMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
    exit when not exists (select 1 from public.bookings where booking_code = v_code);
  end loop;

  insert into public.bookings (booking_code, customer_id, customer_name, phone, game_id, game_title, players,
                               booking_date, start_min, duration_min, station, hourly_rate, total_amount,
                               status, source, notes)
  values (v_code, v_cust, v_name, v_phone, g.id, g.title, p_players,
          p_date, p_start_min, p_duration_min, v_station, v_rate, v_total,
          v_status, v_source, nullif(btrim(coalesce(p_notes, '')), ''))
  returning id into v_id;

  return jsonb_build_object(
    'id', v_id, 'booking_code', v_code, 'customer_name', v_name, 'phone', v_phone,
    'game_id', g.id, 'game_title', g.title, 'players', p_players, 'booking_date', p_date,
    'start_min', p_start_min, 'duration_min', p_duration_min, 'station', v_station,
    'hourly_rate', v_rate, 'total_amount', v_total, 'status', v_status, 'source', v_source
  );
exception
  when exclusion_violation then raise exception 'SLOT_TAKEN';
end;
$$;

revoke all on function public.create_booking(text,text,text,int,date,int,int,text,text,text) from public;
grant execute on function public.create_booking(text,text,text,int,date,int,int,text,text,text) to anon, authenticated;
grant execute on function public.get_booked_ranges(date) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- Live updates for the admin dashboard (RLS still applies to realtime)
do $$ begin
  alter publication supabase_realtime add table public.bookings;
exception when others then null; end $$;

-- ---------------------------------------------------------------------
-- After creating your admin login in Authentication → Users, run:
--   insert into public.admin_users (user_id, email)
--   select id, email from auth.users where email = 'you@example.com';
-- ---------------------------------------------------------------------
