-- Paslaugų katalogas (plytelės su nuotraukomis užsakymo formoje)
create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text,
  default_price numeric(10,2) not null default 0 check (default_price >= 0),
  photo_path text,                       -- kelias bucket'e order-photos, pvz. services/<uuid>.jpg
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.services enable row level security;
alter table public.services force row level security;
create policy "admin only" on public.services for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.services from anon;
