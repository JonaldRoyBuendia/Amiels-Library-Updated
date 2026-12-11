<?php
declare(strict_types=1);

/**
 * Amiel's Library — XAMPP PHP & MySQL Configuration
 * Update DB_HOST, DB_NAME, DB_USER, DB_PASS if your XAMPP MySQL settings differ.
 */

define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'library_management_system');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') !== false ? getenv('DB_PASS') : '');
define('DB_CHARSET', 'utf8mb4');

define('APP_TIMEZONE', getenv('APP_TIMEZONE') ?: 'Asia/Manila');
define('SESSION_COOKIE_NAME', 'lms_session');
define('UPLOADS_DIR', dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads');

// Detect base path dynamically so the app works at http://localhost/ OR http://localhost/amiels-library/
$scriptName = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'));
if (basename($scriptName) === 'api.php') {
    $appBasePath = str_replace('\\', '/', dirname($scriptName));
    if ($appBasePath === '/' || $appBasePath === '.') {
        $appBasePath = '';
    }
} else {
    $apiPos = strpos($scriptName, '/api/');
    $appBasePath = $apiPos !== false ? substr($scriptName, 0, $apiPos) : '';
}
define('APP_BASE_PATH', $appBasePath);

function get_session_secret(): string {
    $envSecret = getenv('SESSION_SECRET');
    if (is_string($envSecret) && strlen($envSecret) >= 32) {
        return $envSecret;
    }
    $secretFile = __DIR__ . DIRECTORY_SEPARATOR . '.session_secret';
    if (is_file($secretFile)) {
        $val = trim((string) @file_get_contents($secretFile));
        if (strlen($val) >= 32) {
            return $val;
        }
    }
    $generated = bin2hex(random_bytes(32));
    @file_put_contents($secretFile, $generated);
    return $generated;
}
