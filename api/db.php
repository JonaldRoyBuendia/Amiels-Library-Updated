<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

function get_pdo(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=%s',
        DB_HOST,
        DB_PORT,
        DB_NAME,
        DB_CHARSET
    );

    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    // Store and query DATETIME columns consistently in UTC
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}

function json_response(array $payload, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400): void {
    json_response(['error' => $message], $status);
}

function json_body(): array {
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || trim($raw) === '') {
        $cached = [];
        return $cached;
    }
    $decoded = json_decode($raw, true);
    $cached = is_array($decoded) ? $decoded : [];
    return $cached;
}

function to_currency(float|int|string $value): float {
    return round((float) $value, 2);
}

function now_utc_sql(): string {
    return gmdate('Y-m-d H:i:s');
}

function to_iso(?string $mysqlDatetime): ?string {
    if ($mysqlDatetime === null || trim($mysqlDatetime) === '') {
        return null;
    }
    try {
        $dt = new DateTimeImmutable($mysqlDatetime, new DateTimeZone('UTC'));
        return $dt->format('Y-m-d\TH:i:s.000\Z');
    } catch (Throwable) {
        return $mysqlDatetime;
    }
}

function iso_to_utc_sql(?string $isoOrDate): ?string {
    if ($isoOrDate === null || trim($isoOrDate) === '') {
        return null;
    }
    try {
        $dt = new DateTimeImmutable($isoOrDate);
        return $dt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    } catch (Throwable) {
        return null;
    }
}

function format_manila_label(string $utcMysqlDatetime, string $format = 'M j'): string {
    try {
        $dt = new DateTimeImmutable($utcMysqlDatetime, new DateTimeZone('UTC'));
        return $dt->setTimezone(new DateTimeZone(APP_TIMEZONE))->format($format);
    } catch (Throwable) {
        return substr($utcMysqlDatetime, 0, 10);
    }
}

function load_settings(PDO $pdo): array {
    $defaults = [
        'libraryName' => "Amiel's Library",
        'libraryAddress' => 'Ortigas Extension, Cainta, Rizal, Philippines',
        'libraryEmail' => 'library@ortigas-cainta.sti.edu.ph',
        'libraryPhone' => '+63 917 555 0100',
        'operatingHours' => 'Mon-Sat 08:00-19:00 PHT',
        'timezone' => APP_TIMEZONE,
        'loanDurationDays' => 14,
        'maxActiveLoans' => 5,
        'maxRenewals' => 2,
        'reservationLimit' => 3,
        'reservationPickupHours' => 48,
        'finePerDay' => 15.0,
        'maxFinePerLoan' => 500.0,
        'fineGraceDays' => 1,
        'appointmentSlotMinutes' => 30,
        'appointmentSlotCapacity' => 2,
        'appointmentOperatingDays' => [1, 2, 3, 4, 5, 6],
        'appointmentPurposes' => [
            'Library Assistance',
            'Research Assistance',
            'Special Collections Access',
            'Account & Fine Inquiry',
        ],
        'registrationAutoApprove' => true,
        'publicCatalogueEnabled' => true,
        'sessionTimeoutMinutes' => 240,
    ];

    $stmt = $pdo->query('SELECT setting_key, setting_value FROM settings');
    $map = [];
    foreach ($stmt->fetchAll() as $row) {
        $map[$row['setting_key']] = $row['setting_value'];
    }

    $days = isset($map['appointment_operating_days'])
        ? json_decode((string) $map['appointment_operating_days'], true)
        : $defaults['appointmentOperatingDays'];
    $purposes = isset($map['appointment_purposes'])
        ? json_decode((string) $map['appointment_purposes'], true)
        : $defaults['appointmentPurposes'];

    return [
        'libraryName' => $map['library_name'] ?? $defaults['libraryName'],
        'libraryAddress' => $map['library_address'] ?? $defaults['libraryAddress'],
        'libraryEmail' => $map['library_email'] ?? $defaults['libraryEmail'],
        'libraryPhone' => $map['library_phone'] ?? $defaults['libraryPhone'],
        'operatingHours' => $map['operating_hours'] ?? $defaults['operatingHours'],
        'timezone' => $map['timezone'] ?? $defaults['timezone'],
        'loanDurationDays' => (int) ($map['loan_duration_days'] ?? $defaults['loanDurationDays']),
        'maxActiveLoans' => (int) ($map['max_active_loans'] ?? $defaults['maxActiveLoans']),
        'maxRenewals' => (int) ($map['max_renewals'] ?? $defaults['maxRenewals']),
        'reservationLimit' => (int) ($map['reservation_limit'] ?? $defaults['reservationLimit']),
        'reservationPickupHours' => (int) ($map['reservation_pickup_hours'] ?? $defaults['reservationPickupHours']),
        'finePerDay' => to_currency($map['fine_per_day'] ?? $defaults['finePerDay']),
        'maxFinePerLoan' => to_currency($map['max_fine_per_loan'] ?? $defaults['maxFinePerLoan']),
        'fineGraceDays' => (int) ($map['fine_grace_days'] ?? $defaults['fineGraceDays']),
        'appointmentSlotMinutes' => (int) ($map['appointment_slot_minutes'] ?? $defaults['appointmentSlotMinutes']),
        'appointmentSlotCapacity' => (int) ($map['appointment_slot_capacity'] ?? $defaults['appointmentSlotCapacity']),
        'appointmentOperatingDays' => is_array($days) ? array_map('intval', $days) : $defaults['appointmentOperatingDays'],
        'appointmentPurposes' => is_array($purposes) ? array_values($purposes) : $defaults['appointmentPurposes'],
        'registrationAutoApprove' => ($map['registration_auto_approve'] ?? 'true') === 'true',
        'publicCatalogueEnabled' => ($map['public_catalogue_enabled'] ?? 'true') === 'true',
        'sessionTimeoutMinutes' => (int) ($map['session_timeout_minutes'] ?? $defaults['sessionTimeoutMinutes']),
    ];
}

function get_user_display_name(PDO $pdo, ?int $userId): string {
    if (!$userId) {
        return 'System';
    }
    $stmt = $pdo->prepare('SELECT first_name, last_name FROM members WHERE user_id = ? LIMIT 1');
    $stmt->execute([$userId]);
    if ($m = $stmt->fetch()) {
        return trim($m['first_name'] . ' ' . $m['last_name']);
    }
    $stmt = $pdo->prepare('SELECT first_name, last_name FROM librarian_profiles WHERE user_id = ? LIMIT 1');
    $stmt->execute([$userId]);
    if ($s = $stmt->fetch()) {
        return trim($s['first_name'] . ' ' . $s['last_name']);
    }
    $stmt = $pdo->prepare('SELECT email FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$userId]);
    $u = $stmt->fetch();
    return $u ? (string) $u['email'] : 'System';
}

function get_member_display_name_row(array $member): string {
    return trim(implode(' ', array_filter([
        $member['first_name'] ?? '',
        $member['middle_name'] ?? '',
        $member['last_name'] ?? '',
    ])));
}

function append_audit_log(
    PDO $pdo,
    ?int $userId,
    string $action,
    string $entityType,
    string|int|null $entityId,
    string $details,
    string $ipAddress = '127.0.0.1'
): void {
    $stmt = $pdo->prepare(
        'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $userId,
        $action,
        $entityType,
        $entityId !== null ? (string) $entityId : null,
        $details,
        $ipAddress,
        now_utc_sql(),
    ]);
}

function create_notification(
    PDO $pdo,
    int $userId,
    string $title,
    string $message,
    string $type,
    ?string $relatedRecordType = null,
    ?int $relatedRecordId = null
): void {
    $stmt = $pdo->prepare(
        'INSERT INTO notifications (user_id, title, message, type, related_record_type, related_record_id, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?)'
    );
    $stmt->execute([
        $userId,
        $title,
        $message,
        $type,
        $relatedRecordType,
        $relatedRecordId,
        now_utc_sql(),
    ]);
}

function format_copy_row(array $c): array {
    return [
        'id' => (int) $c['id'],
        'bookId' => (int) $c['book_id'],
        'accessionNumber' => (string) $c['accession_number'],
        'shelfLocation' => (string) $c['shelf_location'],
        'copyStatus' => (string) $c['copy_status'],
        'conditionStatus' => (string) $c['condition_status'],
        'notes' => $c['notes'] !== null ? (string) $c['notes'] : null,
        'createdAt' => to_iso($c['created_at']),
        'updatedAt' => to_iso($c['updated_at']),
    ];
}

function enrich_books(PDO $pdo, array $bookRows, bool $includeCopies = false): array {
    if (count($bookRows) === 0) {
        return [];
    }
    $bookIds = array_map(fn($b) => (int) $b['id'], $bookRows);
    $placeholders = implode(',', array_fill(0, count($bookIds), '?'));

    // Authors
    $authStmt = $pdo->prepare(
        "SELECT book_id, author_name FROM book_authors WHERE book_id IN ($placeholders) ORDER BY author_order ASC, id ASC"
    );
    $authStmt->execute($bookIds);
    $authorsByBook = [];
    foreach ($authStmt->fetchAll() as $row) {
        $authorsByBook[(int) $row['book_id']][] = (string) $row['author_name'];
    }

    // Copies
    $copyStmt = $pdo->prepare(
        "SELECT * FROM book_copies WHERE book_id IN ($placeholders) ORDER BY id ASC"
    );
    $copyStmt->execute($bookIds);
    $copiesByBook = [];
    foreach ($copyStmt->fetchAll() as $row) {
        $copiesByBook[(int) $row['book_id']][] = format_copy_row($row);
    }

    $result = [];
    foreach ($bookRows as $b) {
        $bid = (int) $b['id'];
        $copies = $copiesByBook[$bid] ?? [];
        $avail = 0;
        $borrowed = 0;
        $reserved = 0;
        foreach ($copies as $c) {
            if ($c['copyStatus'] === 'available') $avail++;
            elseif ($c['copyStatus'] === 'borrowed') $borrowed++;
            elseif ($c['copyStatus'] === 'reserved') $reserved++;
        }

        $coverImg = $b['cover_image'] !== null ? (string) $b['cover_image'] : null;

        $item = [
            'id' => $bid,
            'isbn' => (string) $b['isbn'],
            'title' => (string) $b['title'],
            'subtitle' => $b['subtitle'] !== null ? (string) $b['subtitle'] : null,
            'authors' => $authorsByBook[$bid] ?? [],
            'publisher' => (string) $b['publisher'],
            'publicationYear' => (int) $b['publication_year'],
            'edition' => (string) ($b['edition'] ?? ''),
            'categoryId' => (int) $b['category_id'],
            'categoryName' => (string) ($b['category_name'] ?? 'Uncategorized'),
            'description' => (string) ($b['description'] ?? ''),
            'language' => (string) $b['language'],
            'shelfLocation' => (string) $b['shelf_location'],
            'coverImage' => $coverImg,
            'coverAccent' => (string) ($b['cover_accent'] ?? '#14263C'),
            'recordStatus' => (string) $b['record_status'],
            'totalCopies' => count($copies),
            'availableCopies' => $avail,
            'borrowedCopies' => $borrowed,
            'reservedCopies' => $reserved,
            'createdAt' => to_iso($b['created_at']),
            'updatedAt' => to_iso($b['updated_at']),
        ];
        if ($includeCopies) {
            $item['copies'] = $copies;
        }
        $result[] = $item;
    }
    return $result;
}

function enrich_single_book(PDO $pdo, int $bookId, bool $includeCopies = true): ?array {
    $stmt = $pdo->prepare(
        'SELECT b.*, c.name AS category_name
         FROM books b
         LEFT JOIN categories c ON c.id = b.category_id
         WHERE b.id = ? LIMIT 1'
    );
    $stmt->execute([$bookId]);
    $row = $stmt->fetch();
    if (!$row) {
        return null;
    }
    $list = enrich_books($pdo, [$row], $includeCopies);
    return $list[0] ?? null;
}

/**
 * Synchronizes overdue loan statuses, computes/updates overdue fines
 * without duplicate fine creation, and expires stale pickup reservations.
 */
function sync_library_state(PDO $pdo): void {
    $settings = load_settings($pdo);
    $nowTs = time();
    $nowSql = gmdate('Y-m-d H:i:s', $nowTs);
    $daySec = 86400;

    // 1. Overdue loans & fines
    $loanStmt = $pdo->query(
        "SELECT l.id, l.transaction_code, l.copy_id, l.member_id, l.due_at, l.status,
                m.user_id AS member_user_id, b.title AS book_title
         FROM loans l
         JOIN members m ON m.id = l.member_id
         JOIN book_copies bc ON bc.id = l.copy_id
         JOIN books b ON b.id = bc.book_id
         WHERE l.status IN ('checked_out', 'overdue')"
    );
    foreach ($loanStmt->fetchAll() as $loan) {
        $dueTs = strtotime($loan['due_at'] . ' UTC');
        if ($dueTs === false || $nowTs <= $dueTs) {
            continue;
        }
        if ($loan['status'] !== 'overdue') {
            $upd = $pdo->prepare("UPDATE loans SET status = 'overdue' WHERE id = ?");
            $upd->execute([(int) $loan['id']]);
        }
        $daysPastDue = (int) floor(($nowTs - $dueTs) / $daySec);
        $billableDays = max(0, $daysPastDue - (int) $settings['fineGraceDays']);
        if ($billableDays > 0 && $settings['finePerDay'] > 0) {
            $computed = to_currency(min($billableDays * $settings['finePerDay'], $settings['maxFinePerLoan']));
            $fStmt = $pdo->prepare(
                "SELECT * FROM fines WHERE loan_id = ? AND fine_type = 'overdue' LIMIT 1"
            );
            $fStmt->execute([(int) $loan['id']]);
            $existingFine = $fStmt->fetch();

            if (!$existingFine) {
                $ins = $pdo->prepare(
                    "INSERT INTO fines (loan_id, member_id, fine_type, amount, amount_paid, balance, status, reason, created_at)
                     VALUES (?, ?, 'overdue', ?, 0.00, ?, 'unpaid', ?, ?)"
                );
                $ins->execute([
                    (int) $loan['id'],
                    (int) $loan['member_id'],
                    $computed,
                    $computed,
                    "Overdue by {$daysPastDue} day(s) past due date",
                    $nowSql,
                ]);
                create_notification(
                    $pdo,
                    (int) $loan['member_user_id'],
                    'Overdue Notice & Fine Assessed',
                    sprintf(
                        '"%s" (%s) is overdue. Current assessed fine: ₱%.2f.',
                        $loan['book_title'],
                        $loan['transaction_code'],
                        $computed
                    ),
                    'overdue_notice',
                    'loan',
                    (int) $loan['id']
                );
            } elseif (
                $existingFine['status'] !== 'waived' &&
                $existingFine['status'] !== 'paid' &&
                $existingFine['adjusted_by'] === null &&
                $computed > (float) $existingFine['amount']
            ) {
                $paid = (float) $existingFine['amount_paid'];
                $balance = to_currency(max(0, $computed - $paid));
                $newStatus = $balance <= 0 ? 'paid' : ($paid > 0 ? 'partially_paid' : 'unpaid');
                $updFine = $pdo->prepare(
                    "UPDATE fines SET amount = ?, balance = ?, status = ?, reason = ? WHERE id = ?"
                );
                $updFine->execute([
                    $computed,
                    $balance,
                    $newStatus,
                    "Overdue by {$daysPastDue} day(s) past due date",
                    (int) $existingFine['id'],
                ]);
            }
        }
    }

    // 2. Expire ready_for_pickup reservations past deadline and promote next queued member
    $resStmt = $pdo->prepare(
        "SELECT * FROM reservations
         WHERE status = 'ready_for_pickup' AND expires_at IS NOT NULL AND expires_at < ?"
    );
    $resStmt->execute([$nowSql]);
    foreach ($resStmt->fetchAll() as $res) {
        $releasedCopyId = $res['assigned_copy_id'] ? (int) $res['assigned_copy_id'] : null;
        $pdo->prepare("UPDATE reservations SET status = 'expired', assigned_copy_id = NULL WHERE id = ?")
            ->execute([(int) $res['id']]);

        if ($releasedCopyId) {
            $nextStmt = $pdo->prepare(
                "SELECT r.*, m.user_id AS member_user_id, b.title AS book_title
                 FROM reservations r
                 JOIN members m ON m.id = r.member_id
                 JOIN books b ON b.id = r.book_id
                 WHERE r.book_id = ? AND r.status = 'queued'
                 ORDER BY r.queue_position ASC, r.id ASC
                 LIMIT 1"
            );
            $nextStmt->execute([(int) $res['book_id']]);
            $nextRes = $nextStmt->fetch();

            $cStmt = $pdo->prepare("SELECT * FROM book_copies WHERE id = ? LIMIT 1");
            $cStmt->execute([$releasedCopyId]);
            $copy = $cStmt->fetch();

            if ($nextRes && $copy) {
                $expiresSql = gmdate('Y-m-d H:i:s', $nowTs + ((int) $settings['reservationPickupHours'] * 3600));
                $pdo->prepare(
                    "UPDATE reservations SET status = 'ready_for_pickup', assigned_copy_id = ?, expires_at = ? WHERE id = ?"
                )->execute([$releasedCopyId, $expiresSql, (int) $nextRes['id']]);
                $pdo->prepare("UPDATE book_copies SET copy_status = 'reserved', updated_at = ? WHERE id = ?")
                    ->execute([$nowSql, $releasedCopyId]);

                create_notification(
                    $pdo,
                    (int) $nextRes['member_user_id'],
                    'Reserved Book Ready for Pickup',
                    sprintf(
                        'A copy of "%s" is now held for you until %s.',
                        $nextRes['book_title'],
                        substr($expiresSql, 0, 10)
                    ),
                    'reservation_ready',
                    'reservation',
                    (int) $nextRes['id']
                );
            } elseif ($copy && $copy['copy_status'] === 'reserved') {
                $pdo->prepare("UPDATE book_copies SET copy_status = 'available', updated_at = ? WHERE id = ?")
                    ->execute([$nowSql, $releasedCopyId]);
            }
        }
    }
}
