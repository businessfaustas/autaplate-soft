import { Resend } from "resend";

export type SendResult = { ok: true; id: string | null } | { ok: false; error: string };

export async function sendEmail(opts: { to: string; subject: string; html: string; attachments?: { filename: string; content: Uint8Array }[] }): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "Nenustatytas RESEND_API_KEY" };
  const from = process.env.EMAIL_FROM || "AUTAPLATE <info@autaplate.com>";
  try {
    const { data, error } = await new Resend(key).emails.send({ from, to: opts.to, subject: opts.subject, html: opts.html, replyTo: "info@autaplate.com", attachments: opts.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content) })) });
    if (error) return { ok: false, error: `${error.name}: ${error.message}` };
    return { ok: true, id: data?.id ?? null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
