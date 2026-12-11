<?php
declare(strict_types=1);

require_once __DIR__ . '/api/db.php';
require_once __DIR__ . '/api/auth.php';
require_once __DIR__ . '/api/routes/auth_and_public.php';
require_once __DIR__ . '/api/routes/catalogue_and_members.php';
require_once __DIR__ . '/api/routes/circulation_and_admin.php';

header('Cache-Control: no-store, no-cache, must-revalidate');

try {
    $pdo = get_pdo();
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $path = trim((string) ($_GET['_route'] ?? ''));
    if ($path === '' || $path[0] !== '/') {
        $path = '/' . $path;
    }

    if (handle_auth_and_public($pdo, $method, $path)) exit;
    if (handle_catalogue_and_members($pdo, $method, $path)) exit;
    if (handle_circulation_and_admin($pdo, $method, $path)) exit;

    json_error('API endpoint not found.', 404);
} catch (Throwable $e) {
    $status = ($e instanceof PDOException) ? 503 : 500;
    error_log('Amiel Library API error: ' . $e->getMessage());
    json_error('The server could not complete the request.', $status);
}
