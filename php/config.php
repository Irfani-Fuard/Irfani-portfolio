<?php
/**
 * config.php
 * -----------------------------------------------------------------------
 * Loads configuration (SMTP credentials, recipient address, etc.) from a
 * .env file that lives OUTSIDE version control. Never hard-code secrets
 * in this file — it only knows how to read them.
 *
 * Expected .env location: one directory above the web root's php/ folder,
 * i.e. /path/to/project/.env  (see .env.example for the required keys).
 * Keeping it outside the publicly-served folder (or blocking it via
 * .htaccess, see below) prevents it from ever being downloaded directly.
 * -----------------------------------------------------------------------
 */

declare(strict_types=1);

/**
 * Very small .env parser — no Composer dependency required.
 * Supports KEY=VALUE lines, "quoted values", and #comments.
 */
function load_env(string $path): array
{
    $vars = [];

    if (!is_file($path) || !is_readable($path)) {
        return $vars;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || strpos($line, '#') === 0) {
            continue;
        }
        if (strpos($line, '=') === false) {
            continue;
        }
        [$key, $value] = explode('=', $line, 2);
        $key = trim($key);
        $value = trim($value);

        // Strip surrounding quotes if present.
        if ((str_starts_with($value, '"') && str_ends_with($value, '"')) ||
            (str_starts_with($value, "'") && str_ends_with($value, "'"))) {
            $value = substr($value, 1, -1);
        }

        $vars[$key] = $value;
    }

    return $vars;
}

// .env is expected one level above the php/ directory (project root).
$envPath = dirname(__DIR__) . '/.env';
$env = load_env($envPath);

/**
 * Fetch a config value: checks the parsed .env file first, then real
 * environment variables (useful if the host injects them directly),
 * then falls back to the provided default.
 */
function config(string $key, $default = null)
{
    static $env;
    if ($env === null) {
        $env = load_env(dirname(__DIR__) . '/.env');
    }
    if (array_key_exists($key, $env)) {
        return $env[$key];
    }
    $fromEnv = getenv($key);
    if ($fromEnv !== false) {
        return $fromEnv;
    }
    return $default;
}
