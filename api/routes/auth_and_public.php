<?php
declare(strict_types=1);

function is_local_password_reset_demo_request(): bool {
    $host = parse_url('http://' . (string) ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST);
    $host = strtolower(trim((string) $host, '[]'));
    $remoteAddress = strtolower(trim((string) ($_SERVER['REMOTE_ADDR'] ?? ''), '[]'));

    return in_array($host, ['localhost', '127.0.0.1', '::1'], true)
        && in_array($remoteAddress, ['127.0.0.1', '::1'], true);
}

function handle_auth_and_public(PDO $pdo, string $method, string $path): bool {
    // GET /api/public/overview
    if ($method === 'GET' && $path === '/public/overview') {
        $settings = load_settings($pdo);
        $catRows = $pdo->query('SELECT * FROM categories ORDER BY id ASC')->fetchAll();
        $categories = array_map(fn($c) => [
            'id' => (int) $c['id'],
            'name' => (string) $c['name'],
            'description' => (string) ($c['description'] ?? ''),
            'createdAt' => to_iso($c['created_at']),
        ], $catRows);

        $bookRows = $pdo->query(
            "SELECT b.*, c.name AS category_name
             FROM books b
             LEFT JOIN categories c ON c.id = b.category_id
             WHERE b.record_status = 'active'
             ORDER BY b.id ASC"
        )->fetchAll();
        $activeBooks = enrich_books($pdo, $bookRows, false);

        $totalCopies = 0;
        $availableCopies = 0;
        foreach ($activeBooks as $b) {
            $totalCopies += $b['totalCopies'];
            $availableCopies += $b['availableCopies'];
        }

        $annRows = $pdo->query(
            "SELECT * FROM announcements
             WHERE status = 'published' AND audience <> 'admins'
             ORDER BY published_at DESC, id DESC
             LIMIT 6"
        )->fetchAll();
        $announcements = array_map(fn($a) => [
            'id' => (int) $a['id'],
            'title' => (string) $a['title'],
            'content' => (string) $a['content'],
            'audience' => (string) $a['audience'],
            'publishedBy' => (int) $a['published_by'],
            'publishedAt' => to_iso($a['published_at']),
            'status' => (string) $a['status'],
            'publisherName' => get_user_display_name($pdo, (int) $a['published_by']),
        ], $annRows);

        json_response([
            'settings' => [
                'libraryName' => $settings['libraryName'],
                'libraryAddress' => $settings['libraryAddress'],
                'libraryEmail' => $settings['libraryEmail'],
                'libraryPhone' => $settings['libraryPhone'],
                'operatingHours' => $settings['operatingHours'],
                'timezone' => $settings['timezone'],
                'publicCatalogueEnabled' => $settings['publicCatalogueEnabled'],
                'loanDurationDays' => $settings['loanDurationDays'],
                'maxActiveLoans' => $settings['maxActiveLoans'],
            ],
            'stats' => [
                'activeTitles' => count($activeBooks),
                'totalCopies' => $totalCopies,
                'availableCopies' => $availableCopies,
                'categoriesCount' => count($categories),
            ],
            'categories' => $categories,
            'featuredBooks' => $settings['publicCatalogueEnabled'] ? array_slice($activeBooks, 0, 8) : [],
            'announcements' => $announcements,
            'isDemoData' => false,
        ]);
    }

    // GET /api/public/books
    if ($method === 'GET' && $path === '/public/books') {
        $settings = load_settings($pdo);
        $catRows = $pdo->query('SELECT * FROM categories ORDER BY id ASC')->fetchAll();
        $categories = array_map(fn($c) => [
            'id' => (int) $c['id'],
            'name' => (string) $c['name'],
            'description' => (string) ($c['description'] ?? ''),
            'createdAt' => to_iso($c['created_at']),
        ], $catRows);

        if (!$settings['publicCatalogueEnabled']) {
            json_response(['enabled' => false, 'books' => [], 'categories' => $categories]);
        }

        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $categoryId = !empty($_GET['categoryId']) ? (int) $_GET['categoryId'] : null;
        $onlyAvailable = ($_GET['available'] ?? '') === 'true';

        $bookRows = $pdo->query(
            "SELECT b.*, c.name AS category_name
             FROM books b
             LEFT JOIN categories c ON c.id = b.category_id
             WHERE b.record_status = 'active'
             ORDER BY b.title ASC"
        )->fetchAll();
        $books = enrich_books($pdo, $bookRows, false);

        if ($q !== '') {
            $books = array_values(array_filter($books, function ($b) use ($q) {
                if (str_contains(strtolower($b['title']), $q)) return true;
                if (str_contains(strtolower($b['isbn']), $q)) return true;
                if (str_contains(strtolower($b['categoryName']), $q)) return true;
                foreach ($b['authors'] as $a) {
                    if (str_contains(strtolower($a), $q)) return true;
                }
                return false;
            }));
        }
        if ($categoryId) {
            $books = array_values(array_filter($books, fn($b) => $b['categoryId'] === $categoryId));
        }
        if ($onlyAvailable) {
            $books = array_values(array_filter($books, fn($b) => $b['availableCopies'] > 0));
        }

        json_response(['enabled' => true, 'books' => $books, 'categories' => $categories]);
    }

    // GET /api/auth/me
    if ($method === 'GET' && $path === '/auth/me') {
        $session = extract_session();
        if (!$session) {
            json_response(['user' => null, 'csrfToken' => null]);
        }
        $user = build_session_user($pdo, (int) $session['userId']);
        if (!$user || $user['accountStatus'] !== 'active') {
            clear_session_cookie();
            json_response(['user' => null, 'csrfToken' => null]);
        }
        $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0');
        $cntStmt->execute([$user['id']]);
        $unread = (int) $cntStmt->fetchColumn();

        json_response([
            'user' => $user,
            'csrfToken' => $session['csrfToken'],
            'unreadNotifications' => $unread,
            'settings' => load_settings($pdo),
            'isDemoData' => false,
        ]);
    }

    // POST /api/auth/login
    if ($method === 'POST' && $path === '/auth/login') {
        $body = json_body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($email === '' || $password === '') {
            json_error('Email address and password are required.', 400);
        }

        $stmt = $pdo->prepare('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if (!$user || !verify_password($pdo, (int) $user['id'], $password, (string) $user['password_hash'])) {
            append_audit_log(
                $pdo,
                $user ? (int) $user['id'] : null,
                'LOGIN_FAILED',
                'auth',
                null,
                "Failed sign-in attempt for {$email}",
                get_client_ip()
            );
            json_error('Invalid email address or password.', 401);
        }

        if ($user['account_status'] === 'pending_approval') {
            json_error('Your borrower account is awaiting admin approval before log-in.', 403);
        }
        if ($user['account_status'] !== 'active') {
            json_error('This account is currently inactive. Contact the library admin.', 403);
        }

        $pdo->prepare('UPDATE users SET last_login_at = ? WHERE id = ?')
            ->execute([now_utc_sql(), (int) $user['id']]);

        $settings = load_settings($pdo);
        $sessionUser = build_session_user($pdo, (int) $user['id']);
        $tokenData = create_session_token(
            (int) $user['id'],
            (string) $user['role'],
            (int) $settings['sessionTimeoutMinutes']
        );

        append_audit_log(
            $pdo,
            (int) $user['id'],
            'LOGIN_SUCCESS',
            'auth',
            (int) $user['id'],
            "Signed in as {$user['role']}",
            get_client_ip()
        );

        set_session_cookie($tokenData['token'], $tokenData['maxAgeSec']);
        json_response([
            'user' => $sessionUser,
            'csrfToken' => $tokenData['csrfToken'],
            'settings' => $settings,
        ]);
    }

    // POST /api/auth/register
    if ($method === 'POST' && $path === '/auth/register') {
        $body = json_body();
        $cleanEmail = strtolower(trim((string) ($body['email'] ?? '')));
        $cleanStudentNo = trim((string) ($body['studentNumber'] ?? ''));
        $cleanFirst = trim((string) ($body['firstName'] ?? ''));
        $cleanMiddle = trim((string) ($body['middleName'] ?? '')) ?: null;
        $cleanLast = trim((string) ($body['lastName'] ?? ''));
        $cleanPhone = trim((string) ($body['contactNumber'] ?? ''));
        $cleanCourse = trim((string) ($body['course'] ?? ''));
        $cleanYear = trim((string) ($body['yearLevel'] ?? '')) ?: '1st Year';
        $rawPass = (string) ($body['password'] ?? '');
        $rawConfirm = (string) ($body['confirmPassword'] ?? '');

        if ($cleanStudentNo === '' || $cleanFirst === '' || $cleanLast === '' || $cleanEmail === '' || $cleanPhone === '' || $cleanCourse === '' || $rawPass === '') {
            json_error('Please complete all required registration fields.', 400);
        }
        if (!preg_match('/^02000\d{6}$/', $cleanStudentNo)) {
            json_error('Student / Registration ID must start with 02000 and end with 6 digits.', 400);
        }
        if (!preg_match('/^(?:09\d{9}|\+639\d{9})$/', $cleanPhone)) {
            json_error('Enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX).', 400);
        }
        $emailSurname = strtolower((string) preg_replace('/\s+/', '', $cleanLast));
        $expectedEmail = $emailSurname . '.' . substr($cleanStudentNo, 5) . '@ortigas-cainta.sti.edu.ph';
        if (filter_var($cleanEmail, FILTER_VALIDATE_EMAIL) === false || $cleanEmail !== $expectedEmail) {
            json_error('School email must use your surname and the 6-digit ID suffix (surname.######@ortigas-cainta.sti.edu.ph).', 400);
        }
        $validCourses = [
            'BS in Computer Science (BSCS)',
            'BS in Information Technology (BSIT)',
            'BS in Computer Engineering (BSCpE)',
            'BS in Accountancy (BSA)',
            'BS in Management Accounting (BSMA)',
            'BS in Hospitality Management (BSHM)',
            'BS in Tourism Management (BSTM)',
            'Bachelor of Multimedia Arts (BMMA)',
            'BA in Communication (BACOMM)',
            'BA in Psychology (BAPSYCH)',
            'BS in Criminology (BSCRIM)',
        ];
        if (!in_array($cleanCourse, $validCourses, true)) {
            json_error('Please select a valid Course / Program.', 400);
        }
        if (strlen($rawPass) < 8 || !preg_match('/\d/', $rawPass) || !preg_match('/[^A-Za-z0-9\s]/', $rawPass)) {
            json_error('Password must be at least 8 characters and include a number and a special character.', 400);
        }
        if ($rawPass !== $rawConfirm) {
            json_error('Password confirmation does not match.', 400);
        }

        $pdo->beginTransaction();
        try {
            $dupEmail = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
            $dupEmail->execute([$cleanEmail]);
            if ($dupEmail->fetch()) {
                $pdo->rollBack();
                json_error('An account with this email address already exists.', 409);
            }
            $dupStu = $pdo->prepare('SELECT id FROM members WHERE LOWER(student_number) = ? LIMIT 1');
            $dupStu->execute([strtolower($cleanStudentNo)]);
            if ($dupStu->fetch()) {
                $pdo->rollBack();
                json_error('This Student / Registration ID is already registered.', 409);
            }

            $settings = load_settings($pdo);
            $autoApprove = (bool) $settings['registrationAutoApprove'];
            $nowSql = now_utc_sql();
            $status = $autoApprove ? 'active' : 'pending_approval';

            $uIns = $pdo->prepare(
                'INSERT INTO users (role, email, password_hash, account_status, created_at, updated_at, last_login_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $uIns->execute([
                'borrower',
                $cleanEmail,
                hash_password($rawPass),
                $status,
                $nowSql,
                $nowSql,
                $autoApprove ? $nowSql : null,
            ]);
            $userId = (int) $pdo->lastInsertId();

            $nextMemNum = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM members')->fetchColumn();
            $tempCode = sprintf('MEM-2026-%03d', $nextMemNum);

            $mIns = $pdo->prepare(
                'INSERT INTO members (user_id, member_code, student_number, first_name, middle_name, last_name, contact_number, course, year_level, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $mIns->execute([
                $userId,
                $tempCode,
                $cleanStudentNo,
                $cleanFirst,
                $cleanMiddle,
                $cleanLast,
                $cleanPhone,
                $cleanCourse,
                $cleanYear,
                $nowSql,
                $nowSql,
            ]);
            $memberId = (int) $pdo->lastInsertId();
            $memberCode = sprintf('MEM-2026-%03d', $memberId);
            if ($memberCode !== $tempCode) {
                $pdo->prepare('UPDATE members SET member_code = ? WHERE id = ?')->execute([$memberCode, $memberId]);
            }

            if (!$autoApprove) {
                $admins = $pdo->query("SELECT id FROM users WHERE role = 'admin'")->fetchAll();
                foreach ($admins as $adm) {
                    create_notification(
                        $pdo,
                        (int) $adm['id'],
                        'New Borrower Registration Pending',
                        "{$cleanFirst} {$cleanLast} ({$cleanStudentNo}) registered and requires account approval.",
                        'member_registration',
                        'member',
                        $memberId
                    );
                }
            }

            append_audit_log(
                $pdo,
                $userId,
                'BORROWER_REGISTERED',
                'member',
                $memberId,
                "Borrower registered ({$cleanStudentNo}) with status {$status}",
                get_client_ip()
            );

            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        if (!$autoApprove) {
            json_response([
                'autoApproved' => false,
                'message' => 'Registration submitted. An admin will review and activate your account shortly.',
            ], 201);
        }

        $settings = load_settings($pdo);
        $sessionUser = build_session_user($pdo, $userId);
        $tokenData = create_session_token($userId, 'borrower', (int) $settings['sessionTimeoutMinutes']);
        set_session_cookie($tokenData['token'], $tokenData['maxAgeSec']);

        json_response([
            'autoApproved' => true,
            'user' => $sessionUser,
            'csrfToken' => $tokenData['csrfToken'],
            'settings' => $settings,
        ], 201);
    }

    // POST /api/auth/logout
    if ($method === 'POST' && $path === '/auth/logout') {
        $session = require_auth();
        require_csrf($session);
        append_audit_log($pdo, (int) $session['userId'], 'LOGOUT', 'auth', (int) $session['userId'], 'User signed out', get_client_ip());
        clear_session_cookie();
        json_response(['ok' => true]);
    }

    // POST /api/auth/forgot-password
    if ($method === 'POST' && $path === '/auth/forgot-password') {
        if (!is_local_password_reset_demo_request()) {
            json_error('Password reset is disabled on this server until secure email delivery is configured.', 403);
        }

        $body = json_body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            json_error('Please provide your registered email address.', 400);
        }
        $stmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        if (!$user) {
            json_response([
                'message' => 'If that email belongs to an account, a reset code will be available in this local demo.',
                'resetCode' => null,
            ]);
        }

        $userId = (int) $user['id'];
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $issuedAt = now_utc_sql();
        $expiresAt = gmdate('Y-m-d H:i:s', time() + 600);

        $pdo->prepare('DELETE FROM password_reset_codes WHERE user_id = ?')
            ->execute([$userId]);
        $pdo->prepare(
            'INSERT INTO password_reset_codes (user_id, code_hash, expires_at, attempts, created_at)
             VALUES (?, ?, ?, 0, ?)'
        )->execute([$userId, password_hash($code, PASSWORD_DEFAULT), $expiresAt, $issuedAt]);
        json_response([
            'message' => 'A local-demo reset code is ready. It expires in 10 minutes.',
            'resetCode' => $code,
            'expiresInSeconds' => 600,
        ]);
    }

    // POST /api/auth/reset-password
    if ($method === 'POST' && $path === '/auth/reset-password') {
        if (!is_local_password_reset_demo_request()) {
            json_error('Password reset is disabled on this server until secure email delivery is configured.', 403);
        }

        $body = json_body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $code = trim((string) ($body['code'] ?? ''));
        $newPassword = (string) ($body['newPassword'] ?? '');
        $confirmPassword = (string) ($body['confirmPassword'] ?? '');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^\d{6}$/D', $code)) {
            json_error('Enter the registered email and the 6-digit reset code.', 400);
        }
        if (strlen($newPassword) < 8) {
            json_error('New password must be at least 8 characters long.', 400);
        }
        if ($newPassword !== $confirmPassword) {
            json_error('New password confirmation does not match.', 400);
        }

        $userStmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
        $userStmt->execute([$email]);
        $user = $userStmt->fetch();
        if (!$user) {
            json_error('The code is invalid or expired. Request a new reset code.', 400);
        }

        $userId = (int) $user['id'];
        $pdo->beginTransaction();
        $codeStmt = $pdo->prepare(
            'SELECT id, code_hash, expires_at, attempts
             FROM password_reset_codes
             WHERE user_id = ? AND used_at IS NULL
             ORDER BY id DESC
             LIMIT 1
             FOR UPDATE'
        );
        $codeStmt->execute([$userId]);
        $resetCode = $codeStmt->fetch();
        $now = now_utc_sql();

        if (!$resetCode) {
            $pdo->commit();
            json_error('The code is invalid or expired. Request a new reset code.', 400);
        }
        if ((string) $resetCode['expires_at'] <= $now || (int) $resetCode['attempts'] >= 5) {
            $pdo->prepare('UPDATE password_reset_codes SET used_at = ? WHERE id = ?')
                ->execute([$now, (int) $resetCode['id']]);
            $pdo->commit();
            json_error('The code has expired or reached its attempt limit. Request a new reset code.', 400);
        }
        if (!password_verify($code, (string) $resetCode['code_hash'])) {
            $attempts = (int) $resetCode['attempts'] + 1;
            $usedAt = $attempts >= 5 ? $now : null;
            $pdo->prepare('UPDATE password_reset_codes SET attempts = ?, used_at = ? WHERE id = ?')
                ->execute([$attempts, $usedAt, (int) $resetCode['id']]);
            $pdo->commit();
            json_error(
                $attempts >= 5
                    ? 'The code did not match. The attempt limit was reached; request a new code.'
                    : 'The code did not match. Check it and try again.',
                400
            );
        }

        $pdo->prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
            ->execute([hash_password($newPassword), $now, $userId]);
        $pdo->prepare('UPDATE password_reset_codes SET used_at = ? WHERE id = ?')
            ->execute([$now, (int) $resetCode['id']]);
        append_audit_log(
            $pdo,
            $userId,
            'PASSWORD_RESET_COMPLETED',
            'user',
            $userId,
            'User reset account password using local demo verification code',
            get_client_ip()
        );
        $pdo->commit();

        json_response(['message' => 'Password reset successfully. You can now sign in with your new password.']);
    }

    // POST /api/auth/change-password
    if ($method === 'POST' && $path === '/auth/change-password') {
        $session = require_auth();
        require_csrf($session);
        $body = json_body();
        $currentPassword = (string) ($body['currentPassword'] ?? '');
        $newPassword = (string) ($body['newPassword'] ?? '');
        $confirmPassword = (string) ($body['confirmPassword'] ?? '');

        if ($currentPassword === '' || $newPassword === '') {
            json_error('Current password and new password are required.', 400);
        }
        if (strlen($newPassword) < 8) {
            json_error('New password must be at least 8 characters long.', 400);
        }
        if ($newPassword !== $confirmPassword) {
            json_error('New password confirmation does not match.', 400);
        }

        $stmt = $pdo->prepare('SELECT id, password_hash FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([(int) $session['userId']]);
        $user = $stmt->fetch();
        if (!$user || !verify_password($pdo, (int) $user['id'], $currentPassword, (string) $user['password_hash'])) {
            json_error('Current password is incorrect.', 400);
        }

        $pdo->prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
            ->execute([hash_password($newPassword), now_utc_sql(), (int) $user['id']]);
        append_audit_log($pdo, (int) $user['id'], 'PASSWORD_CHANGED', 'user', (int) $user['id'], 'User updated account password', get_client_ip());

        json_response(['message' => 'Password updated successfully.']);
    }

    // GET /api/profile
    if ($method === 'GET' && $path === '/profile') {
        $session = require_auth();
        $uid = (int) $session['userId'];
        $uStmt = $pdo->prepare('SELECT id, role, email, account_status, profile_image, last_login_at FROM users WHERE id = ? LIMIT 1');
        $uStmt->execute([$uid]);
        $user = $uStmt->fetch();
        if (!$user) {
            json_error('Profile not found.', 404);
        }

        $mStmt = $pdo->prepare('SELECT * FROM members WHERE user_id = ? LIMIT 1');
        $mStmt->execute([$uid]);
        $m = $mStmt->fetch();

        $sStmt = $pdo->prepare('SELECT * FROM librarian_profiles WHERE user_id = ? LIMIT 1');
        $sStmt->execute([$uid]);
        $s = $sStmt->fetch();

        json_response([
            'id' => (int) $user['id'],
            'role' => (string) $user['role'],
            'email' => (string) $user['email'],
            'accountStatus' => (string) $user['account_status'],
            'profileImage' => $user['profile_image'] !== null ? (string) $user['profile_image'] : null,
            'lastLoginAt' => to_iso($user['last_login_at']),
            'member' => $m ? [
                'id' => (int) $m['id'],
                'userId' => (int) $m['user_id'],
                'memberCode' => (string) $m['member_code'],
                'studentNumber' => (string) $m['student_number'],
                'firstName' => (string) $m['first_name'],
                'middleName' => $m['middle_name'] !== null ? (string) $m['middle_name'] : null,
                'lastName' => (string) $m['last_name'],
                'contactNumber' => (string) $m['contact_number'],
                'course' => (string) ($m['course'] ?? ''),
                'yearLevel' => (string) ($m['year_level'] ?? ''),
                'createdAt' => to_iso($m['created_at']),
                'updatedAt' => to_iso($m['updated_at']),
            ] : null,
            'staff' => $s ? [
                'id' => (int) $s['id'],
                'userId' => (int) $s['user_id'],
                'staffCode' => (string) $s['staff_code'],
                'firstName' => (string) $s['first_name'],
                'lastName' => (string) $s['last_name'],
                'contactNumber' => (string) $s['contact_number'],
                'department' => (string) ($s['department'] ?? ''),
                'createdAt' => to_iso($s['created_at']),
                'updatedAt' => to_iso($s['updated_at']),
            ] : null,
        ]);
    }

    // PATCH /api/profile
    if ($method === 'PATCH' && $path === '/profile') {
        $session = require_auth();
        require_csrf($session);
        $uid = (int) $session['userId'];
        $body = json_body();
        $nowSql = now_utc_sql();

        $mStmt = $pdo->prepare('SELECT * FROM members WHERE user_id = ? LIMIT 1');
        $mStmt->execute([$uid]);
        if ($m = $mStmt->fetch()) {
            $firstName = !empty($body['firstName']) ? trim((string) $body['firstName']) : $m['first_name'];
            $middleName = array_key_exists('middleName', $body) ? (trim((string) ($body['middleName'] ?? '')) ?: null) : $m['middle_name'];
            $lastName = !empty($body['lastName']) ? trim((string) $body['lastName']) : $m['last_name'];
            $contact = !empty($body['contactNumber']) ? trim((string) $body['contactNumber']) : $m['contact_number'];
            $course = array_key_exists('course', $body) ? trim((string) ($body['course'] ?? '')) : $m['course'];
            $yearLevel = array_key_exists('yearLevel', $body) ? trim((string) ($body['yearLevel'] ?? '')) : $m['year_level'];
            $pdo->prepare(
                'UPDATE members SET first_name = ?, middle_name = ?, last_name = ?, contact_number = ?, course = ?, year_level = ?, updated_at = ? WHERE user_id = ?'
            )->execute([$firstName, $middleName, $lastName, $contact, $course, $yearLevel, $nowSql, $uid]);
        }

        $sStmt = $pdo->prepare('SELECT * FROM librarian_profiles WHERE user_id = ? LIMIT 1');
        $sStmt->execute([$uid]);
        if ($s = $sStmt->fetch()) {
            $firstName = !empty($body['firstName']) ? trim((string) $body['firstName']) : $s['first_name'];
            $lastName = !empty($body['lastName']) ? trim((string) $body['lastName']) : $s['last_name'];
            $contact = !empty($body['contactNumber']) ? trim((string) $body['contactNumber']) : $s['contact_number'];
            $dept = array_key_exists('department', $body) ? trim((string) ($body['department'] ?? '')) : $s['department'];
            $pdo->prepare(
                'UPDATE librarian_profiles SET first_name = ?, last_name = ?, contact_number = ?, department = ?, updated_at = ? WHERE user_id = ?'
            )->execute([$firstName, $lastName, $contact, $dept, $nowSql, $uid]);
        }

        append_audit_log($pdo, $uid, 'PROFILE_UPDATED', 'user', $uid, 'Updated personal profile information', get_client_ip());
        json_response([
            'user' => build_session_user($pdo, $uid),
            'message' => 'Profile saved successfully.',
        ]);
    }

    // POST /api/profile/photo
    if ($method === 'POST' && $path === '/profile/photo') {
        $session = require_auth();
        require_csrf($session);
        $uid = (int) $session['userId'];
        $body = json_body();
        $dataUrl = (string) ($body['dataUrl'] ?? '');

        if (!preg_match('#^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$#', $dataUrl, $match)) {
            json_error('Profile photo must be a PNG, JPEG, or WebP image.', 400);
        }

        $binary = base64_decode($match[2], true);
        if ($binary === false || strlen($binary) === 0) {
            json_error('Profile photo data could not be decoded.', 400);
        }
        if (strlen($binary) > 2 * 1024 * 1024) {
            json_error('Profile photo exceeds the 2 MB maximum file size.', 400);
        }

        $imageInfo = getimagesizefromstring($binary);
        if ($imageInfo === false || ($imageInfo['mime'] ?? '') !== 'image/' . $match[1]) {
            json_error('Uploaded file is not a valid image of the declared type.', 400);
        }

        $profileDir = UPLOADS_DIR . DIRECTORY_SEPARATOR . 'profiles';
        if (!is_dir($profileDir) && !mkdir($profileDir, 0755, true) && !is_dir($profileDir)) {
            json_error('Unable to initialize profile photo storage.', 500);
        }

        $extension = $match[1] === 'jpeg' ? 'jpg' : $match[1];
        $filename = sprintf('profile_%d_%s.%s', $uid, bin2hex(random_bytes(16)), $extension);
        $destination = $profileDir . DIRECTORY_SEPARATOR . $filename;
        if (file_put_contents($destination, $binary, LOCK_EX) === false) {
            json_error('Unable to save profile photo.', 500);
        }

        $userStmt = $pdo->prepare('SELECT profile_image FROM users WHERE id = ? LIMIT 1');
        $userStmt->execute([$uid]);
        $user = $userStmt->fetch();
        if (!$user) {
            unlink($destination);
            json_error('Profile not found.', 404);
        }

        $storedImageUrl = '/uploads/profiles/' . $filename;
        $pdo->prepare('UPDATE users SET profile_image = ?, updated_at = ? WHERE id = ?')
            ->execute([$storedImageUrl, now_utc_sql(), $uid]);

        $oldImageUrl = $user['profile_image'];
        $oldImagePattern = '#^/uploads/profiles/profile_' . $uid . '_[a-f0-9]{32}\.(?:png|jpg|webp)$#D';
        if (is_string($oldImageUrl) && preg_match($oldImagePattern, $oldImageUrl)) {
            $oldImagePath = $profileDir . DIRECTORY_SEPARATOR . basename($oldImageUrl);
            if (is_file($oldImagePath) && !unlink($oldImagePath)) {
                error_log('Unable to remove replaced profile photo for user ' . $uid . '.');
            }
        }

        append_audit_log($pdo, $uid, 'PROFILE_PHOTO_UPLOADED', 'user', $uid, 'Updated profile photo', get_client_ip());
        $responseUrl = APP_BASE_PATH !== '' ? (APP_BASE_PATH . $storedImageUrl) : $storedImageUrl;
        json_response(['profileImage' => $responseUrl]);
    }

    // GET /api/notifications
    if ($method === 'GET' && $path === '/notifications') {
        $session = require_auth();
        $stmt = $pdo->prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 60');
        $stmt->execute([(int) $session['userId']]);
        $items = array_map(fn($n) => [
            'id' => (int) $n['id'],
            'userId' => (int) $n['user_id'],
            'title' => (string) $n['title'],
            'message' => (string) $n['message'],
            'type' => (string) $n['type'],
            'relatedRecordType' => $n['related_record_type'] !== null ? (string) $n['related_record_type'] : null,
            'relatedRecordId' => $n['related_record_id'] !== null ? (int) $n['related_record_id'] : null,
            'isRead' => (bool) $n['is_read'],
            'createdAt' => to_iso($n['created_at']),
        ], $stmt->fetchAll());
        json_response(['notifications' => $items]);
    }

    // POST /api/notifications/read-all
    if ($method === 'POST' && $path === '/notifications/read-all') {
        $session = require_auth();
        require_csrf($session);
        $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?')->execute([(int) $session['userId']]);
        json_response(['ok' => true]);
    }

    // POST /api/notifications/{id}/read
    if ($method === 'POST' && preg_match('#^/notifications/(\d+)/read$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
            ->execute([(int) $m[1], (int) $session['userId']]);
        json_response(['ok' => true]);
    }

    // GET /api/announcements
    if ($method === 'GET' && $path === '/announcements') {
        $session = require_auth();
        if (($session['role'] ?? '') === 'borrower') {
            $rows = $pdo->query(
                "SELECT * FROM announcements WHERE status = 'published' AND audience IN ('all', 'borrowers') ORDER BY published_at DESC, id DESC"
            )->fetchAll();
        } else {
            $rows = $pdo->query('SELECT * FROM announcements ORDER BY published_at DESC, id DESC')->fetchAll();
        }
        $items = array_map(fn($a) => [
            'id' => (int) $a['id'],
            'title' => (string) $a['title'],
            'content' => (string) $a['content'],
            'audience' => (string) $a['audience'],
            'publishedBy' => (int) $a['published_by'],
            'publishedAt' => to_iso($a['published_at']),
            'status' => (string) $a['status'],
            'publisherName' => get_user_display_name($pdo, (int) $a['published_by']),
        ], $rows);
        json_response(['announcements' => $items]);
    }

    // POST /api/announcements
    if ($method === 'POST' && $path === '/announcements') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();
        $title = trim((string) ($body['title'] ?? ''));
        $content = trim((string) ($body['content'] ?? ''));
        $audience = (string) ($body['audience'] ?? 'all');
        if (!in_array($audience, ['all', 'borrowers', 'admins'], true)) {
            $audience = 'all';
        }
        if ($title === '' || $content === '') {
            json_error('Announcement title and content are required.', 400);
        }
        $nowSql = now_utc_sql();
        $pdo->prepare(
            "INSERT INTO announcements (title, content, audience, published_by, published_at, status)
             VALUES (?, ?, ?, ?, ?, 'published')"
        )->execute([$title, $content, $audience, (int) $session['userId'], $nowSql]);
        $id = (int) $pdo->lastInsertId();

        append_audit_log($pdo, (int) $session['userId'], 'ANNOUNCEMENT_PUBLISHED', 'announcement', $id, "Published announcement \"{$title}\" for {$audience}", get_client_ip());

        json_response([
            'announcement' => [
                'id' => $id,
                'title' => $title,
                'content' => $content,
                'audience' => $audience,
                'publishedBy' => (int) $session['userId'],
                'publishedAt' => to_iso($nowSql),
                'status' => 'published',
            ],
        ], 201);
    }

    // PATCH /api/announcements/{id}
    if ($method === 'PATCH' && preg_match('#^/announcements/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();
        $status = (string) ($body['status'] ?? '');
        if (in_array($status, ['published', 'archived'], true)) {
            $pdo->prepare('UPDATE announcements SET status = ? WHERE id = ?')->execute([$status, (int) $m[1]]);
        }
        json_response(['ok' => true]);
    }

    // GET /api/support
    if ($method === 'GET' && $path === '/support') {
        $session = require_auth();
        $isAdmin = ($session['role'] ?? '') === 'admin';
        if ($isAdmin) {
            $rows = $pdo->query(
                'SELECT st.*, u.email AS user_email FROM support_tickets st JOIN users u ON u.id = st.user_id ORDER BY st.created_at DESC, st.id DESC'
            )->fetchAll();
        } else {
            $stmt = $pdo->prepare(
                'SELECT st.*, u.email AS user_email FROM support_tickets st JOIN users u ON u.id = st.user_id WHERE st.user_id = ? ORDER BY st.created_at DESC, st.id DESC'
            );
            $stmt->execute([(int) $session['userId']]);
            $rows = $stmt->fetchAll();
        }
        $tickets = array_map(fn($t) => [
            'id' => (int) $t['id'],
            'userId' => (int) $t['user_id'],
            'subject' => (string) $t['subject'],
            'message' => (string) $t['message'],
            'status' => (string) $t['status'],
            'assignedTo' => $t['assigned_to'] !== null ? (int) $t['assigned_to'] : null,
            'staffReply' => $t['staff_reply'] !== null ? (string) $t['staff_reply'] : null,
            'createdAt' => to_iso($t['created_at']),
            'updatedAt' => to_iso($t['updated_at']),
            'userName' => get_user_display_name($pdo, (int) $t['user_id']),
            'userEmail' => (string) $t['user_email'],
            'assignedName' => $t['assigned_to'] !== null ? get_user_display_name($pdo, (int) $t['assigned_to']) : null,
        ], $rows);
        json_response(['tickets' => $tickets]);
    }

    // POST /api/support
    if ($method === 'POST' && $path === '/support') {
        $session = require_auth();
        require_csrf($session);
        $body = json_body();
        $subject = trim((string) ($body['subject'] ?? ''));
        $message = trim((string) ($body['message'] ?? ''));
        if ($subject === '' || $message === '') {
            json_error('Subject and message are required.', 400);
        }
        $nowSql = now_utc_sql();
        $pdo->prepare(
            "INSERT INTO support_tickets (user_id, subject, message, status, assigned_to, staff_reply, created_at, updated_at)
             VALUES (?, ?, ?, 'open', NULL, NULL, ?, ?)"
        )->execute([(int) $session['userId'], $subject, $message, $nowSql, $nowSql]);
        $ticketId = (int) $pdo->lastInsertId();

        $userName = get_user_display_name($pdo, (int) $session['userId']);
        foreach ($pdo->query("SELECT id FROM users WHERE role = 'admin'")->fetchAll() as $adm) {
            create_notification(
                $pdo,
                (int) $adm['id'],
                'New Support Request',
                "{$userName}: \"{$subject}\"",
                'support_ticket',
                'support_ticket',
                $ticketId
            );
        }

        json_response([
            'ticket' => [
                'id' => $ticketId,
                'userId' => (int) $session['userId'],
                'subject' => $subject,
                'message' => $message,
                'status' => 'open',
                'assignedTo' => null,
                'staffReply' => null,
                'createdAt' => to_iso($nowSql),
                'updatedAt' => to_iso($nowSql),
            ],
        ], 201);
    }

    // PATCH /api/support/{id}
    if ($method === 'PATCH' && preg_match('#^/support/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $id = (int) $m[1];
        $body = json_body();

        $stmt = $pdo->prepare('SELECT * FROM support_tickets WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $ticket = $stmt->fetch();
        if (!$ticket) {
            json_error('Support ticket not found.', 404);
        }

        $status = (string) ($body['status'] ?? $ticket['status']);
        if (!in_array($status, ['open', 'in_progress', 'resolved', 'closed'], true)) {
            $status = (string) $ticket['status'];
        }
        $staffReply = array_key_exists('staffReply', $body)
            ? (trim((string) ($body['staffReply'] ?? '')) ?: null)
            : $ticket['staff_reply'];
        $nowSql = now_utc_sql();

        $pdo->prepare(
            'UPDATE support_tickets SET status = ?, staff_reply = ?, assigned_to = ?, updated_at = ? WHERE id = ?'
        )->execute([$status, $staffReply, (int) $session['userId'], $nowSql, $id]);

        create_notification(
            $pdo,
            (int) $ticket['user_id'],
            'Support Request Updated',
            sprintf('Your support inquiry "%s" is now marked %s.', $ticket['subject'], str_replace('_', ' ', $status)),
            'support_update',
            'support_ticket',
            $id
        );
        append_audit_log($pdo, (int) $session['userId'], 'SUPPORT_TICKET_UPDATED', 'support_ticket', $id, "Updated ticket status to {$status}", get_client_ip());

        json_response([
            'ticket' => [
                'id' => $id,
                'userId' => (int) $ticket['user_id'],
                'subject' => (string) $ticket['subject'],
                'message' => (string) $ticket['message'],
                'status' => $status,
                'assignedTo' => (int) $session['userId'],
                'staffReply' => $staffReply,
                'createdAt' => to_iso($ticket['created_at']),
                'updatedAt' => to_iso($nowSql),
            ],
        ]);
    }

    return false;
}
