import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("id,name,email,phone,orders(count)").order("name").limit(1000);
  const needle = q.trim().toLowerCase();
  const clients = (data ?? []).filter((c) => !needle || `${c.name} ${c.email ?? ""} ${c.phone ?? ""}`.toLowerCase().includes(needle));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Klientai</h1><Link href="/clients/new" className="btn btn-red">+ Naujas</Link></div>
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Ieškoti pagal vardą, el. paštą, telefoną…" className="input" /><button className="btn">Ieškoti</button></form>
      <div className="space-y-2">
        {clients.map((c) => (
          <Link key={c.id} href={`/clients/${c.id}`} className="card flex items-center justify-between !p-3 hover:border-brand">
            <div className="min-w-0"><p className="font-semibold">{c.name}</p><p className="truncate text-xs text-zinc-400">{[c.email, c.phone].filter(Boolean).join(" · ")}</p></div>
            <span className="badge bg-zinc-800 text-zinc-300">{(c.orders as unknown as { count: number }[])[0]?.count ?? 0} užs.</span>
          </Link>
        ))}
        {!clients.length && <p className="card text-center text-zinc-500">Klientų nerasta.</p>}
      </div>
    </div>
  );
}
