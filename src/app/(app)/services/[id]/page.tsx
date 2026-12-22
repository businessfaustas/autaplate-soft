import { notFound } from "next/navigation";
import { getServices } from "@/lib/data";
import { ServiceForm } from "@/components/service-form";

export default async function EditService({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params; const { error } = await searchParams;
  const s = (await getServices(true)).find((x) => x.id === id);
  if (!s) notFound();
  return (<div className="max-w-xl"><h1 className="mb-4 text-2xl font-bold">{s.name}</h1><ServiceForm service={s} photoUrl={s.photoUrl} error={error} /></div>);
}
