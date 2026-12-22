import { ServiceForm } from "@/components/service-form";
export default async function NewService({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (<div className="max-w-xl"><h1 className="mb-4 text-2xl font-bold">Nauja paslauga</h1><ServiceForm error={error} /></div>);
}
