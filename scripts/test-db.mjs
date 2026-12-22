// Validates the migration + RLS in an in-memory Postgres (PGlite) with Supabase auth/storage stubs.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema auth, storage, public to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;
  grant all on storage.objects to authenticated;
`);
await db.exec(readFileSync("supabase/migrations/20261222000001_init.sql", "utf8") + readFileSync("supabase/migrations/20261222000002_invoice_fields.sql", "utf8") + readFileSync("supabase/migrations/20261222000003_services.sql", "utf8") + readFileSync("supabase/migrations/20261222000004_email_attachment.sql", "utf8"));
await db.exec(`grant all on all tables in schema public to authenticated; grant select on all tables in schema public to anon;`);
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users values ('${A}'),('${B}'); insert into public.admin_users values ('${A}');`);
const as = async (uid, role, sql) => { await db.exec(`set role ${role}; select set_config('request.uid','${uid ?? ""}',false);`); try { return await db.query(sql); } finally { await db.exec("reset role"); } };
let fails = 0; const ok = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };

await as(A, "authenticated", `insert into clients (id,name,email) values ('aaaaaaaa-0000-0000-0000-000000000001','Jonas','j@x.lt')`);
const o1 = (await as(A, "authenticated", `insert into orders (client_id, shipping_price) values ('aaaaaaaa-0000-0000-0000-000000000001', 3.5) returning id, order_number, total`)).rows[0];
ok(/^AP-\d{4}-001$/.test(o1.order_number), `order number format ${o1.order_number}`);
const o2 = (await as(A, "authenticated", `insert into orders (client_id) values ('aaaaaaaa-0000-0000-0000-000000000001') returning order_number`)).rows[0];
ok(o2.order_number.endsWith("-002"), `auto-increment ${o2.order_number}`);
await as(A, "authenticated", `insert into order_items (order_id, description, qty, unit_price) values ('${o1.id}','Ženklelis',2,10),('${o1.id}','Lipdukas',1,5.25)`);
let t = (await as(A, "authenticated", `select total from orders where id='${o1.id}'`)).rows[0].total;
ok(Number(t) === 28.75, `total = items + shipping (${t})`);
await as(A, "authenticated", `update orders set shipping_price = 0 where id='${o1.id}'`);
t = (await as(A, "authenticated", `select total from orders where id='${o1.id}'`)).rows[0].total;
ok(Number(t) === 25.25, `total recalculated on shipping change (${t})`);
await as(A, "authenticated", `update orders set status='paid' where id='${o1.id}'`);
ok((await as(A, "authenticated", `select status_changed_at > created_at - interval '1 second' as x from orders where id='${o1.id}'`)).rows[0].x, "status_changed_at updated");

// RLS: not-admin user and anon see nothing / cannot write
ok((await as(B, "authenticated", `select * from orders`)).rows.length === 0, "non-admin authenticated reads 0 orders");
ok((await as(B, "authenticated", `select * from clients`)).rows.length === 0, "non-admin reads 0 clients");
let blocked = false; try { await as(B, "authenticated", `insert into clients (name) values ('hack')`); } catch { blocked = true; } ok(blocked, "non-admin insert blocked");
blocked = false; try { await as(B, "authenticated", `select next_order_number()`); } catch { blocked = true; } ok(blocked, "non-admin cannot burn order numbers");
ok((await as(null, "anon", `select * from orders`).catch(() => ({ rows: [] }))).rows.length === 0, "anon sees 0 orders (RLS)");
ok((await as(A, "authenticated", `select * from admin_users`)).rows.length === 0, "admin_users not readable by clients");
ok((await as(A, "authenticated", `select * from order_counters`)).rows.length === 0, "order_counters not readable directly");
await as(A, "authenticated", `insert into services (name, default_price) values ('Etiketė', 25)`);
ok((await as(A, "authenticated", `select * from services`)).rows.length === 1, "admin can use services");
ok((await as(B, "authenticated", `select * from services`)).rows.length === 0, "non-admin sees 0 services");
process.exit(fails ? 1 : 0);
