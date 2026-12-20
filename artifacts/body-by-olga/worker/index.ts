// Noskov Fitness website Worker.
// Serves the static Astro site and handles one endpoint: POST /api/coaching (the coaching contact form),
// which emails the request through Google Workspace SMTP.
import { WorkerMailer } from 'worker-mailer';

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  COACHING_TO: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
}

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? '').replace(/\r/g, '').trim().slice(0, max);
const emailOk = (s: string) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

async function coaching(req: Request, env: Env): Promise<Response> {
  const wantsJson = (req.headers.get('accept') ?? '').includes('application/json');
  const reply = (ok: boolean, status: number) =>
    wantsJson
      ? Response.json({ ok }, { status })
      : ok
        ? Response.redirect(new URL('/coaching/thanks/', req.url).toString(), 303)
        : new Response('Sorry, something went wrong. Please email info@noskovfitness.com.', { status });

  let form: FormData;
  try { form = await req.formData(); } catch { return reply(false, 400); }
  if (clean(form.get('website'), 200)) return reply(true, 200); // honeypot: pretend it worked

  const name = clean(form.get('name'), 120);
  const email = clean(form.get('email'), 200);
  const phone = clean(form.get('phone'), 40);
  const message = clean(form.get('message'), 4000);
  // Phone is required: Olga texts people to set up the call.
  if (!name || !emailOk(email) || phone.replace(/\D/g, '').length < 7) return reply(false, 400);

  if (!env.SMTP_USER || !env.SMTP_PASS) {
    console.error('coaching form: SMTP_USER / SMTP_PASS not set');
    return reply(false, 503);
  }

  const text = `New coaching request from the website\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone || '-'}\n\nWhat they want help with:\n${message || '-'}\n`;
  const html = `<p><strong>New coaching request from the website</strong></p>
<p>Name: ${esc(name)}<br>Email: <a href="mailto:${esc(email)}">${esc(email)}</a><br>Phone: ${esc(phone || '-')}</p>
<p>What they want help with:<br>${esc(message || '-').replace(/\n/g, '<br>')}</p>`;

  try {
    await WorkerMailer.send(
      { host: 'smtp.gmail.com', port: 465, secure: true, authType: 'plain', credentials: { username: env.SMTP_USER, password: env.SMTP_PASS } },
      {
        from: { name: 'Noskov Fitness website', email: env.SMTP_USER },
        to: env.COACHING_TO.split(',').map((s) => s.trim()).filter(Boolean),
        reply: { name, email },
        subject: `Coaching request: ${name}`,
        text,
        html,
      },
    );
  } catch (e) {
    console.error('coaching form: send failed', e);
    return reply(false, 502);
  }
  return reply(true, 200);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/coaching') {
      if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
      return coaching(req, env);
    }
    return env.ASSETS.fetch(req);
  },
};
