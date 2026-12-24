// Vercel serverless function: receives the homepage inquiry form and emails it via Resend.
// Required env vars (Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY  – API key from https://resend.com
//   CONTACT_TO      – inbox that receives inquiries
// Optional:
//   CONTACT_FROM    – verified sender, e.g. "Clark Lee Website <hello@yourdomain.com>"
//                     (defaults to Resend's test sender, which can only deliver to the Resend account owner)

const INTERESTS = {
  home: 'Residential Homes',
  investment: 'Real Estate Investment',
  commercial: 'Commercial',
  business: 'Business sale / acquisition',
  unsure: 'Not sure yet',
};
const TIMING = {
  soon: 'Within a month',
  quarter: '1–3 months',
  later: '3+ months',
  exploring: 'Just exploring',
};
const LANGUAGES = { en: 'English', ko: 'Korean' };

const clean = (value, max) =>
  String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, max);
const oneLine = (value) => value.replace(/[\r\n]+/g, ' ');

const DEFAULT_FROM = 'Website Inquiry <onboarding@resend.dev>';
const FROM_PATTERN = /^(?:[^<>@\r\n]+<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)$/;

// Accept "email@domain.com" or "Name <email@domain.com>". Tolerate stray quotes/spaces
// pasted into the env var; fall back to Resend's test sender if the value is still invalid.
function resolveFrom(raw) {
  const value = String(raw ?? '').trim().replace(/^(['"`])(.*)\1$/, '$2').trim();
  if (!value) return DEFAULT_FROM;
  if (FROM_PATTERN.test(value)) return value;
  console.warn('contact: CONTACT_FROM is not a valid sender, using default', JSON.stringify(value));
  return DEFAULT_FROM;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { RESEND_API_KEY, CONTACT_TO, CONTACT_FROM } = process.env;
  if (!RESEND_API_KEY || !CONTACT_TO) {
    console.error('contact: RESEND_API_KEY or CONTACT_TO is not set');
    return res.status(500).json({ error: 'Not configured' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON' });
    }
  }
  body = body && typeof body === 'object' ? body : {};

  // Basic spam traps: hidden honeypot field filled, or form submitted implausibly fast.
  // Respond as if successful so bots get no signal.
  const trapped = clean(body.hp_x7, 200);
  const elapsed = Number(body.elapsed);
  if (trapped || elapsed < 2500) {
    console.warn('contact: dropped as spam', { honeypot: Boolean(trapped), elapsed });
    return res.status(200).json({ ok: true });
  }

  const name = oneLine(clean(body.fullName, 100));
  const phone = oneLine(clean(body.phone, 40));
  const email = oneLine(clean(body.email, 200));
  const message = clean(body.message, 3000);
  const interest = INTERESTS[body.interest] || 'Not specified';
  const timing = TIMING[body.timing] || 'Not specified';
  const preferred = LANGUAGES[body.preferredLanguage] || 'Not specified';
  const siteLanguage = LANGUAGES[body.siteLanguage] || 'Unknown';

  if (!name) return res.status(400).json({ error: 'Name is required' });
  if (!phone && !email) return res.status(400).json({ error: 'Phone or email is required' });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email' });
  }

  const text = [
    `Name: ${name}`,
    `Phone: ${phone || '-'}`,
    `Email: ${email || '-'}`,
    `Interest: ${interest}`,
    `Timing: ${timing}`,
    `Preferred language: ${preferred}`,
    `Site language: ${siteLanguage}`,
    '',
    message || '(no message)',
  ].join('\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resolveFrom(CONTACT_FROM),
        to: [CONTACT_TO],
        subject: `New inquiry · ${interest} · ${name}`,
        text,
        ...(email ? { reply_to: email } : {}),
      }),
    });
    const result = await response.text();
    if (!response.ok) {
      console.error('contact: Resend error', response.status, result);
      return res.status(502).json({ error: 'Send failed' });
    }
    console.log('contact: sent via Resend', result);
  } catch (error) {
    console.error('contact: request to Resend failed', error);
    return res.status(502).json({ error: 'Send failed' });
  }

  return res.status(200).json({ ok: true });
};
