<?php

/**
 * send-mail.php
 * -----------------------------------------------------------------------
 * Handles the portfolio contact form.
 *
 * Flow:
 *   1. Only accept POST + JSON body.
 *   2. Verify CSRF token against the session (see csrf.php).
 *   3. Reject obvious bots via the honeypot field.
 *   4. Rate-limit by IP address (file-based, no DB required).
 *   5. Server-side validate + sanitize name / email / message.
 *   6. Send the email through PHPMailer over SMTP (never mail()).
 *   7. Respond with JSON: { success: bool, message: string }.
 *
 * Requires PHPMailer. Install with:
 *   composer require phpmailer/phpmailer
 * (see composer.json alongside this project).
 * -----------------------------------------------------------------------
 */

declare(strict_types=1);

session_start();

require __DIR__ . '/config.php';

// PHPMailer, installed via Composer.
require dirname(__DIR__) . '/vendor/autoload.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception as PHPMailerException;

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

/** Small helper to short-circuit with a JSON response. */
function respond(bool $success, string $message, int $httpCode = 200): void
{
    http_response_code($httpCode);
    echo json_encode(['success' => $success, 'message' => $message]);
    exit;
}

/* --------------------------------------------------------------------
 * 1. Method + content-type guard
 * ------------------------------------------------------------------ */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(false, 'Invalid request method.', 405);
}

$rawBody = file_get_contents('php://input');
$input = json_decode($rawBody ?: '', true);

if (!is_array($input)) {
    respond(false, 'Malformed request.', 400);
}

/* --------------------------------------------------------------------
 * 2. CSRF token check
 * ------------------------------------------------------------------ */
$submittedToken = (string)($input['csrf_token'] ?? '');
$sessionToken = (string)($_SESSION['csrf_token'] ?? '');

if ($sessionToken === '' || !hash_equals($sessionToken, $submittedToken)) {
    respond(false, 'Your session expired. Please refresh the page and try again.', 403);
}

// Rotate the token after use so it can't be replayed.
unset($_SESSION['csrf_token']);

/* --------------------------------------------------------------------
 * 3. Honeypot — real users never populate this hidden field
 * ------------------------------------------------------------------ */
if (!empty($input['website'])) {
    // Pretend success so bots don't learn the honeypot was detected.
    respond(true, 'Email sent successfully.');
}

/* --------------------------------------------------------------------
 * 4. Rate limiting (file-based, per IP address)
 * ------------------------------------------------------------------ */
function client_ip(): string
{
    // Behind most proxies REMOTE_ADDR is still reliable; only trust
    // X-Forwarded-For if you control the proxy and have configured it.
    return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}

function is_rate_limited(string $ip, int $maxAttempts = 5, int $windowSeconds = 900): bool
{
    $dir = __DIR__ . '/storage';
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
    }
    $file = $dir . '/rate-limit.json';

    $data = [];
    if (is_file($file)) {
        $contents = file_get_contents($file);
        $decoded = json_decode($contents ?: '', true);
        if (is_array($decoded)) {
            $data = $decoded;
        }
    }

    $now = time();
    $key = hash('sha256', $ip);
    $attempts = array_filter($data[$key] ?? [], static fn($t) => ($now - $t) < $windowSeconds);

    if (count($attempts) >= $maxAttempts) {
        return true;
    }

    $attempts[] = $now;
    $data[$key] = $attempts;

    // Prune stale IP entries so the file doesn't grow forever.
    foreach ($data as $k => $timestamps) {
        $data[$k] = array_values(array_filter($timestamps, static fn($t) => ($now - $t) < $windowSeconds));
        if (empty($data[$k])) {
            unset($data[$k]);
        }
    }

    file_put_contents($file, json_encode($data), LOCK_EX);
    return false;
}

if (is_rate_limited(client_ip())) {
    respond(false, 'Too many messages sent recently. Please try again in a little while.', 429);
}

/* --------------------------------------------------------------------
 * 5. Validation + sanitization
 * ------------------------------------------------------------------ */

/** Strip control characters (incl. CR/LF) that could be used for header injection. */
function strip_header_injection(string $value): string
{
    return trim(preg_replace('/[\r\n\x00-\x1F\x7F]+/', '', $value));
}

/** Sanitize free text for safe storage/output (defends against XSS on any page that echoes it back). */
function clean_text(string $value): string
{
    $value = strip_header_injection($value);
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}

$errors = [];

$name = strip_header_injection((string)($input['name'] ?? ''));
$email = strip_header_injection((string)($input['email'] ?? ''));
$message = trim((string)($input['message'] ?? '')); // newlines are fine inside the message body

if ($name === '') {
    $errors['name'] = 'Name is required.';
} elseif (mb_strlen($name) < 3) {
    $errors['name'] = 'Name must be at least 3 characters.';
} elseif (mb_strlen($name) > 100) {
    $errors['name'] = 'Name is too long.';
}

if ($email === '') {
    $errors['email'] = 'Email is required.';
} elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors['email'] = 'Please enter a valid email address.';
}

if ($message === '') {
    $errors['message'] = 'Message is required.';
} elseif (mb_strlen($message) < 10) {
    $errors['message'] = 'Message must be at least 10 characters.';
} elseif (mb_strlen($message) > 5000) {
    $errors['message'] = 'Message is too long.';
}

if (!empty($errors)) {
    respond(false, implode(' ', $errors), 422);
}

// Values used for output (email body) — HTML-escaped to prevent XSS if ever
// rendered in a browser (e.g. an admin dashboard reading these emails).
$safeName = clean_text($name);
$safeEmail = clean_text($email); // already validated as an email, still stripped of control chars
$safeMessage = htmlspecialchars($message, ENT_QUOTES, 'UTF-8'); // preserve newlines, escape HTML
$date = date('Y-m-d H:i:s');
$ip = clean_text(client_ip());

/* --------------------------------------------------------------------
 * 6. Send via PHPMailer over SMTP
 * ------------------------------------------------------------------ */
$mail = new PHPMailer(true);

try {
    $mail->isSMTP();

    $mail->Host = config('SMTP_HOST', 'smtp.gmail.com');
    $mail->SMTPAuth = true;

    $mail->Username = config('SMTP_USERNAME');
    // Gmail app passwords are sometimes copied with spaces — strip them.
    $mail->Password = str_replace(' ', '', (string) config('SMTP_PASSWORD'));

    $encryption = config('SMTP_ENCRYPTION', PHPMailer::ENCRYPTION_STARTTLS);
    $mail->SMTPSecure = $encryption === 'ssl'
        ? PHPMailer::ENCRYPTION_SMTPS
        : PHPMailer::ENCRYPTION_STARTTLS;
    $mail->Port = (int) config('SMTP_PORT', 587);

    $mail->CharSet = 'UTF-8';
    // Debugging is OFF in production: SMTPDebug output is not JSON and
    // will break the fetch()/JSON.parse() contract the front-end relies on.
    $mail->SMTPDebug = 0;

    $fromAddress = config('MAIL_FROM_ADDRESS', $mail->Username);
    $fromName = config('MAIL_FROM_NAME', 'Portfolio Contact Form');
    $recipient = config('MAIL_TO_ADDRESS', 'idtfvr@gmail.com');

    $mail->setFrom($fromAddress, $fromName);
    $mail->addAddress($recipient);

    // Reply-To is the visitor's own (validated) address, so hitting "reply"
    // in the inbox goes straight back to them.
    $mail->addReplyTo($email, $name);

    $mail->Subject = 'New portfolio contact from ' . $name;
    $mail->isHTML(true);
    $mail->Body = <<<HTML
        <table style="font-family: Arial, sans-serif; font-size: 14px; border-collapse: collapse; width: 100%; max-width: 600px;">
          <tr><td style="padding:6px 10px; font-weight:bold; width:120px;">Name</td><td style="padding:6px 10px;">{$safeName}</td></tr>
          <tr><td style="padding:6px 10px; font-weight:bold;">Email</td><td style="padding:6px 10px;">{$safeEmail}</td></tr>
          <tr><td style="padding:6px 10px; font-weight:bold; vertical-align:top;">Message</td><td style="padding:6px 10px; white-space:pre-wrap;">{$safeMessage}</td></tr>
          <tr><td style="padding:6px 10px; font-weight:bold;">Date</td><td style="padding:6px 10px;">{$date}</td></tr>
          <tr><td style="padding:6px 10px; font-weight:bold;">IP Address</td><td style="padding:6px 10px;">{$ip}</td></tr>
        </table>
        HTML;
    $mail->AltBody = "Name: {$name}\nEmail: {$email}\nMessage: {$message}\nDate: {$date}\nIP Address: {$ip}";

    $mail->send();

    respond(true, 'Email sent successfully.');
} catch (Exception $e) {
    error_log($mail->ErrorInfo ?: $e->getMessage());

    respond(false, 'Sorry, the message could not be sent. Please try again later.', 500);
}


