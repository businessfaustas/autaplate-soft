-- AUTAPLATE: duomenų modelis + RLS (tik vienas administratorius)

-- ───────────── Administratorius ─────────────
-- Vienintelis vartotojas, kuris gali skaityti/rašyti. Lentelė be policy = niekam nepasiekiama tiesiogiai.
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admin_users enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ───────────── Enum'ai ─────────────
create type public.order_status as enum ('new','paid','in_production','ready','done');
create type public.payment_status as enum ('unpaid','partial','paid');
create type public.delivery_type as enum ('pickup','omniva','dpd');

-- ───────────── Nustatymai (viena eilutė) ─────────────
create table public.settings (
  id boolean primary key default true check (id),
  company_name text not null default 'AUTAPLATE',
  company_code text not null default '',
  vat_code text not null default '',
  address text not null default 'Klaipėda, Lietuva',
  phone text not null default '',
  email text not null default 'info@autaplate.com',
  website text not null default 'autaplate.com',
  iban text not null default '',
  bank_name text not null default '',
  swift text not null default '',
  pickup_address text not null default 'Klaipėda',
  pickup_hours text not null default 'I–V 9:00–17:00, susitarus iš anksto',
  invoice_note text not null default 'Dėkojame, kad pasirinkote AUTAPLATE!',
  vat_rate numeric(5,2) not null default 0 check (vat_rate >= 0 and vat_rate <= 100)
);
insert into public.settings (id) values (true);

-- ───────────── Klientai ─────────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);
create index clients_name_idx on public.clients (lower(name));

-- ───────────── Užsakymo numeriai AP-YYYY-NNN ─────────────
create table public.order_counters (
  year int primary key,
  last_number int not null default 0
);

create or replace function public.next_order_number() returns text
language plpgsql security definer set search_path = public as $$
declare y int := extract(year from (now() at time zone 'Europe/Vilnius'))::int; n int;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.order_counters (year, last_number) values (y, 1)
  on conflict (year) do update set last_number = public.order_counters.last_number + 1
  returning last_number into n;
  return 'AP-' || y || '-' || lpad(n::text, 3, '0');
end $$;
revoke all on function public.next_order_number() from public;
grant execute on function public.next_order_number() to authenticated;

-- ───────────── Užsakymai ─────────────
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  client_id uuid not null references public.clients(id) on delete restrict,
  status public.order_status not null default 'new',
  status_changed_at timestamptz not null default now(),

  car_make text, car_model text, car_year int check (car_year is null or car_year between 1900 and 2100), car_vin text,

  delivery_type public.delivery_type not null default 'pickup',
  delivery_address text,              -- paštomato pavadinimas / adresas
  tracking_number text,
  shipping_price numeric(10,2) not null default 0 check (shipping_price >= 0),

  total numeric(10,2) not null default 0,   -- prekės + pristatymas (palaiko trigeriai)
  payment_status public.payment_status not null default 'unpaid',
  amount_paid numeric(10,2) not null default 0 check (amount_paid >= 0),

  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_client_idx on public.orders (client_id);
create index orders_status_idx on public.orders (status, status_changed_at);

create or replace function public.orders_before_write() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.order_number is null or new.order_number = '' then new.order_number := public.next_order_number(); end if;
    new.total := new.shipping_price;
  else
    new.updated_at := now();
    if new.status is distinct from old.status then new.status_changed_at := now(); end if;
    if new.shipping_price is distinct from old.shipping_price then
      new.total := coalesce((select sum(qty * unit_price) from public.order_items where order_id = new.id), 0) + new.shipping_price;
    end if;
  end if;
  return new;
end $$;
-- order_number NOT NULL: trigger turi suveikti prieš tikrinimą, todėl default'as:
alter table public.orders alter column order_number set default '';
create trigger orders_before_write before insert or update on public.orders
  for each row execute function public.orders_before_write();

-- ───────────── Pozicijos ─────────────
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  position int not null default 0,
  description text not null check (length(trim(description)) > 0),
  qty numeric(10,2) not null default 1 check (qty > 0),
  unit_price numeric(10,2) not null default 0 check (unit_price >= 0)
);
create index order_items_order_idx on public.order_items (order_id, position);

create or replace function public.order_items_recalc() returns trigger
language plpgsql as $$
declare oid uuid := coalesce(new.order_id, old.order_id);
begin
  update public.orders o
     set total = coalesce((select sum(qty * unit_price) from public.order_items where order_id = oid), 0) + o.shipping_price
   where o.id = oid;
  return null;
end $$;
create trigger order_items_recalc after insert or update or delete on public.order_items
  for each row execute function public.order_items_recalc();

-- ───────────── Nuotraukos ─────────────
create table public.order_photos (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  storage_path text not null,
  created_at timestamptz not null default now()
);
create index order_photos_order_idx on public.order_photos (order_id);

-- ───────────── Statusų istorija ─────────────
create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_at timestamptz not null default now()
);
create index order_status_history_idx on public.order_status_history (order_id, changed_at);

-- ───────────── El. laiškų žurnalas ─────────────
create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  to_status public.order_status,
  to_email text not null,
  subject text not null,
  html text,
  resend_id text,
  success boolean not null,
  error text,
  sent_at timestamptz not null default now()
);
create index email_log_order_idx on public.email_log (order_id, sent_at desc);

-- ───────────── RLS: tik administratorius ─────────────
do $$
declare t text;
begin
  foreach t in array array['settings','clients','orders','order_items','order_photos','order_status_history','email_log']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('create policy "admin only" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- order_counters: RLS įjungtas be policy → tiesiogiai niekam nepasiekiama; keičia tik security definer funkcija next_order_number().
alter table public.order_counters enable row level security;

-- Anoniminei rolei – jokių teisių
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;

-- ───────────── Nuotraukų saugykla (privatus bucket'as) ─────────────
insert into storage.buckets (id, name, public) values ('order-photos', 'order-photos', false) on conflict do nothing;
create policy "admin photos select" on storage.objects for select to authenticated using (bucket_id = 'order-photos' and public.is_admin());
create policy "admin photos insert" on storage.objects for insert to authenticated with check (bucket_id = 'order-photos' and public.is_admin());
create policy "admin photos update" on storage.objects for update to authenticated using (bucket_id = 'order-photos' and public.is_admin());
create policy "admin photos delete" on storage.objects for delete to authenticated using (bucket_id = 'order-photos' and public.is_admin());
