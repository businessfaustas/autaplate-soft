-- Laiškų žurnale pažymime, ar buvo prisegtas failas (pvz. sąskaita PDF)
alter table public.email_log add column attachment_name text;
