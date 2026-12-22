import { ClientForm } from "@/components/client-form";
export default async function NewClient({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (<div className="max-w-xl"><h1 className="mb-4 text-2xl font-bold">Naujas klientas</h1><ClientForm next={next} error={error} /></div>);
}
