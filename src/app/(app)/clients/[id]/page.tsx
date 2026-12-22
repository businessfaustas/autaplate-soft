import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ClientForm } from "@/components/client-form";
import { OrderCard, type OrderWithClient } from "@/components/order-card";
import type { Client } from "@/lib/types";

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params; const { error } = await searchParams;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();
  const { data: orders } = await supabase.from("orders").select("*, client:clients(id,name,email)").eq("client_id", id).order("created_at", { ascending: false });
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div><h1 className="mb-4 text-2xl font-bold">{client.name}</h1><ClientForm client={client as Client} error={error} /></div>
      <div>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">Užsakymai</h2><Link href={`/orders/new?client=${id}`} className="btn btn-red btn-sm">+ Naujas</Link></div>
        <div className="space-y-2">{((orders ?? []) as unknown as OrderWithClient[]).map((o) => <OrderCard key={o.id} o={o} showStatus />)}
          {!orders?.length && <p className="text-sm text-zinc-500">Užsakymų nėra.</p>}</div>
      </div>
    </div>
  );
}
