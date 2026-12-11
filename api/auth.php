<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

function hash_password(string $password): string {
    return password_hash($password, PASSWORD_BCRYPT);
}

/**
 * Verifies standard PHP password_hash() hashes AND PBKDF2-SHA256 seed hashes.
 * When a PBKDF2 seed hash matches, transparently upgrades it to PHP PASSWORD_BCRYPT.
 */
function verify_password(PDO $pdo, int $userId, string $password, string $storedHash): bool {
    if (str_starts_with($storedHash, 'pbkdf2_sha256$')) {
        $parts = explode('$', $storedHash);
        if (count($parts) !== 4) {
            return false;
        }
        [, $iterations, $salt, $expectedHex] = $parts;
        $derived = hash_pbkdf2('sha256', $password, $salt, (int) $iterations, 32, false);
        if (!hash_equals($expectedHex, $derived)) {
            return false;
        }
        $upgraded = hash_password($password);
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$upgraded, $userId]);
        return true;
    }
    return password_verify($password, $storedHash);
}

function base64url_encode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64url_decode(string $data): string|false {
    $pad = strlen($data) % 4;
    if ($pad > 0) {
        $data .= str_repeat('=', 4 - $pad);
    }
    return base64_decode(strtr($data, '-_', '+/'), true);
}

function sign_session_payload(string $encoded): string {
    return base64url_encode(hash_hmac('sha256', $encoded, get_session_secret(), true));
}

function create_session_token(int $userId, string $role, int $timeoutMinutes = 240): array {
    $nowMs = (int) round(microtime(true) * 1000);
    $maxAgeSec = max(15, $timeoutMinutes) * 60;
    $csrfToken = bin2hex(random_bytes(24));

    $payload = [
        'userId' => $userId,
        'role' => $role,
        'csrfToken' => $csrfToken,
        'issuedAt' => $nowMs,
        'expiresAt' => $nowMs + ($maxAgeSec * 1000),
    ];

    $encoded = base64url_encode((string) json_encode($payload, JSON_UNESCAPED_SLASHES));
    $signature = sign_session_payload($encoded);

    return [
        'token' => $encoded . '.' . $signature,
        'csrfToken' => $csrfToken,
        'maxAgeSec' => $maxAgeSec,
    ];
}

function parse_session_token(?string $token): ?array {
    if (!$token) {
        return null;
    }
    $dot = strpos($token, '.');
    if ($dot === false || $dot <= 0) {
        return null;
    }
    $encoded = substr($token, 0, $dot);
    $sig = substr($token, $dot + 1);
    $expected = sign_session_payload($encoded);
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $rawJson = base64url_decode($encoded);
    if ($rawJson === false) {
        return null;
    }
    $payload = json_decode($rawJson, true);
    if (!is_array($payload) || !isset($payload['userId'], $payload['expiresAt'], $payload['role'])) {
        return null;
    }
    $nowMs = (int) round(microtime(true) * 1000);
    if ($nowMs > (int) $payload['expiresAt']) {
        return null;
    }
    return $payload;
}

function is_https_request(): bool {
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        return true;
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && str_starts_with((string) $_SERVER['HTTP_X_FORWARDED_PROTO'], 'https')) {
        return true;
    }
    return false;
}

function set_session_cookie(string $token, int $maxAgeSec): void {
    $secure = is_https_request();
    setcookie(SESSION_COOKIE_NAME, $token, [
        'expires' => time() + $maxAgeSec,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => $secure ? 'None' : 'Lax',
    ]);
}

function clear_session_cookie(): void {
    $secure = is_https_request();
    setcookie(SESSION_COOKIE_NAME, '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => $secure ? 'None' : 'Lax',
    ]);
}

function extract_session(): ?array {
    $token = $_COOKIE[SESSION_COOKIE_NAME] ?? null;
    return parse_session_token(is_string($token) ? $token : null);
}

function require_auth(): array {
    $session = extract_session();
    if (!$session) {
        json_error('Authentication required. Please sign in.', 401);
    }

    $stmt = get_pdo()->prepare('SELECT account_status FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([(int) $session['userId']]);
    $accountStatus = $stmt->fetchColumn();
    if ($accountStatus !== 'active') {
        clear_session_cookie();
        if ($accountStatus === false) {
            json_error('Authentication required. Please sign in.', 401);
        }
        json_error('This account is currently inactive. Contact the library admin.', 403);
    }

    return $session;
}

function require_csrf(array $session): void {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
        return;
    }
    $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($headerToken) || !hash_equals((string) ($session['csrfToken'] ?? ''), $headerToken)) {
        json_error('Invalid or missing CSRF verification token.', 403);
    }
}

function require_role(array $session, array $allowedRoles): void {
    if (!in_array($session['role'] ?? '', $allowedRoles, true)) {
        json_error('Access denied: insufficient permissions for this resource.', 403);
    }
}

function get_client_ip(): string {
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $parts = explode(',', (string) $_SERVER['HTTP_X_FORWARDED_FOR']);
        return trim($parts[0]);
    }
    return (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
}

function build_session_user(PDO $pdo, int $userId): ?array {
    $stmt = $pdo->prepare('SELECT id, role, email, account_status, profile_image FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$userId]);
    $user = $stmt->fetch();
    if (!$user) {
        return null;
    }
    $mStmt = $pdo->prepare('SELECT id, member_code, student_number FROM members WHERE user_id = ? LIMIT 1');
    $mStmt->execute([$userId]);
    $member = $mStmt->fetch();

    $sStmt = $pdo->prepare('SELECT staff_code FROM librarian_profiles WHERE user_id = ? LIMIT 1');
    $sStmt->execute([$userId]);
    $staff = $sStmt->fetch();

    return [
        'id' => (int) $user['id'],
        'role' => (string) $user['role'],
        'email' => (string) $user['email'],
        'accountStatus' => (string) $user['account_status'],
        'profileImage' => $user['profile_image'] !== null ? (string) $user['profile_image'] : null,
        'displayName' => get_user_display_name($pdo, $userId),
        'memberId' => $member ? (int) $member['id'] : null,
        'memberCode' => $member ? (string) $member['member_code'] : null,
        'studentNumber' => $member ? (string) $member['student_number'] : null,
        'staffCode' => $staff ? (string) $staff['staff_code'] : null,
    ];
}
