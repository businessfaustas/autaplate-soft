import { createClient } from "@/lib/supabase/server";
import { getOrderFull, getSettings } from "@/lib/data";
import { generateInvoicePdf } from "@/lib/pdf/invoice";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  const order = await getOrderFull(id);
  if (!order) return new Response("Nerasta", { status: 404 });
  const pdf = await generateInvoicePdf({ order, items: order.items, client: order.client, settings: await getSettings(), lang: new URL(req.url).searchParams.get("lang") === "en" ? "en" : "lt" });
  return new Response(pdf as BodyInit, {
    headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${order.order_number}.pdf"`, "cache-control": "private, no-store" },
  });
}
