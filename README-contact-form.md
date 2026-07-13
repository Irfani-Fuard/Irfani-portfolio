# Contact Form — Setup Guide

## What changed
- `index.html` — form now posts via JS to `php/send-mail.php`, includes a CSRF field, a
  honeypot field, and a `<span class="field-error">` under each input for validation messages.
- `css/style.css` — styles for field error text, the honeypot (visually hidden), and a
  loading spinner on the submit button.
- `js/main.js` — client-side validation (name ≥ 3 chars, valid email, message ≥ 10 chars),
  fetches a CSRF token on page load, submits via `fetch()` (no page reload), shows
  SweetAlert2 on success/failure, and manages the button's loading state.
- `php/config.php` — tiny `.env` reader, no extra dependency.
- `php/csrf.php` — issues a session-bound CSRF token (`GET` request, called by `main.js`).
- `php/send-mail.php` — validates + sanitizes input server-side, rate-limits by IP,
  and sends the email through **PHPMailer over SMTP** (not `mail()`).
- `composer.json` — declares the `phpmailer/phpmailer` dependency.
- `.env.example` — template for SMTP credentials.
- `.htaccess` — blocks direct browser access to `.env` and `php/storage/`.

## One-time server setup

1. **Install PHPMailer** (requires Composer + internet access on your server/host):
   ```bash
   cd /path/to/project
   composer install
   ```
   This creates a `vendor/` folder that `send-mail.php` autoloads.

2. **Create your real `.env`** next to `composer.json` (same folder as `index.html`):
   ```bash
   cp .env.example .env
   ```
   Then fill in real SMTP values. For Gmail, use an **App Password** (not your normal
   password) — enable 2-Step Verification, then generate one at
   myaccount.google.com/apppasswords.

3. **Make `php/storage/` writable** by the web server user (used for rate-limiting):
   ```bash
   chmod 700 php/storage
   ```

4. **Confirm `.htaccess` is respected** (Apache with `AllowOverride All`) so `.env` can
   never be downloaded directly. On Nginx, add an equivalent `location ~ /\.env { deny all; }`
   block instead — `.htaccess` has no effect there.

5. Make sure PHP sessions work (default on most hosts) — CSRF protection depends on them.

## How it behaves
- On page load, `main.js` requests a CSRF token from `php/csrf.php` and stores it in a
  hidden field.
- On submit: client-side validation runs first; if it fails, red borders + messages appear
  and nothing is sent.
- If validation passes, the button shows a spinner and "Sending…", then the form data is
  POSTed as JSON to `php/send-mail.php`.
- The server re-validates everything, checks the CSRF token, checks the honeypot, and
  rate-limits (5 submissions / 15 minutes / IP by default — adjust in `send-mail.php`).
- On success, a SweetAlert2 "Message Sent!" popup appears; clicking **Awesome!** resets the
  form and fetches a fresh CSRF token. The page never reloads.
- On failure, a SweetAlert2 "Oops!" popup explains what went wrong (validation issue, rate
  limit, or a generic server error — SMTP failures are logged server-side via `error_log()`
  and never exposed to the visitor).

## Notes on the security requirements
- **XSS**: all values are HTML-escaped before being placed into the email body; the same
  values are never echoed back into any HTML page.
- **Header injection**: name/email are stripped of CR/LF/control characters before use;
  PHPMailer's own `addReplyTo()`/`setFrom()` also validate email formatting internally.
- **CSRF**: a random 256-bit token is bound to the PHP session and checked with
  `hash_equals()`; it's rotated after every successful submit.
- **Rate limiting**: file-based counter per hashed IP, no database required.
