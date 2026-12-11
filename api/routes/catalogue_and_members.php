<?php
declare(strict_types=1);

function csv_escape(string|int|float|null $val): string {
    $s = (string) ($val ?? '');
    return '"' . str_replace('"', '""', $s) . '"';
}

function handle_catalogue_and_members(PDO $pdo, string $method, string $path): bool {
    // GET /api/admin/dashboard
    if ($method === 'GET' && $path === '/admin/dashboard') {
        $session = require_auth();
        require_role($session, ['admin']);

        $nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $defaultFrom = $nowUtc->modify('-13 days')->format('Y-m-d');
        $defaultTo = $nowUtc->format('Y-m-d');

        $fromStr = trim((string) ($_GET['from'] ?? $defaultFrom));
        $toStr = trim((string) ($_GET['to'] ?? $defaultTo));
        $fromSql = $fromStr . ' 00:00:00';
        $toSql = $toStr . ' 23:59:59';

        $activeTitles = $pdo->query(
            "SELECT b.*, c.name AS category_name FROM books b LEFT JOIN categories c ON c.id = b.category_id WHERE b.record_status = 'active'"
        )->fetchAll();
        $totalActiveCopies = (int) $pdo->query(
            "SELECT COUNT(*) FROM book_copies bc JOIN books b ON b.id = bc.book_id WHERE b.record_status = 'active'"
        )->fetchColumn();

        $currentlyBorrowed = (int) $pdo->query(
            "SELECT COUNT(*) FROM loans WHERE status IN ('checked_out', 'overdue')"
        )->fetchColumn();
        $stmtRet = $pdo->prepare(
            "SELECT COUNT(*) FROM loans WHERE status = 'returned' AND returned_at BETWEEN ? AND ?"
        );
        $stmtRet->execute([$fromSql, $toSql]);
        $returnedInRange = (int) $stmtRet->fetchColumn();

        $overdueCurrently = (int) $pdo->query("SELECT COUNT(*) FROM loans WHERE status = 'overdue'")->fetchColumn();
        $missingCopies = (int) $pdo->query("SELECT COUNT(*) FROM book_copies WHERE copy_status = 'lost'")->fetchColumn();

        $stmtMem = $pdo->prepare('SELECT COUNT(*) FROM members WHERE created_at BETWEEN ? AND ?');
        $stmtMem->execute([$fromSql, $toSql]);
        $newMembersInRange = (int) $stmtMem->fetchColumn();

        $pendingFeesTotal = to_currency(
            $pdo->query("SELECT COALESCE(SUM(balance), 0) FROM fines WHERE status IN ('unpaid', 'partially_paid', 'disputed')")->fetchColumn()
        );
        $pendingRequestsCount = (int) $pdo->query(
            "SELECT COUNT(*) FROM borrow_requests WHERE status = 'pending_approval'"
        )->fetchColumn();

        // Chart series (max 31 days)
        $fromDt = new DateTimeImmutable($fromStr . ' 00:00:00', new DateTimeZone('UTC'));
        $toDt = new DateTimeImmutable($toStr . ' 23:59:59', new DateTimeZone('UTC'));
        $diffDays = (int) $fromDt->diff($toDt)->days + 1;
        $daySpan = min(31, max(1, $diffDays));
        $startDay = $toDt->modify('-' . ($daySpan - 1) . ' days');

        $allLoansForSeries = $pdo->query('SELECT issued_at, returned_at FROM loans')->fetchAll();
        $chartSeries = [];
        for ($i = 0; $i < $daySpan; $i++) {
            $d = $startDay->modify("+{$i} days");
            $key = $d->format('Y-m-d');
            $borrowed = 0;
            $returned = 0;
            foreach ($allLoansForSeries as $lr) {
                if (substr((string) $lr['issued_at'], 0, 10) === $key) {
                    $borrowed++;
                }
                if ($lr['returned_at'] !== null && substr((string) $lr['returned_at'], 0, 10) === $key) {
                    $returned++;
                }
            }
            $chartSeries[] = [
                'date' => $key,
                'label' => $d->setTimezone(new DateTimeZone(APP_TIMEZONE))->format('M j'),
                'borrowed' => $borrowed,
                'returned' => $returned,
            ];
        }

        // Overdue rows
        $overRowsRaw = $pdo->query(
            "SELECT l.id AS loan_id, l.transaction_code, l.due_at,
                    m.id AS member_id, m.member_code, m.first_name, m.middle_name, m.last_name,
                    b.title AS book_title, b.isbn,
                    (SELECT f.balance FROM fines f WHERE f.loan_id = l.id LIMIT 1) AS fine_balance
             FROM loans l
             JOIN members m ON m.id = l.member_id
             JOIN book_copies bc ON bc.id = l.copy_id
             JOIN books b ON b.id = bc.book_id
             WHERE l.status = 'overdue'
             ORDER BY l.due_at ASC
             LIMIT 8"
        )->fetchAll();
        $overdueRows = array_map(fn($r) => [
            'loanId' => (int) $r['loan_id'],
            'transactionCode' => (string) $r['transaction_code'],
            'memberId' => (int) $r['member_id'],
            'memberCode' => (string) $r['member_code'],
            'memberName' => get_member_display_name_row($r),
            'bookTitle' => (string) $r['book_title'],
            'isbn' => (string) $r['isbn'],
            'dueAt' => to_iso($r['due_at']),
            'fineBalance' => $r['fine_balance'] !== null ? to_currency($r['fine_balance']) : 0.0,
        ], $overRowsRaw);

        // Recent checkouts
        $recentStmt = $pdo->prepare(
            "SELECT l.*, m.first_name, m.middle_name, m.last_name, m.member_code,
                    bc.accession_number, b.id AS book_id, b.isbn, b.title
             FROM loans l
             JOIN members m ON m.id = l.member_id
             JOIN book_copies bc ON bc.id = l.copy_id
             JOIN books b ON b.id = bc.book_id
             WHERE (l.issued_at BETWEEN ? AND ?) OR l.status <> 'returned'
             ORDER BY l.issued_at DESC
             LIMIT 8"
        );
        $recentStmt->execute([$fromSql, $toSql]);
        $recentRaw = $recentStmt->fetchAll();

        $authorsMap = [];
        if (count($recentRaw) > 0) {
            $bIds = array_values(array_unique(array_map(fn($x) => (int) $x['book_id'], $recentRaw)));
            $ph = implode(',', array_fill(0, count($bIds), '?'));
            $aStmt = $pdo->prepare("SELECT book_id, author_name FROM book_authors WHERE book_id IN ($ph) ORDER BY author_order ASC");
            $aStmt->execute($bIds);
            foreach ($aStmt->fetchAll() as $ar) {
                $authorsMap[(int) $ar['book_id']][] = (string) $ar['author_name'];
            }
        }
        $recentCheckouts = array_map(fn($r) => [
            'id' => (int) $r['id'],
            'transactionCode' => (string) $r['transaction_code'],
            'isbn' => (string) $r['isbn'],
            'title' => (string) $r['title'],
            'authors' => implode(', ', $authorsMap[(int) $r['book_id']] ?? ['—']),
            'memberName' => get_member_display_name_row($r),
            'memberCode' => (string) $r['member_code'],
            'accessionNumber' => (string) $r['accession_number'],
            'issuedAt' => to_iso($r['issued_at']),
            'dueAt' => to_iso($r['due_at']),
            'returnedAt' => to_iso($r['returned_at']),
            'status' => (string) $r['status'],
        ], $recentRaw);

        // Top Books & New Arrivals
        $countStmt = $pdo->prepare(
            'SELECT bc.book_id, COUNT(*) AS cnt
             FROM loans l
             JOIN book_copies bc ON bc.id = l.copy_id
             WHERE l.issued_at BETWEEN ? AND ?
             GROUP BY bc.book_id'
        );
        $countStmt->execute([$fromSql, $toSql]);
        $loanCounts = [];
        foreach ($countStmt->fetchAll() as $row) {
            $loanCounts[(int) $row['book_id']] = (int) $row['cnt'];
        }

        $enrichedActive = enrich_books($pdo, $activeTitles, false);
        $topBooks = array_map(function ($b) use ($loanCounts) {
            $b['borrowCount'] = $loanCounts[$b['id']] ?? 0;
            return $b;
        }, $enrichedActive);
        usort($topBooks, fn($a, $b) => ($b['borrowCount'] <=> $a['borrowCount']) ?: ($b['id'] <=> $a['id']));
        $topBooks = array_slice($topBooks, 0, 5);

        $newArrivals = $enrichedActive;
        usort($newArrivals, fn($a, $b) => strcmp((string) $b['createdAt'], (string) $a['createdAt']));
        $newArrivals = array_slice($newArrivals, 0, 5);

        json_response([
            'period' => ['from' => $fromStr, 'to' => $toStr],
            'kpis' => [
                'currentlyBorrowed' => $currentlyBorrowed,
                'returnedInRange' => $returnedInRange,
                'overdueCurrently' => $overdueCurrently,
                'missingCopies' => $missingCopies,
                'totalActiveTitles' => count($activeTitles),
                'totalActiveCopies' => $totalActiveCopies,
                'newMembersInRange' => $newMembersInRange,
                'pendingFeesTotal' => $pendingFeesTotal,
                'pendingRequestsCount' => $pendingRequestsCount,
            ],
            'chartSeries' => $chartSeries,
            'overdueRows' => $overdueRows,
            'recentCheckouts' => $recentCheckouts,
            'topBooks' => $topBooks,
            'newArrivals' => $newArrivals,
        ]);
    }

    // GET /api/student/dashboard
    if ($method === 'GET' && $path === '/student/dashboard') {
        $session = require_auth();
        $uid = (int) $session['userId'];

        $mStmt = $pdo->prepare('SELECT * FROM members WHERE user_id = ? LIMIT 1');
        $mStmt->execute([$uid]);
        $member = $mStmt->fetch();
        if (!$member) {
            json_error('Borrower profile not found.', 404);
        }
        $memberId = (int) $member['id'];
        $settings = load_settings($pdo);

        $lStmt = $pdo->prepare(
            "SELECT l.*, bc.accession_number, b.id AS book_id, b.title AS book_title, b.isbn, b.cover_image
             FROM loans l
             JOIN book_copies bc ON bc.id = l.copy_id
             JOIN books b ON b.id = bc.book_id
             WHERE l.member_id = ? AND l.status IN ('checked_out', 'overdue')
             ORDER BY l.issued_at DESC"
        );
        $lStmt->execute([$memberId]);
        $loanRows = $lStmt->fetchAll();

        $authorsMap = [];
        if (count($loanRows) > 0) {
            $bIds = array_values(array_unique(array_map(fn($x) => (int) $x['book_id'], $loanRows)));
            $ph = implode(',', array_fill(0, count($bIds), '?'));
            $aStmt = $pdo->prepare("SELECT book_id, author_name FROM book_authors WHERE book_id IN ($ph) ORDER BY author_order ASC");
            $aStmt->execute($bIds);
            foreach ($aStmt->fetchAll() as $ar) {
                $authorsMap[(int) $ar['book_id']][] = (string) $ar['author_name'];
            }
        }

        $activeLoans = array_map(function ($l) use ($authorsMap) {
            $cover = $l['cover_image'] !== null ? (string) $l['cover_image'] : null;
            return [
                'id' => (int) $l['id'],
                'transactionCode' => (string) $l['transaction_code'],
                'copyId' => (int) $l['copy_id'],
                'memberId' => (int) $l['member_id'],
                'borrowRequestId' => $l['borrow_request_id'] !== null ? (int) $l['borrow_request_id'] : null,
                'issuedBy' => (int) $l['issued_by'],
                'issuedAt' => to_iso($l['issued_at']),
                'dueAt' => to_iso($l['due_at']),
                'returnedAt' => to_iso($l['returned_at']),
                'receivedBy' => $l['received_by'] !== null ? (int) $l['received_by'] : null,
                'returnCondition' => $l['return_condition'],
                'renewalCount' => (int) $l['renewal_count'],
                'status' => (string) $l['status'],
                'notes' => $l['notes'],
                'accessionNumber' => (string) $l['accession_number'],
                'bookId' => (int) $l['book_id'],
                'bookTitle' => (string) $l['book_title'],
                'isbn' => (string) $l['isbn'],
                'authors' => implode(', ', $authorsMap[(int) $l['book_id']] ?? ['—']),
                'coverImage' => $cover,
            ];
        }, $loanRows);

        $rStmt = $pdo->prepare(
            "SELECT br.*, b.title AS book_title, b.isbn
             FROM borrow_requests br
             JOIN books b ON b.id = br.book_id
             WHERE br.member_id = ? AND br.status IN ('pending_approval', 'approved', 'ready_for_pickup')
             ORDER BY br.requested_at DESC"
        );
        $rStmt->execute([$memberId]);
        $myRequests = array_map(fn($r) => [
            'id' => (int) $r['id'],
            'memberId' => (int) $r['member_id'],
            'bookId' => (int) $r['book_id'],
            'heldCopyId' => $r['held_copy_id'] !== null ? (int) $r['held_copy_id'] : null,
            'requestedAt' => to_iso($r['requested_at']),
            'status' => (string) $r['status'],
            'decisionBy' => $r['decision_by'] !== null ? (int) $r['decision_by'] : null,
            'decisionAt' => to_iso($r['decision_at']),
            'decisionNote' => $r['decision_note'],
            'bookTitle' => (string) $r['book_title'],
            'isbn' => (string) $r['isbn'],
        ], $rStmt->fetchAll());

        $resStmt = $pdo->prepare(
            "SELECT r.*, b.title AS book_title, b.isbn
             FROM reservations r
             JOIN books b ON b.id = r.book_id
             WHERE r.member_id = ? AND r.status IN ('pending', 'queued', 'ready_for_pickup')
             ORDER BY r.reserved_at DESC"
        );
        $resStmt->execute([$memberId]);
        $myReservations = array_map(fn($r) => [
            'id' => (int) $r['id'],
            'memberId' => (int) $r['member_id'],
            'bookId' => (int) $r['book_id'],
            'assignedCopyId' => $r['assigned_copy_id'] !== null ? (int) $r['assigned_copy_id'] : null,
            'queuePosition' => (int) $r['queue_position'],
            'status' => (string) $r['status'],
            'reservedAt' => to_iso($r['reserved_at']),
            'expiresAt' => to_iso($r['expires_at']),
            'fulfilledAt' => to_iso($r['fulfilled_at']),
            'bookTitle' => (string) $r['book_title'],
            'isbn' => (string) $r['isbn'],
        ], $resStmt->fetchAll());

        $fStmt = $pdo->prepare(
            "SELECT COALESCE(SUM(balance), 0) FROM fines WHERE member_id = ? AND status IN ('unpaid', 'partially_paid', 'disputed')"
        );
        $fStmt->execute([$memberId]);
        $outstandingBalance = to_currency($fStmt->fetchColumn());

        $aStmt = $pdo->prepare(
            "SELECT * FROM appointments
             WHERE member_id = ? AND status IN ('pending', 'approved', 'reschedule_requested') AND appointment_end >= ?
             ORDER BY appointment_start ASC LIMIT 1"
        );
        $aStmt->execute([$memberId, now_utc_sql()]);
        $apptRow = $aStmt->fetch();
        $upcomingAppointment = $apptRow ? [
            'id' => (int) $apptRow['id'],
            'memberId' => (int) $apptRow['member_id'],
            'purpose' => (string) $apptRow['purpose'],
            'appointmentStart' => to_iso($apptRow['appointment_start']),
            'appointmentEnd' => to_iso($apptRow['appointment_end']),
            'status' => (string) $apptRow['status'],
            'studentNote' => $apptRow['student_note'],
            'reviewedBy' => $apptRow['reviewed_by'] !== null ? (int) $apptRow['reviewed_by'] : null,
            'staffNote' => $apptRow['staff_note'],
            'createdAt' => to_iso($apptRow['created_at']),
            'updatedAt' => to_iso($apptRow['updated_at']),
        ] : null;

        $nStmt = $pdo->prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 6');
        $nStmt->execute([$uid]);
        $recentNotifications = array_map(fn($n) => [
            'id' => (int) $n['id'],
            'userId' => (int) $n['user_id'],
            'title' => (string) $n['title'],
            'message' => (string) $n['message'],
            'type' => (string) $n['type'],
            'relatedRecordType' => $n['related_record_type'],
            'relatedRecordId' => $n['related_record_id'] !== null ? (int) $n['related_record_id'] : null,
            'isRead' => (bool) $n['is_read'],
            'createdAt' => to_iso($n['created_at']),
        ], $nStmt->fetchAll());

        $annRows = $pdo->query(
            "SELECT * FROM announcements WHERE status = 'published' AND audience IN ('all', 'borrowers') ORDER BY published_at DESC LIMIT 3"
        )->fetchAll();
        $announcements = array_map(fn($a) => [
            'id' => (int) $a['id'],
            'title' => (string) $a['title'],
            'content' => (string) $a['content'],
            'audience' => (string) $a['audience'],
            'publishedBy' => (int) $a['published_by'],
            'publishedAt' => to_iso($a['published_at']),
            'status' => (string) $a['status'],
        ], $annRows);

        json_response([
            'member' => [
                'id' => (int) $member['id'],
                'userId' => (int) $member['user_id'],
                'memberCode' => (string) $member['member_code'],
                'studentNumber' => (string) $member['student_number'],
                'firstName' => (string) $member['first_name'],
                'middleName' => $member['middle_name'],
                'lastName' => (string) $member['last_name'],
                'contactNumber' => (string) $member['contact_number'],
                'course' => (string) ($member['course'] ?? ''),
                'yearLevel' => (string) ($member['year_level'] ?? ''),
                'createdAt' => to_iso($member['created_at']),
                'updatedAt' => to_iso($member['updated_at']),
            ],
            'summary' => [
                'activeLoansCount' => count($activeLoans),
                'maxActiveLoans' => $settings['maxActiveLoans'],
                'pendingRequestsCount' => count($myRequests),
                'activeReservationsCount' => count($myReservations),
                'outstandingBalance' => $outstandingBalance,
            ],
            'activeLoans' => $activeLoans,
            'myRequests' => $myRequests,
            'myReservations' => $myReservations,
            'upcomingAppointment' => $upcomingAppointment,
            'recentNotifications' => $recentNotifications,
            'announcements' => $announcements,
        ]);
    }

    // GET /api/admin/members
    if ($method === 'GET' && $path === '/admin/members') {
        $session = require_auth();
        require_role($session, ['admin']);

        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $status = (string) ($_GET['status'] ?? 'all');
        $course = (string) ($_GET['course'] ?? 'all');
        $focusMemberId = max(0, (int) ($_GET['memberId'] ?? 0));
        $focusUserId = max(0, (int) ($_GET['userId'] ?? 0));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $pageSize = min(50, max(5, (int) ($_GET['pageSize'] ?? 10)));

        $rows = $pdo->query(
            "SELECT m.*, u.email, u.account_status,
                    (SELECT COUNT(*) FROM loans l WHERE l.member_id = m.id AND l.status IN ('checked_out', 'overdue')) AS active_loans_count,
                    (SELECT COALESCE(SUM(f.balance), 0) FROM fines f WHERE f.member_id = m.id AND f.status IN ('unpaid', 'partially_paid')) AS unpaid_fines
             FROM members m
             JOIN users u ON u.id = m.user_id
             ORDER BY m.id ASC"
        )->fetchAll();

        $all = array_map(fn($m) => [
            'id' => (int) $m['id'],
            'userId' => (int) $m['user_id'],
            'memberCode' => (string) $m['member_code'],
            'studentNumber' => (string) $m['student_number'],
            'firstName' => (string) $m['first_name'],
            'middleName' => $m['middle_name'],
            'lastName' => (string) $m['last_name'],
            'contactNumber' => (string) $m['contact_number'],
            'course' => (string) ($m['course'] ?? ''),
            'yearLevel' => (string) ($m['year_level'] ?? ''),
            'createdAt' => to_iso($m['created_at']),
            'updatedAt' => to_iso($m['updated_at']),
            'fullName' => get_member_display_name_row($m),
            'email' => (string) $m['email'],
            'accountStatus' => (string) $m['account_status'],
            'activeLoansCount' => (int) $m['active_loans_count'],
            'unpaidFines' => to_currency($m['unpaid_fines']),
        ], $rows);

        $courses = array_values(array_unique(array_filter(array_map(fn($x) => $x['course'], $all))));
        sort($courses);

        $filtered = $all;
        if ($q !== '') {
            $filtered = array_values(array_filter($filtered, fn($m) =>
                str_contains(strtolower($m['fullName']), $q) ||
                str_contains(strtolower($m['memberCode']), $q) ||
                str_contains(strtolower($m['studentNumber']), $q) ||
                str_contains(strtolower($m['email']), $q)
            ));
        }
        if ($status !== 'all') {
            $filtered = array_values(array_filter($filtered, fn($m) => $m['accountStatus'] === $status));
        }
        if ($course !== 'all') {
            $filtered = array_values(array_filter($filtered, fn($m) => $m['course'] === $course));
        }
        if ($focusMemberId > 0) {
            $filtered = array_values(array_filter($filtered, fn($m) => $m['id'] === $focusMemberId));
        }
        if ($focusUserId > 0) {
            $filtered = array_values(array_filter($filtered, fn($m) => $m['userId'] === $focusUserId));
        }

        $total = count($filtered);
        $items = array_slice($filtered, ($page - 1) * $pageSize, $pageSize);

        json_response([
            'items' => $items,
            'total' => $total,
            'page' => $page,
            'pageSize' => $pageSize,
            'courses' => $courses,
        ]);
    }

    // GET /api/admin/members/export
    if ($method === 'GET' && $path === '/admin/members/export') {
        $session = require_auth();
        require_role($session, ['admin']);

        $rows = $pdo->query(
            'SELECT m.*, u.email, u.account_status FROM members m JOIN users u ON u.id = m.user_id ORDER BY m.id ASC'
        )->fetchAll();

        $headers = [
            'Member ID',
            'Student / Registration ID',
            'First Name',
            'Middle Name',
            'Last Name',
            'Email Address',
            'Contact Number',
            'Course / Program',
            'Year Level',
            'Account Status',
            'Registered At',
        ];
        $lines = [implode(',', $headers)];
        foreach ($rows as $m) {
            $lines[] = implode(',', array_map('csv_escape', [
                $m['member_code'],
                $m['student_number'],
                $m['first_name'],
                $m['middle_name'] ?? '',
                $m['last_name'],
                $m['email'],
                $m['contact_number'],
                $m['course'] ?? '',
                $m['year_level'] ?? '',
                $m['account_status'],
                substr((string) $m['created_at'], 0, 10),
            ]));
        }

        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="library_members.csv"');
        echo implode("\n", $lines);
        exit;
    }

    // GET /api/admin/members/{id}
    if ($method === 'GET' && preg_match('#^/admin/members/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_role($session, ['admin']);
        $id = (int) $m[1];

        $stmt = $pdo->prepare(
            'SELECT m.*, u.email, u.account_status, u.last_login_at
             FROM members m JOIN users u ON u.id = m.user_id WHERE m.id = ? LIMIT 1'
        );
        $stmt->execute([$id]);
        $mem = $stmt->fetch();
        if (!$mem) {
            json_error('Member not found.', 404);
        }

        $lStmt = $pdo->prepare(
            'SELECT l.*, bc.accession_number, b.title AS book_title, b.isbn
             FROM loans l
             JOIN book_copies bc ON bc.id = l.copy_id
             JOIN books b ON b.id = bc.book_id
             WHERE l.member_id = ?
             ORDER BY l.issued_at DESC'
        );
        $lStmt->execute([$id]);
        $loans = array_map(fn($l) => [
            'id' => (int) $l['id'],
            'transactionCode' => (string) $l['transaction_code'],
            'copyId' => (int) $l['copy_id'],
            'memberId' => (int) $l['member_id'],
            'borrowRequestId' => $l['borrow_request_id'] !== null ? (int) $l['borrow_request_id'] : null,
            'issuedBy' => (int) $l['issued_by'],
            'issuedAt' => to_iso($l['issued_at']),
            'dueAt' => to_iso($l['due_at']),
            'returnedAt' => to_iso($l['returned_at']),
            'receivedBy' => $l['received_by'] !== null ? (int) $l['received_by'] : null,
            'returnCondition' => $l['return_condition'],
            'renewalCount' => (int) $l['renewal_count'],
            'status' => (string) $l['status'],
            'notes' => $l['notes'],
            'accessionNumber' => (string) $l['accession_number'],
            'bookTitle' => (string) $l['book_title'],
            'isbn' => (string) $l['isbn'],
        ], $lStmt->fetchAll());

        $rStmt = $pdo->prepare(
            'SELECT r.*, b.title AS book_title FROM reservations r JOIN books b ON b.id = r.book_id WHERE r.member_id = ? ORDER BY r.reserved_at DESC'
        );
        $rStmt->execute([$id]);
        $reservations = array_map(fn($r) => [
            'id' => (int) $r['id'],
            'memberId' => (int) $r['member_id'],
            'bookId' => (int) $r['book_id'],
            'assignedCopyId' => $r['assigned_copy_id'] !== null ? (int) $r['assigned_copy_id'] : null,
            'queuePosition' => (int) $r['queue_position'],
            'status' => (string) $r['status'],
            'reservedAt' => to_iso($r['reserved_at']),
            'expiresAt' => to_iso($r['expires_at']),
            'fulfilledAt' => to_iso($r['fulfilled_at']),
            'bookTitle' => (string) $r['book_title'],
        ], $rStmt->fetchAll());

        $aStmt = $pdo->prepare('SELECT * FROM appointments WHERE member_id = ? ORDER BY appointment_start DESC');
        $aStmt->execute([$id]);
        $appointments = array_map(fn($a) => [
            'id' => (int) $a['id'],
            'memberId' => (int) $a['member_id'],
            'purpose' => (string) $a['purpose'],
            'appointmentStart' => to_iso($a['appointment_start']),
            'appointmentEnd' => to_iso($a['appointment_end']),
            'status' => (string) $a['status'],
            'studentNote' => $a['student_note'],
            'reviewedBy' => $a['reviewed_by'] !== null ? (int) $a['reviewed_by'] : null,
            'staffNote' => $a['staff_note'],
            'createdAt' => to_iso($a['created_at']),
            'updatedAt' => to_iso($a['updated_at']),
        ], $aStmt->fetchAll());

        $fStmt = $pdo->prepare('SELECT * FROM fines WHERE member_id = ? ORDER BY created_at DESC');
        $fStmt->execute([$id]);
        $fines = array_map(fn($f) => [
            'id' => (int) $f['id'],
            'loanId' => $f['loan_id'] !== null ? (int) $f['loan_id'] : null,
            'memberId' => (int) $f['member_id'],
            'fineType' => (string) $f['fine_type'],
            'amount' => to_currency($f['amount']),
            'amountPaid' => to_currency($f['amount_paid']),
            'balance' => to_currency($f['balance']),
            'status' => (string) $f['status'],
            'reason' => (string) $f['reason'],
            'adjustedBy' => $f['adjusted_by'] !== null ? (int) $f['adjusted_by'] : null,
            'adjustedAt' => to_iso($f['adjusted_at']),
            'createdAt' => to_iso($f['created_at']),
        ], $fStmt->fetchAll());

        json_response([
            'member' => [
                'id' => (int) $mem['id'],
                'userId' => (int) $mem['user_id'],
                'memberCode' => (string) $mem['member_code'],
                'studentNumber' => (string) $mem['student_number'],
                'firstName' => (string) $mem['first_name'],
                'middleName' => $mem['middle_name'],
                'lastName' => (string) $mem['last_name'],
                'contactNumber' => (string) $mem['contact_number'],
                'course' => (string) ($mem['course'] ?? ''),
                'yearLevel' => (string) ($mem['year_level'] ?? ''),
                'createdAt' => to_iso($mem['created_at']),
                'updatedAt' => to_iso($mem['updated_at']),
                'fullName' => get_member_display_name_row($mem),
                'email' => (string) $mem['email'],
                'accountStatus' => (string) $mem['account_status'],
                'lastLoginAt' => to_iso($mem['last_login_at']),
            ],
            'loans' => $loans,
            'reservations' => $reservations,
            'appointments' => $appointments,
            'fines' => $fines,
        ]);
    }

    // POST /api/admin/members
    if ($method === 'POST' && $path === '/admin/members') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();

        $cleanEmail = strtolower(trim((string) ($body['email'] ?? '')));
        $cleanStu = trim((string) ($body['studentNumber'] ?? ''));
        $cleanFirst = trim((string) ($body['firstName'] ?? ''));
        $cleanMiddle = trim((string) ($body['middleName'] ?? '')) ?: null;
        $cleanLast = trim((string) ($body['lastName'] ?? ''));
        $cleanPhone = trim((string) ($body['contactNumber'] ?? ''));
        $cleanCourse = trim((string) ($body['course'] ?? '')) ?: 'General Studies';
        $cleanYear = trim((string) ($body['yearLevel'] ?? '')) ?: '1st Year';
        $rawPass = (string) ($body['password'] ?? '');
        $reqStatus = (string) ($body['accountStatus'] ?? 'active');
        $validStatus = in_array($reqStatus, ['active', 'pending_approval', 'inactive', 'archived'], true) ? $reqStatus : 'active';

        if ($cleanEmail === '' || $cleanStu === '' || $cleanFirst === '' || $cleanLast === '' || $cleanPhone === '') {
            json_error('Student ID, first name, last name, email, and contact number are required.', 400);
        }
        if (strlen($rawPass) < 8) {
            json_error('Initial password must be at least 8 characters.', 400);
        }

        $pdo->beginTransaction();
        try {
            $dupE = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
            $dupE->execute([$cleanEmail]);
            if ($dupE->fetch()) {
                $pdo->rollBack();
                json_error('Email address is already in use.', 409);
            }
            $dupS = $pdo->prepare('SELECT id FROM members WHERE LOWER(student_number) = ? LIMIT 1');
            $dupS->execute([strtolower($cleanStu)]);
            if ($dupS->fetch()) {
                $pdo->rollBack();
                json_error('Student / Registration ID already exists.', 409);
            }

            $nowSql = now_utc_sql();
            $pdo->prepare(
                "INSERT INTO users (role, email, password_hash, account_status, created_at, updated_at)
                 VALUES ('borrower', ?, ?, ?, ?, ?)"
            )->execute([$cleanEmail, hash_password($rawPass), $validStatus, $nowSql, $nowSql]);
            $userId = (int) $pdo->lastInsertId();

            $nextNum = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM members')->fetchColumn();
            $tempCode = sprintf('MEM-2026-%03d', $nextNum);
            $pdo->prepare(
                'INSERT INTO members (user_id, member_code, student_number, first_name, middle_name, last_name, contact_number, course, year_level, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$userId, $tempCode, $cleanStu, $cleanFirst, $cleanMiddle, $cleanLast, $cleanPhone, $cleanCourse, $cleanYear, $nowSql, $nowSql]);
            $memberId = (int) $pdo->lastInsertId();
            $memberCode = sprintf('MEM-2026-%03d', $memberId);
            if ($memberCode !== $tempCode) {
                $pdo->prepare('UPDATE members SET member_code = ? WHERE id = ?')->execute([$memberCode, $memberId]);
            }

            append_audit_log($pdo, (int) $session['userId'], 'MEMBER_CREATED', 'member', $memberId, "Created member {$cleanFirst} {$cleanLast} ({$cleanStu})", get_client_ip());
            $pdo->commit();

            json_response([
                'member' => [
                    'id' => $memberId,
                    'userId' => $userId,
                    'memberCode' => $memberCode,
                    'studentNumber' => $cleanStu,
                    'firstName' => $cleanFirst,
                    'middleName' => $cleanMiddle,
                    'lastName' => $cleanLast,
                    'contactNumber' => $cleanPhone,
                    'course' => $cleanCourse,
                    'yearLevel' => $cleanYear,
                    'createdAt' => to_iso($nowSql),
                    'updatedAt' => to_iso($nowSql),
                ],
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    // PATCH /api/admin/members/{id}
    if ($method === 'PATCH' && preg_match('#^/admin/members/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $id = (int) $m[1];
        $body = json_body();
        if (array_key_exists('resetPassword', $body) || array_key_exists('password', $body)) {
            json_error('Account passwords can only be changed by the account holder.', 403);
        }

        $stmt = $pdo->prepare('SELECT * FROM members WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $member = $stmt->fetch();
        if (!$member) {
            json_error('Member not found.', 404);
        }
        $uStmt = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
        $uStmt->execute([(int) $member['user_id']]);
        $user = $uStmt->fetch();
        if (!$user) {
            json_error('User record not found.', 404);
        }

        if (!empty($body['email'])) {
            $cleanEmail = strtolower(trim((string) $body['email']));
            $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id <> ? LIMIT 1');
            $dup->execute([$cleanEmail, (int) $user['id']]);
            if ($dup->fetch()) {
                json_error('Email address already belongs to another user.', 409);
            }
            $user['email'] = $cleanEmail;
        }
        if (!empty($body['studentNumber'])) {
            $cleanSno = trim((string) $body['studentNumber']);
            $dup = $pdo->prepare('SELECT id FROM members WHERE LOWER(student_number) = ? AND id <> ? LIMIT 1');
            $dup->execute([strtolower($cleanSno), $id]);
            if ($dup->fetch()) {
                json_error('Student ID already belongs to another member.', 409);
            }
            $member['student_number'] = $cleanSno;
        }

        $nowSql = now_utc_sql();
        $firstName = !empty($body['firstName']) ? trim((string) $body['firstName']) : $member['first_name'];
        $middleName = array_key_exists('middleName', $body) ? (trim((string) ($body['middleName'] ?? '')) ?: null) : $member['middle_name'];
        $lastName = !empty($body['lastName']) ? trim((string) $body['lastName']) : $member['last_name'];
        $contactNumber = !empty($body['contactNumber']) ? trim((string) $body['contactNumber']) : $member['contact_number'];
        $course = array_key_exists('course', $body) ? trim((string) ($body['course'] ?? '')) : $member['course'];
        $yearLevel = array_key_exists('yearLevel', $body) ? trim((string) ($body['yearLevel'] ?? '')) : $member['year_level'];

        $accountStatus = $user['account_status'];
        if (!empty($body['accountStatus']) && in_array($body['accountStatus'], ['active', 'pending_approval', 'inactive', 'archived'], true)) {
            $accountStatus = (string) $body['accountStatus'];
        }

        $pdo->prepare(
            'UPDATE members SET student_number = ?, first_name = ?, middle_name = ?, last_name = ?, contact_number = ?, course = ?, year_level = ?, updated_at = ? WHERE id = ?'
        )->execute([$member['student_number'], $firstName, $middleName, $lastName, $contactNumber, $course, $yearLevel, $nowSql, $id]);

        $pdo->prepare(
            'UPDATE users SET email = ?, account_status = ?, updated_at = ? WHERE id = ?'
        )->execute([$user['email'], $accountStatus, $nowSql, (int) $user['id']]);

        append_audit_log($pdo, (int) $session['userId'], 'MEMBER_UPDATED', 'member', $id, "Updated member {$member['member_code']} (status: {$accountStatus})", get_client_ip());

        json_response([
            'member' => [
                'id' => $id,
                'userId' => (int) $user['id'],
                'memberCode' => (string) $member['member_code'],
                'studentNumber' => (string) $member['student_number'],
                'firstName' => $firstName,
                'middleName' => $middleName,
                'lastName' => $lastName,
                'contactNumber' => $contactNumber,
                'course' => (string) $course,
                'yearLevel' => (string) $yearLevel,
                'createdAt' => to_iso($member['created_at']),
                'updatedAt' => to_iso($nowSql),
            ],
        ]);
    }

    // POST /api/admin/members/import
    if ($method === 'POST' && $path === '/admin/members/import') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();
        $rows = isset($body['rows']) && is_array($body['rows']) ? $body['rows'] : [];
        if (count($rows) === 0) {
            json_error('No mapped member rows were submitted for import.', 400);
        }

        $imported = 0;
        $errors = [];
        $nowSql = now_utc_sql();
        foreach ($rows as $idx => $row) {
            $rowNum = $idx + 1;
            $studentNumber = trim((string) ($row['studentNumber'] ?? ''));
            $firstName = trim((string) ($row['firstName'] ?? ''));
            $lastName = trim((string) ($row['lastName'] ?? ''));
            $email = strtolower(trim((string) ($row['email'] ?? '')));
            $contactNumber = trim((string) ($row['contactNumber'] ?? '')) ?: 'N/A';
            $course = trim((string) ($row['course'] ?? '')) ?: 'General Studies';
            $yearLevel = trim((string) ($row['yearLevel'] ?? '')) ?: '1st Year';
            $middleName = trim((string) ($row['middleName'] ?? '')) ?: null;

            if ($studentNumber === '' || $firstName === '' || $lastName === '' || $email === '') {
                $errors[] = ['row' => $rowNum, 'reason' => 'Missing required Student ID, name, or email.'];
                continue;
            }
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = ['row' => $rowNum, 'reason' => "Invalid email format ({$email})."];
                continue;
            }
            $chkE = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
            $chkE->execute([$email]);
            if ($chkE->fetch()) {
                $errors[] = ['row' => $rowNum, 'reason' => "Duplicate email ({$email})."];
                continue;
            }
            $chkS = $pdo->prepare('SELECT id FROM members WHERE LOWER(student_number) = ? LIMIT 1');
            $chkS->execute([strtolower($studentNumber)]);
            if ($chkS->fetch()) {
                $errors[] = ['row' => $rowNum, 'reason' => "Duplicate Student ID ({$studentNumber})."];
                continue;
            }

            $passwordHash = hash_password(bin2hex(random_bytes(32)));
            $pdo->prepare(
                "INSERT INTO users (role, email, password_hash, account_status, created_at, updated_at)
                 VALUES ('borrower', ?, ?, 'active', ?, ?)"
            )->execute([$email, $passwordHash, $nowSql, $nowSql]);
            $uid = (int) $pdo->lastInsertId();

            $nextNum = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM members')->fetchColumn();
            $tempCode = sprintf('MEM-2026-%03d', $nextNum);
            $pdo->prepare(
                'INSERT INTO members (user_id, member_code, student_number, first_name, middle_name, last_name, contact_number, course, year_level, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$uid, $tempCode, $studentNumber, $firstName, $middleName, $lastName, $contactNumber, $course, $yearLevel, $nowSql, $nowSql]);
            $mid = (int) $pdo->lastInsertId();
            $pdo->prepare('UPDATE members SET member_code = ? WHERE id = ?')->execute([sprintf('MEM-2026-%03d', $mid), $mid]);
            $imported++;
        }

        $skipped = count($errors);
        append_audit_log($pdo, (int) $session['userId'], 'MEMBERS_CSV_IMPORTED', 'member', null, "Imported {$imported} members ({$skipped} rows skipped)", get_client_ip());

        json_response([
            'imported' => $imported,
            'skipped' => $skipped,
            'errors' => $errors,
        ]);
    }

    // GET /api/admin/librarians
    if ($method === 'GET' && $path === '/admin/librarians') {
        $session = require_auth();
        require_role($session, ['admin']);

        $rows = $pdo->query(
            "SELECT u.id AS user_id, u.role, u.email, u.account_status, u.last_login_at,
                    lp.staff_code, lp.first_name, lp.last_name, lp.contact_number, lp.department
             FROM users u
             LEFT JOIN librarian_profiles lp ON lp.user_id = u.id
             WHERE u.role = 'admin'
             ORDER BY u.id ASC"
        )->fetchAll();

        $list = array_map(fn($u) => [
            'userId' => (int) $u['user_id'],
            'role' => (string) $u['role'],
            'email' => (string) $u['email'],
            'accountStatus' => (string) $u['account_status'],
            'lastLoginAt' => to_iso($u['last_login_at']),
            'staffCode' => (string) ($u['staff_code'] ?: ('ADM-' . $u['user_id'])),
            'firstName' => (string) ($u['first_name'] ?? ''),
            'lastName' => (string) ($u['last_name'] ?? ''),
            'contactNumber' => (string) ($u['contact_number'] ?? ''),
            'department' => (string) ($u['department'] ?: 'Library Services'),
        ], $rows);

        json_response(['librarians' => $list]);
    }

    // POST /api/admin/librarians
    if ($method === 'POST' && $path === '/admin/librarians') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();

        $cleanEmail = strtolower(trim((string) ($body['email'] ?? '')));
        $cleanFirst = trim((string) ($body['firstName'] ?? ''));
        $cleanLast = trim((string) ($body['lastName'] ?? ''));
        $cleanPhone = trim((string) ($body['contactNumber'] ?? '')) ?: 'N/A';
        $cleanDept = trim((string) ($body['department'] ?? '')) ?: 'Library Administration';
        $rawPass = (string) ($body['password'] ?? '');

        if ($cleanEmail === '' || $cleanFirst === '' || $cleanLast === '' || strlen($rawPass) < 8) {
            json_error('Valid email, first/last name, and password (8+ chars) are required.', 400);
        }

        $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
        $dup->execute([$cleanEmail]);
        if ($dup->fetch()) {
            json_error('Email already exists.', 409);
        }

        $nowSql = now_utc_sql();
        $pdo->prepare(
            "INSERT INTO users (role, email, password_hash, account_status, created_at, updated_at)
             VALUES ('admin', ?, ?, 'active', ?, ?)"
        )->execute([$cleanEmail, hash_password($rawPass), $nowSql, $nowSql]);
        $userId = (int) $pdo->lastInsertId();

        $nextProf = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM librarian_profiles')->fetchColumn();
        $staffCode = 'ADM-' . (1000 + $nextProf);
        $pdo->prepare(
            'INSERT INTO librarian_profiles (user_id, staff_code, first_name, last_name, contact_number, department, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([$userId, $staffCode, $cleanFirst, $cleanLast, $cleanPhone, $cleanDept, $nowSql, $nowSql]);

        append_audit_log($pdo, (int) $session['userId'], 'ADMIN_ACCOUNT_CREATED', 'user', $userId, "Created admin account for {$cleanEmail}", get_client_ip());
        json_response(['ok' => true], 201);
    }

    // PATCH /api/admin/librarians/{userId}
    if ($method === 'PATCH' && preg_match('#^/admin/librarians/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $targetUserId = (int) $m[1];
        $body = json_body();
        $accountStatus = (string) ($body['accountStatus'] ?? '');

        if ($targetUserId === (int) $session['userId'] && $accountStatus === 'inactive') {
            json_error('You cannot deactivate your own active administrator session.', 400);
        }

        $uStmt = $pdo->prepare("SELECT id, email, account_status FROM users WHERE id = ? AND role = 'admin' LIMIT 1");
        $uStmt->execute([$targetUserId]);
        $u = $uStmt->fetch();
        if ($u && in_array($accountStatus, ['active', 'inactive'], true)) {
            $pdo->prepare('UPDATE users SET account_status = ?, updated_at = ? WHERE id = ?')
                ->execute([$accountStatus, now_utc_sql(), $targetUserId]);
            append_audit_log($pdo, (int) $session['userId'], 'ADMIN_ACCOUNT_UPDATED', 'user', $targetUserId, "Updated admin account ({$u['email']}): status={$accountStatus}", get_client_ip());
        }
        json_response(['ok' => true]);
    }

    // GET /api/categories
    if ($method === 'GET' && $path === '/categories') {
        require_auth();
        $rows = $pdo->query('SELECT * FROM categories ORDER BY id ASC')->fetchAll();
        $categories = array_map(fn($c) => [
            'id' => (int) $c['id'],
            'name' => (string) $c['name'],
            'description' => (string) ($c['description'] ?? ''),
            'createdAt' => to_iso($c['created_at']),
        ], $rows);
        json_response(['categories' => $categories]);
    }

    // POST /api/categories
    if ($method === 'POST' && $path === '/categories') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();
        $name = trim((string) ($body['name'] ?? ''));
        $description = trim((string) ($body['description'] ?? ''));
        if ($name === '') {
            json_error('Category name is required.', 400);
        }
        $dup = $pdo->prepare('SELECT id FROM categories WHERE LOWER(name) = ? LIMIT 1');
        $dup->execute([strtolower($name)]);
        if ($dup->fetch()) {
            json_error('A category with this name already exists.', 409);
        }
        $nowSql = now_utc_sql();
        $pdo->prepare('INSERT INTO categories (name, description, created_at) VALUES (?, ?, ?)')
            ->execute([$name, $description, $nowSql]);
        $id = (int) $pdo->lastInsertId();

        append_audit_log($pdo, (int) $session['userId'], 'CATEGORY_CREATED', 'category', $id, "Added category \"{$name}\"", get_client_ip());
        json_response([
            'category' => [
                'id' => $id,
                'name' => $name,
                'description' => $description,
                'createdAt' => to_iso($nowSql),
            ],
        ], 201);
    }

    // GET /api/books
    if ($method === 'GET' && $path === '/books') {
        $session = require_auth();
        $isAdmin = ($session['role'] ?? '') === 'admin';

        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $categoryId = !empty($_GET['categoryId']) ? (int) $_GET['categoryId'] : null;
        $availability = (string) ($_GET['availability'] ?? 'all');
        $recordStatus = (string) ($_GET['status'] ?? 'active');
        $sort = (string) ($_GET['sort'] ?? 'title');
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $pageSize = min(50, max(6, (int) ($_GET['pageSize'] ?? 12)));

        $sql = 'SELECT b.*, c.name AS category_name FROM books b LEFT JOIN categories c ON c.id = b.category_id';
        $params = [];
        if (!$isAdmin) {
            $sql .= " WHERE b.record_status = 'active'";
        } elseif ($recordStatus !== 'all') {
            $sql .= ' WHERE b.record_status = ?';
            $params[] = $recordStatus;
        }
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $books = enrich_books($pdo, $stmt->fetchAll(), $isAdmin);

        if ($q !== '') {
            $accStmt = $pdo->prepare('SELECT DISTINCT book_id FROM book_copies WHERE LOWER(accession_number) LIKE ?');
            $accStmt->execute(['%' . $q . '%']);
            $matchingBookIds = array_map('intval', $accStmt->fetchAll(PDO::FETCH_COLUMN));

            $books = array_values(array_filter($books, function ($b) use ($q, $matchingBookIds) {
                if (str_contains(strtolower($b['title']), $q)) return true;
                if ($b['subtitle'] && str_contains(strtolower($b['subtitle']), $q)) return true;
                if (str_contains(strtolower($b['isbn']), $q)) return true;
                if (str_contains(strtolower($b['categoryName']), $q)) return true;
                if (in_array($b['id'], $matchingBookIds, true)) return true;
                foreach ($b['authors'] as $a) {
                    if (str_contains(strtolower($a), $q)) return true;
                }
                return false;
            }));
        }
        if ($categoryId) {
            $books = array_values(array_filter($books, fn($b) => $b['categoryId'] === $categoryId));
        }
        if ($availability === 'available') {
            $books = array_values(array_filter($books, fn($b) => $b['availableCopies'] > 0));
        } elseif ($availability === 'unavailable') {
            $books = array_values(array_filter($books, fn($b) => $b['availableCopies'] === 0));
        }

        if ($sort === 'newest') {
            usort($books, fn($a, $b) => strcmp((string) $b['createdAt'], (string) $a['createdAt']));
        } elseif ($sort === 'year') {
            usort($books, fn($a, $b) => $b['publicationYear'] <=> $a['publicationYear']);
        } else {
            usort($books, fn($a, $b) => strcasecmp((string) $a['title'], (string) $b['title']));
        }

        $total = count($books);
        $items = array_slice($books, ($page - 1) * $pageSize, $pageSize);

        $catRows = $pdo->query('SELECT * FROM categories ORDER BY id ASC')->fetchAll();
        $categories = array_map(fn($c) => [
            'id' => (int) $c['id'],
            'name' => (string) $c['name'],
            'description' => (string) ($c['description'] ?? ''),
            'createdAt' => to_iso($c['created_at']),
        ], $catRows);

        json_response([
            'items' => $items,
            'total' => $total,
            'page' => $page,
            'pageSize' => $pageSize,
            'categories' => $categories,
        ]);
    }

    // GET /api/books/{id}
    if ($method === 'GET' && preg_match('#^/books/(\d+)$#', $path, $m)) {
        $session = require_auth();
        $isAdmin = ($session['role'] ?? '') === 'admin';
        $book = enrich_single_book($pdo, (int) $m[1], true);
        if (!$book || (!$isAdmin && $book['recordStatus'] !== 'active')) {
            json_error('Book not found.', 404);
        }
        json_response(['book' => $book]);
    }

    // POST /api/books
    if ($method === 'POST' && $path === '/books') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();

        $cleanIsbn = trim((string) ($body['isbn'] ?? ''));
        $cleanTitle = trim((string) ($body['title'] ?? ''));
        $rawAuthors = $body['authors'] ?? [];
        if (is_array($rawAuthors)) {
            $cleanAuthors = array_values(array_filter(array_map(fn($a) => trim((string) $a), $rawAuthors)));
        } else {
            $cleanAuthors = array_values(array_filter(array_map('trim', explode(',', (string) $rawAuthors))));
        }
        $cleanPublisher = trim((string) ($body['publisher'] ?? '')) ?: 'Independent Press';
        $yearNum = (int) ($body['publicationYear'] ?? date('Y'));
        if ($yearNum <= 0) $yearNum = (int) date('Y');
        $catIdNum = (int) ($body['categoryId'] ?? 0);
        $cleanShelf = trim((string) ($body['shelfLocation'] ?? '')) ?: 'Childrens Section - A A01';
        $copiesCount = min(25, max(1, (int) ($body['initialCopies'] ?? 1)));
        $coverAccent = trim((string) ($body['coverAccent'] ?? '')) ?: '#14263C';

        if ($cleanIsbn === '' || $cleanTitle === '' || count($cleanAuthors) === 0 || !$catIdNum) {
            json_error('ISBN, title, at least one author, and category are required.', 400);
        }

        $dup = $pdo->prepare('SELECT id FROM books WHERE LOWER(isbn) = ? LIMIT 1');
        $dup->execute([strtolower($cleanIsbn)]);
        if ($dup->fetch()) {
            json_error('A book with this ISBN already exists.', 409);
        }
        $catChk = $pdo->prepare('SELECT id FROM categories WHERE id = ? LIMIT 1');
        $catChk->execute([$catIdNum]);
        if (!$catChk->fetch()) {
            json_error('Selected category does not exist.', 400);
        }

        $pdo->beginTransaction();
        try {
            $nowSql = now_utc_sql();
            $pdo->prepare(
                "INSERT INTO books (isbn, title, subtitle, publisher, publication_year, edition, category_id, description, language, shelf_location, cover_image, cover_accent, record_status, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 'active', ?, ?)"
            )->execute([
                $cleanIsbn,
                $cleanTitle,
                trim((string) ($body['subtitle'] ?? '')) ?: null,
                $cleanPublisher,
                $yearNum,
                trim((string) ($body['edition'] ?? '')) ?: '1st Edition',
                $catIdNum,
                trim((string) ($body['description'] ?? '')),
                trim((string) ($body['language'] ?? '')) ?: 'English',
                $cleanShelf,
                $coverAccent,
                $nowSql,
                $nowSql,
            ]);
            $bookId = (int) $pdo->lastInsertId();

            $authIns = $pdo->prepare('INSERT INTO book_authors (book_id, author_name, author_order) VALUES (?, ?, ?)');
            foreach ($cleanAuthors as $i => $aName) {
                $authIns->execute([$bookId, $aName, $i + 1]);
            }

            for ($i = 0; $i < $copiesCount; $i++) {
                $nextCopy = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM book_copies')->fetchColumn();
                $tempAcc = 'ACC-' . (10000 + $nextCopy);
                $pdo->prepare(
                    "INSERT INTO book_copies (book_id, accession_number, shelf_location, copy_status, condition_status, notes, created_at, updated_at)
                     VALUES (?, ?, ?, 'available', 'excellent', NULL, ?, ?)"
                )->execute([$bookId, $tempAcc, $cleanShelf, $nowSql, $nowSql]);
                $cid = (int) $pdo->lastInsertId();
                $acc = 'ACC-' . (10000 + $cid);
                if ($acc !== $tempAcc) {
                    $pdo->prepare('UPDATE book_copies SET accession_number = ? WHERE id = ?')->execute([$acc, $cid]);
                }
            }

            append_audit_log($pdo, (int) $session['userId'], 'BOOK_CREATED', 'book', $bookId, "Catalogued \"{$cleanTitle}\" ({$cleanIsbn}) with {$copiesCount} copy/copies", get_client_ip());
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $book = enrich_single_book($pdo, $bookId, true);
        json_response(['book' => $book], 201);
    }

    // PATCH /api/books/{id}
    if ($method === 'PATCH' && preg_match('#^/books/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $id = (int) $m[1];
        $body = json_body();

        $bStmt = $pdo->prepare('SELECT * FROM books WHERE id = ? LIMIT 1');
        $bStmt->execute([$id]);
        $book = $bStmt->fetch();
        if (!$book) {
            json_error('Book not found.', 404);
        }

        $isbn = $book['isbn'];
        if (!empty($body['isbn'])) {
            $cleanIsbn = trim((string) $body['isbn']);
            $dup = $pdo->prepare('SELECT id FROM books WHERE LOWER(isbn) = ? AND id <> ? LIMIT 1');
            $dup->execute([strtolower($cleanIsbn), $id]);
            if ($dup->fetch()) {
                json_error('Another book already uses this ISBN.', 409);
            }
            $isbn = $cleanIsbn;
        }

        $title = !empty($body['title']) ? trim((string) $body['title']) : $book['title'];
        $subtitle = array_key_exists('subtitle', $body) ? (trim((string) ($body['subtitle'] ?? '')) ?: null) : $book['subtitle'];
        $publisher = !empty($body['publisher']) ? trim((string) $body['publisher']) : $book['publisher'];
        $pubYear = !empty($body['publicationYear']) ? (int) $body['publicationYear'] : (int) $book['publication_year'];
        $edition = array_key_exists('edition', $body) ? trim((string) ($body['edition'] ?? '')) : $book['edition'];
        $catId = !empty($body['categoryId']) ? (int) $body['categoryId'] : (int) $book['category_id'];
        $description = array_key_exists('description', $body) ? trim((string) ($body['description'] ?? '')) : $book['description'];
        $language = !empty($body['language']) ? trim((string) $body['language']) : $book['language'];
        $shelf = !empty($body['shelfLocation']) ? trim((string) $body['shelfLocation']) : $book['shelf_location'];
        $coverAccent = !empty($body['coverAccent']) ? trim((string) $body['coverAccent']) : ($book['cover_accent'] ?? '#14263C');
        $nowSql = now_utc_sql();

        $pdo->beginTransaction();
        try {
            $pdo->prepare(
                'UPDATE books SET isbn = ?, title = ?, subtitle = ?, publisher = ?, publication_year = ?, edition = ?, category_id = ?, description = ?, language = ?, shelf_location = ?, cover_accent = ?, updated_at = ? WHERE id = ?'
            )->execute([$isbn, $title, $subtitle, $publisher, $pubYear, $edition, $catId, $description, $language, $shelf, $coverAccent, $nowSql, $id]);

            if (array_key_exists('authors', $body)) {
                $rawAuthors = $body['authors'];
                $list = is_array($rawAuthors)
                    ? array_values(array_filter(array_map(fn($a) => trim((string) $a), $rawAuthors)))
                    : array_values(array_filter(array_map('trim', explode(',', (string) $rawAuthors))));
                if (count($list) > 0) {
                    $pdo->prepare('DELETE FROM book_authors WHERE book_id = ?')->execute([$id]);
                    $authIns = $pdo->prepare('INSERT INTO book_authors (book_id, author_name, author_order) VALUES (?, ?, ?)');
                    foreach ($list as $i => $aName) {
                        $authIns->execute([$id, $aName, $i + 1]);
                    }
                }
            }

            append_audit_log($pdo, (int) $session['userId'], 'BOOK_UPDATED', 'book', $id, "Updated bibliographic details for \"{$title}\"", get_client_ip());
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        json_response(['book' => enrich_single_book($pdo, $id, true)]);
    }

    // POST /api/books/{id}/archive
    if ($method === 'POST' && preg_match('#^/books/(\d+)/archive$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $id = (int) $m[1];
        $stmt = $pdo->prepare('SELECT title FROM books WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        if ($b = $stmt->fetch()) {
            $pdo->prepare("UPDATE books SET record_status = 'archived', updated_at = ? WHERE id = ?")
                ->execute([now_utc_sql(), $id]);
            append_audit_log($pdo, (int) $session['userId'], 'BOOK_ARCHIVED', 'book', $id, "Archived book \"{$b['title']}\" (historical transactions preserved)", get_client_ip());
        }
        json_response(['ok' => true]);
    }

    // POST /api/books/{id}/restore
    if ($method === 'POST' && preg_match('#^/books/(\d+)/restore$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $id = (int) $m[1];
        $stmt = $pdo->prepare('SELECT title FROM books WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        if ($b = $stmt->fetch()) {
            $pdo->prepare("UPDATE books SET record_status = 'active', updated_at = ? WHERE id = ?")
                ->execute([now_utc_sql(), $id]);
            append_audit_log($pdo, (int) $session['userId'], 'BOOK_RESTORED', 'book', $id, "Restored book \"{$b['title']}\" to active catalogue", get_client_ip());
        }
        json_response(['ok' => true]);
    }

    // POST /api/books/{id}/copies
    if ($method === 'POST' && preg_match('#^/books/(\d+)/copies$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $bookId = (int) $m[1];
        $body = json_body();

        $bStmt = $pdo->prepare('SELECT * FROM books WHERE id = ? LIMIT 1');
        $bStmt->execute([$bookId]);
        $book = $bStmt->fetch();
        if (!$book) {
            json_error('Book title not found.', 404);
        }

        $nextCopy = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM book_copies')->fetchColumn();
        $cleanAcc = trim((string) ($body['accessionNumber'] ?? '')) ?: ('ACC-' . (10000 + $nextCopy));
        $dup = $pdo->prepare('SELECT id FROM book_copies WHERE LOWER(accession_number) = ? LIMIT 1');
        $dup->execute([strtolower($cleanAcc)]);
        if ($dup->fetch()) {
            json_error('Accession number already exists.', 409);
        }

        $shelf = trim((string) ($body['shelfLocation'] ?? '')) ?: (string) $book['shelf_location'];
        $cond = (string) ($body['conditionStatus'] ?? 'good');
        if (!in_array($cond, ['excellent', 'good', 'fair', 'damaged', 'lost'], true)) {
            $cond = 'good';
        }
        $notes = trim((string) ($body['notes'] ?? '')) ?: null;
        $nowSql = now_utc_sql();

        $pdo->prepare(
            "INSERT INTO book_copies (book_id, accession_number, shelf_location, copy_status, condition_status, notes, created_at, updated_at)
             VALUES (?, ?, ?, 'available', ?, ?, ?, ?)"
        )->execute([$bookId, $cleanAcc, $shelf, $cond, $notes, $nowSql, $nowSql]);
        $copyId = (int) $pdo->lastInsertId();

        append_audit_log($pdo, (int) $session['userId'], 'BOOK_COPY_ADDED', 'book_copy', $copyId, "Added copy {$cleanAcc} to \"{$book['title']}\"", get_client_ip());

        $cStmt = $pdo->prepare('SELECT * FROM book_copies WHERE id = ? LIMIT 1');
        $cStmt->execute([$copyId]);
        json_response(['copy' => format_copy_row($cStmt->fetch())], 201);
    }

    // PATCH /api/books/copies/{copyId}
    if ($method === 'PATCH' && preg_match('#^/books/copies/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $copyId = (int) $m[1];
        $body = json_body();

        $cStmt = $pdo->prepare('SELECT * FROM book_copies WHERE id = ? LIMIT 1');
        $cStmt->execute([$copyId]);
        $copy = $cStmt->fetch();
        if (!$copy) {
            json_error('Book copy not found.', 404);
        }

        $reqStatus = $body['copyStatus'] ?? null;
        $openStmt = $pdo->prepare("SELECT id FROM loans WHERE copy_id = ? AND status IN ('checked_out', 'overdue') LIMIT 1");
        $openStmt->execute([$copyId]);
        if ($openStmt->fetch() && $reqStatus === 'available') {
            json_error('Cannot mark a checked-out copy as available until its active loan is returned.', 400);
        }

        $copyStatus = $copy['copy_status'];
        if (is_string($reqStatus) && in_array($reqStatus, ['available', 'borrowed', 'reserved', 'damaged', 'lost', 'maintenance'], true)) {
            $copyStatus = $reqStatus;
        }
        $condStatus = $copy['condition_status'];
        if (!empty($body['conditionStatus']) && in_array($body['conditionStatus'], ['excellent', 'good', 'fair', 'damaged', 'lost'], true)) {
            $condStatus = (string) $body['conditionStatus'];
        }
        $shelf = !empty($body['shelfLocation']) ? trim((string) $body['shelfLocation']) : $copy['shelf_location'];
        $notes = array_key_exists('notes', $body) ? (trim((string) ($body['notes'] ?? '')) ?: null) : $copy['notes'];
        $nowSql = now_utc_sql();

        $pdo->prepare(
            'UPDATE book_copies SET copy_status = ?, condition_status = ?, shelf_location = ?, notes = ?, updated_at = ? WHERE id = ?'
        )->execute([$copyStatus, $condStatus, $shelf, $notes, $nowSql, $copyId]);

        append_audit_log($pdo, (int) $session['userId'], 'BOOK_COPY_UPDATED', 'book_copy', $copyId, "Updated {$copy['accession_number']}: status={$copyStatus}, condition={$condStatus}", get_client_ip());

        $cStmt->execute([$copyId]);
        json_response(['copy' => format_copy_row($cStmt->fetch())]);
    }

    // POST /api/books/{id}/cover
    if ($method === 'POST' && preg_match('#^/books/(\d+)/cover$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $id = (int) $m[1];
        $body = json_body();
        $dataUrl = (string) ($body['dataUrl'] ?? '');

        if (!preg_match('#^data:image/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$#', $dataUrl, $match)) {
            json_error('Cover must be a valid PNG, JPEG, or WebP image.', 400);
        }

        $binary = base64_decode($match[2], true);
        if ($binary === false || strlen($binary) === 0) {
            json_error('Cover image data could not be decoded.', 400);
        }
        if (strlen($binary) > 2 * 1024 * 1024) {
            json_error('Cover image exceeds the 2 MB maximum file size.', 400);
        }

        // Magic byte verification
        $isPng = substr($binary, 0, 4) === "\x89PNG";
        $isJpg = strlen($binary) >= 3 && ord($binary[0]) === 0xff && ord($binary[1]) === 0xd8 && ord($binary[2]) === 0xff;
        $isWebp = strlen($binary) >= 12 && substr($binary, 0, 4) === 'RIFF' && substr($binary, 8, 4) === 'WEBP';

        if (!$isPng && !$isJpg && !$isWebp) {
            json_error('Uploaded file failed server image signature validation.', 400);
        }

        $ext = $isPng ? 'png' : ($isWebp ? 'webp' : 'jpg');
        $filename = sprintf('cover_%d_%s.%s', $id, bin2hex(random_bytes(16)), $ext);

        if (!is_dir(UPLOADS_DIR) && !mkdir(UPLOADS_DIR, 0755, true) && !is_dir(UPLOADS_DIR)) {
            json_error('Unable to initialize uploads directory.', 500);
        }

        $dest = UPLOADS_DIR . DIRECTORY_SEPARATOR . $filename;
        if (file_put_contents($dest, $binary) === false) {
            json_error('Unable to save uploaded cover image.', 500);
        }

        $storedCoverUrl = '/uploads/' . $filename;
        $bStmt = $pdo->prepare('SELECT title FROM books WHERE id = ? LIMIT 1');
        $bStmt->execute([$id]);
        if ($book = $bStmt->fetch()) {
            $pdo->prepare('UPDATE books SET cover_image = ?, updated_at = ? WHERE id = ?')
                ->execute([$storedCoverUrl, now_utc_sql(), $id]);
            append_audit_log(
                $pdo,
                (int) $session['userId'],
                'BOOK_COVER_UPLOADED',
                'book',
                $id,
                sprintf('Uploaded validated cover image (%s) for "%s"', strtoupper($ext), $book['title']),
                get_client_ip()
            );
        }

        $responseUrl = APP_BASE_PATH !== '' ? (APP_BASE_PATH . $storedCoverUrl) : $storedCoverUrl;
        json_response(['coverImage' => $responseUrl]);
    }

    return false;
}
