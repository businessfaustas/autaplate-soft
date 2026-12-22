-- Papildomi laukai sąskaitai faktūrai (pagal AUTAPLATE sąskaitos pavyzdį)
alter table public.clients add column address text;               -- „Pirkėjas“ adresas (gatvė, miestas, šalis)
alter table public.settings add column contact_name text not null default '';   -- pvz. savininko vardas, rodomas po įmonės pavadinimu
alter table public.settings add column beneficiary text not null default '';    -- mokėjimo gavėjas (jei kitoks nei įmonės pavadinimas)
alter table public.settings add column invoice_note_en text not null default 'Thank you for your order. Production starts once payment is received.';
