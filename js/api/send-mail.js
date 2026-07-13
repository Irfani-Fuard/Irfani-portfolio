const crypto = require('crypto');

const CSRF_SECRET = process.env.CSRF_SECRET || 'dev-only-fallback-secret-change-me';
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RECIPIENT_EMAIL = 'idtfvr@gmail.com';
const MAX_TOKEN_AGE_MS = 60 * 60 * 1000; // 1 hour
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function verifyCsrfToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [timestampStr, signature] = parts;
  const timestamp = Number(timestampStr);
  if (!Number.isFinite(timestamp)) return false;
  if (Date.now() - timestamp > MAX_TOKEN_AGE_MS) return false;

  const expected = crypto.createHmac('sha256', CSRF_SECRET).update(timestampStr).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  // Fallback: manually collect the stream (rare on Vercel, but safe to have)
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch (_) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ success: false, message: 'Method not allowed.' });
    return;
  }

  const body = await readJsonBody(req);
  const { name, email, message, website, csrf_token } = body || {};

  // Honeypot: real users never fill this hidden field. Pretend success
  // so bots don't learn anything, but skip actually sending the email.
  if (website) {
    res.status(200).json({ success: true });
    return;
  }

  if (!verifyCsrfToken(csrf_token)) {
    res.status(403).json({
      success: false,
      message: 'Your session expired. Please refresh the page and try again.',
    });
    return;
  }

  if (!name || !email || !message) {
    res.status(400).json({ success: false, message: 'Please fill out all required fields.' });
    return;
  }
  if (name.trim().length < 3) {
    res.status(400).json({ success: false, message: 'Name must be at least 3 characters.' });
    return;
  }
  if (!EMAIL_RE.test(email)) {
    res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    return;
  }
  if (message.trim().length < 10) {
    res.status(400).json({ success: false, message: 'Message must be at least 10 characters.' });
    return;
  }

  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set in Vercel environment variables.');
    res.status(500).json({
      success: false,
      message: 'Email service is not configured yet. Please try again later.',
    });
    return;
  }

  try {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        // onboarding@resend.dev works without domain verification, but can
        // only deliver to the email address you signed up to Resend with.
        // Verify a domain in Resend to send from your own address instead.
        from: 'Portfolio Contact Form <onboarding@resend.dev>',
        to: [RECIPIENT_EMAIL],
        reply_to: email,
        subject: `New message from ${name} via portfolio`,
        text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text();
      console.error('Resend API error:', resendRes.status, errText);
      res.status(502).json({
        success: false,
        message: 'Could not send your message right now. Please try again later.',
      });
      return;
    }

    res.status(200).json({ success: true });
  } catch (err) {
    console.error('Send mail error:', err);
    res.status(500).json({
      success: false,
      message: 'Something went wrong. Please try again later.',
    });
  }
};
