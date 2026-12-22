import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrderFull, getServices } from "@/lib/data";
import { OrderForm } from "@/components/order-form";

export default async function EditOrder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ client?: string; error?: string }> }) {
  const { id } = await params; const { client, error } = await searchParams;
  const order = await getOrderFull(id);
  if (!order) notFound();
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id,name,email,phone").order("name");
  return (<div><h1 className="mb-4 text-2xl font-bold">Redaguoti {order.order_number}</h1><OrderForm services={await getServices()} order={order} items={order.items} clients={clients ?? []} presetClient={client} error={error} /></div>);
}
