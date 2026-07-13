<?php
/**
 * csrf.php
 * -----------------------------------------------------------------------
 * Issues a per-session CSRF token that the contact form includes with
 * its POST request. send-mail.php rejects any request whose token does
 * not match the one stored in the session.
 * -----------------------------------------------------------------------
 */

declare(strict_types=1);

session_start();

// Generate a token once per session; reuse it for subsequent page loads
// so a user can refresh the page without invalidating an in-progress form.
if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');

echo json_encode([
    'csrf_token' => $_SESSION['csrf_token'],
]);
