# AUTAPLATE – užsakymų valdymas

Privati programa vienam administratoriui: klientai, užsakymai, statusų srautas su automatiniais el. laiškais (Resend), skydelis ir sąskaitų PDF.
**Stack:** Next.js 15 (App Router) · Supabase (Postgres + Auth + Storage) · Resend · Cloudflare Workers (OpenNext).

## Paleidimas – žingsniai

1. **Supabase projektas**
   - Sukurkite projektą, SQL Editor'iuje paleiskite pagal eilę `supabase/migrations/20261222000001_init.sql` ir `…000002_invoice_fields.sql` (arba `supabase db push`).
   - *Authentication → Sign In / Providers → Email*: **išjunkite „Allow new users to sign up“**.
   - *Authentication → Users → Add user*: sukurkite savo paskyrą (el. paštas + slaptažodis).
   - Padarykite save administratoriumi (SQL Editor):
     ```sql
     insert into public.admin_users (user_id) select id from auth.users where email = 'JŪSŲ@EL.PAŠTAS';
     ```
     RLS leidžia skaityti/rašyti **tik** `admin_users` lentelėje esančiam vartotojui; kiti prisijungę vartotojai (ir anoniminiai) nemato nieko.
2. **Resend**: patvirtinkite domeną `autaplate.com` (DNS: SPF/DKIM), sukurkite API raktą.
3. **Aplinkos kintamieji** – žr. `.env.example` (lokaliai `.env.local`).
   Cloudflare: `NEXT_PUBLIC_*` nustatykite kaip *build variables*, o `RESEND_API_KEY` – `npx wrangler secret put RESEND_API_KEY`.
   `NEXT_PUBLIC_APP_URL` turi būti vieša programos nuoroda – iš jos laiškuose užkraunamas logotipas (`/logo.png`).
4. **Diegimas**: `npm run deploy` (arba `npm run preview` lokaliai Workers aplinkoje). Lokaliai: `npm run dev`.
5. Prisijunkite → **Nustatymai**: užpildykite įmonės kodą, **IBAN**, banką, atsiėmimo adresą ir laiką (naudojami sąskaitoje ir laiškuose).

## Diegimas į Vercel (alternatyva Cloudflare)

1. Įkelkite projektą į GitHub (jau yra šakoje) arba naudokite `vercel` CLI. Vercel → *Add New Project* → importuokite repozitoriją. Framework: Next.js (aptinkamas automatiškai), build komandos keisti nereikia.
2. *Settings → Environment Variables*: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL` (jūsų Vercel adresas), `RESEND_API_KEY`, `EMAIL_FROM`.
3. Supabase: *Authentication → URL Configuration* nustatykite Site URL į Vercel adresą.

## Kaip veikia

- **Užsakymo nr.** `AP-YYYY-NNN` generuoja DB (skaitiklis kiekvieniems metams iš naujo). Suma = pozicijos + pristatymas (perskaičiuoja DB trigeriai).
- **Statusai:** Naujas → Apmokėta → Gaminama → Paruošta → Išsiųsta/Atiduota (paskutinis pavadinimas pagal pristatymo tipą). Mygtukai užsakymo puslapyje (visi statusai) ir sąraše/skydelyje (kitas statusas).
- **Laiškai** siunčiami keičiant į *Apmokėta*, *Paruošta*, *Išsiųsta*. Prieš keičiant atsidaro peržiūra su jungikliu „Siųsti laišką klientui“ (pagal nutylėjimą įjungta tik keičiant statusą pirmyn ir jei klientas turi el. paštą). *Išsiųsta* lange galima įrašyti sekimo numerį. *Atiduota* (atsiėmimas vietoje) ir *Gaminama* laiškų nesiunčia. Kiekvienas bandymas (sėkmė/klaida) įrašomas į užsakymo laiškų žurnalą su visu turiniu. Jei Resend nepavyksta, statusas vis tiek pasikeičia ir parodomas įspėjimas.
- **Skydelis:** užsakymai pagal statusą, neapmokėti paryškinti raudonai, atskiras blokas „laukia ilgiau nei 3 d.“ (pagal `status_changed_at`).
- **Sąskaita PDF:** `/orders/{id}/invoice` (LT) ir `/orders/{id}/invoice?lang=en` (EN) – mygtukai užsakymo puslapyje. Dizainas atkartoja jūsų sąskaitos pavyzdį (Montserrat, juoda antraštė, raudoni brūkšniai). Pirkėjo adresas imamas iš kliento kortelės. Numeris = užsakymo numeris, data = užsakymo sukūrimo data. Jei Nustatymuose PVM tarifas > 0, kainos laikomos **su PVM** ir PDF parodo išskaidymą.
- **Nuotraukos** keliamos tiesiai į privatų Supabase Storage bucket'ą `order-photos` (prieiga tik administratoriui, rodomos per laikinas nuorodas).

## Testai

```bash
npm test                      # statusų/laiškų logika
node scripts/test-db.mjs      # migracija + RLS patikra atmintyje (PGlite)
npx tsx scripts/test-pdf.mts out.pdf [many]   # sugeneruoja bandomąją sąskaitą
```

## Pastaba dėl dizaino elementų

`public/logo.png` išgautas iš jūsų sąskaitos PDF (permatomas, baltas/raudonas – skirtas juodam fonui); `src/app/icon.png` – AP ženklelis. Pakeitus `public/logo.png`, paleiskite `node scripts/build-fonts.mjs`, kad logotipas būtų įterptas ir į PDF.
