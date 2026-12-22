import { login } from "../actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <form action={login} className="card w-full max-w-sm space-y-4 p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="-mx-6 -mt-6 !mb-5 rounded-t-xl border-b-4 border-brand bg-black p-5"><img src="/logo.png" alt="AUTAPLATE" className="h-14 w-auto" /></div>
        <div><label className="label" htmlFor="email">El. paštas</label><input id="email" name="email" type="email" required autoComplete="username" className="input" /></div>
        <div><label className="label" htmlFor="password">Slaptažodis</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
        {error && <p className="text-sm text-red-400">Neteisingas el. paštas arba slaptažodis.</p>}
        <button className="btn btn-red w-full">Prisijungti</button>
      </form>
    </main>
  );
}
