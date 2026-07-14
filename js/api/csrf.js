const crypto = require('crypto');

// Set a long random string as CSRF_SECRET in your Vercel project's
// Environment Variables. Any value works as long as it's kept private
// and is the SAME value used in send-mail.js.
const CSRF_SECRET = process.env.CSRF_SECRET || 'dev-only-fallback-secret-change-me';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  // Token = "<timestamp>.<hmac(timestamp)>"
  // No session/storage required — send-mail.js can independently recompute
  // and verify the signature, and reject it if it's too old.
  const timestamp = Date.now().toString();
  const signature = crypto.createHmac('sha256', CSRF_SECRET).update(timestamp).digest('hex');
  const token = `${timestamp}.${signature}`;

  res.status(200).json({ csrf_token: token });
};
