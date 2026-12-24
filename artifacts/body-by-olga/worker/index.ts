// Noskov Fitness website Worker.
// Serves the static Astro site and handles two form endpoints, POST /api/coaching (coaching requests) and
// POST /api/support (the support/contact page), which email the message through Google Workspace SMTP.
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

  const text = `New coaching request from the website\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone || '-'}\n\nWhat they want help with:\n${message || '-'}\n`;
  const html = `<p><strong>New coaching request from the website</strong></p>
<p>Name: ${esc(name)}<br>Email: <a href="mailto:${esc(email)}">${esc(email)}</a><br>Phone: ${esc(phone || '-')}</p>
<p>What they want help with:<br>${esc(message || '-').replace(/\n/g, '<br>')}</p>`;
  const ok = await send(env, 'coaching form', { name, email, subject: `Coaching request: ${name}`, text, html });
  return reply(ok, ok ? 200 : 502);
}

// Emails one form message to COACHING_TO. Returns false (and logs why) if it can't.
async function send(env: Env, what: string, m: { name: string; email: string; subject: string; text: string; html: string }): Promise<boolean> {
  if (!env.SMTP_USER || !env.SMTP_PASS) {
    console.error(`${what}: SMTP_USER / SMTP_PASS not set`);
    return false;
  }
  try {
    await WorkerMailer.send(
      { host: 'smtp.gmail.com', port: 465, secure: true, authType: 'plain', credentials: { username: env.SMTP_USER, password: env.SMTP_PASS } },
      {
        from: { name: 'Noskov Fitness website', email: env.SMTP_USER },
        to: env.COACHING_TO.split(',').map((s) => s.trim()).filter(Boolean),
        reply: { name: m.name, email: m.email },
        subject: m.subject,
        text: m.text,
        html: m.html,
      },
    );
    return true;
  } catch (e) {
    console.error(`${what}: send failed`, e);
    return false;
  }
}

async function support(req: Request, env: Env): Promise<Response> {
  const reply = (ok: boolean, status: number) => Response.json({ ok }, { status });
  let form: FormData;
  try { form = await req.formData(); } catch { return reply(false, 400); }
  if (clean(form.get('website'), 200)) return reply(true, 200); // honeypot
  const name = clean(form.get('name'), 120);
  const email = clean(form.get('email'), 200);
  const message = clean(form.get('message'), 4000);
  if (!name || !emailOk(email) || !message) return reply(false, 400);
  const text = `New support message from the website\n\nName: ${name}\nEmail: ${email}\n\n${message}\n`;
  const html = `<p><strong>New support message from the website</strong></p>
<p>Name: ${esc(name)}<br>Email: <a href="mailto:${esc(email)}">${esc(email)}</a></p>
<p>${esc(message).replace(/\n/g, '<br>')}</p>`;
  const ok = await send(env, 'support form', { name, email, subject: `Support: ${name}`, text, html });
  return reply(ok, ok ? 200 : 502);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/coaching' || url.pathname === '/api/support') {
      if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
      return url.pathname === '/api/coaching' ? coaching(req, env) : support(req, env);
    }
    return env.ASSETS.fetch(req);
  },
};
