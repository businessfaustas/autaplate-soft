import { createClient } from "@/lib/supabase/server";
import { OrderForm } from "@/components/order-form";
import { getServices } from "@/lib/data";

export default async function NewOrder({ searchParams }: { searchParams: Promise<{ client?: string; error?: string }> }) {
  const { client, error } = await searchParams;
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id,name,email,phone").order("name");
  return (<div><h1 className="mb-4 text-2xl font-bold">Naujas užsakymas</h1><OrderForm services={await getServices()} clients={clients ?? []} presetClient={client} error={error} /></div>);
}
