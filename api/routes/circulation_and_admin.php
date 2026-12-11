<?php
declare(strict_types=1);

function get_borrower_member(PDO $pdo, int $userId): ?array {
    $stmt = $pdo->prepare('SELECT * FROM members WHERE user_id = ? LIMIT 1');
    $stmt->execute([$userId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function format_loan_row(array $l): array {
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
    ];
}

function format_reservation_row(array $r): array {
    return [
        'id' => (int) $r['id'],
        'memberId' => (int) $r['member_id'],
        'bookId' => (int) $r['book_id'],
        'assignedCopyId' => $r['assigned_copy_id'] !== null ? (int) $r['assigned_copy_id'] : null,
        'queuePosition' => ($r['status'] ?? '') === 'ready_for_pickup' ? 0 : (int) $r['queue_position'],
        'status' => (string) $r['status'],
        'reservedAt' => to_iso($r['reserved_at']),
        'expiresAt' => to_iso($r['expires_at']),
        'fulfilledAt' => to_iso($r['fulfilled_at']),
    ];
}

function format_appointment_row(array $a): array {
    return [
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
    ];
}

function format_fine_row(array $f): array {
    return [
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
    ];
}

function format_payment_row(array $p): array {
    return [
        'id' => (int) $p['id'],
        'receiptNumber' => (string) $p['receipt_number'],
        'fineId' => (int) $p['fine_id'],
        'amount' => to_currency($p['amount']),
        'paymentMethod' => (string) $p['payment_method'],
        'referenceNumber' => $p['reference_number'],
        'recordedBy' => (int) $p['recorded_by'],
        'paymentStatus' => (string) $p['payment_status'],
        'paidAt' => to_iso($p['paid_at']),
        'notes' => $p['notes'],
    ];
}

function build_report_data(PDO $pdo, string $type, string $fromStr, string $toStr, string $statusFilter): array {
    if (!in_array($type, ['books', 'users', 'transactions'], true)) {
        json_error('Unsupported report type.', 404);
    }

    $fromSql = $fromStr . ' 00:00:00';
    $toSql = $toStr . ' 23:59:59';

    $title = 'Library Report';
    $columns = [];
    $rows = [];
    $summary = [];

    switch ($type) {
        case 'books': {
            $title = 'Books Report';
            $columns = [
                'ISBN', 'Title', 'Subtitle', 'Authors', 'Category', 'Publisher',
                'Publication Year', 'Edition', 'Language', 'Shelf Location', 'Description',
                'Record Status', 'Total Copies', 'Available Copies', 'Borrowed Copies',
                'Reserved Copies', 'Damaged Copies', 'Lost Copies', 'Maintenance Copies',
                'Excellent Condition Copies', 'Good Condition Copies', 'Fair Condition Copies',
                'Damaged Condition Copies', 'Lost Condition Copies',
                'Created', 'Updated',
            ];
            $raw = $pdo->query(
                "SELECT b.isbn, b.title, b.subtitle, COALESCE(author_list.authors, '') AS authors,
                        COALESCE(c.name, '') AS category_name, b.publisher, b.publication_year,
                        COALESCE(b.edition, '') AS edition, b.language, b.shelf_location, b.description,
                        b.record_status, b.created_at, b.updated_at,
                        COALESCE(copy_totals.total_copies, 0) AS total_copies,
                        COALESCE(copy_totals.available_copies, 0) AS available_copies,
                        COALESCE(copy_totals.borrowed_copies, 0) AS borrowed_copies,
                        COALESCE(copy_totals.reserved_copies, 0) AS reserved_copies,
                        COALESCE(copy_totals.damaged_copies, 0) AS damaged_copies,
                        COALESCE(copy_totals.lost_copies, 0) AS lost_copies,
                        COALESCE(copy_totals.maintenance_copies, 0) AS maintenance_copies,
                        COALESCE(copy_totals.excellent_copies, 0) AS excellent_copies,
                        COALESCE(copy_totals.good_copies, 0) AS good_copies,
                        COALESCE(copy_totals.fair_copies, 0) AS fair_copies,
                        COALESCE(copy_totals.damaged_condition_copies, 0) AS damaged_condition_copies,
                        COALESCE(copy_totals.lost_condition_copies, 0) AS lost_condition_copies
                 FROM books b
                 LEFT JOIN categories c ON c.id = b.category_id
                 LEFT JOIN (
                    SELECT book_id,
                           COUNT(*) AS total_copies,
                           SUM(copy_status = 'available') AS available_copies,
                           SUM(copy_status = 'borrowed') AS borrowed_copies,
                           SUM(copy_status = 'reserved') AS reserved_copies,
                           SUM(copy_status = 'damaged') AS damaged_copies,
                           SUM(copy_status = 'lost') AS lost_copies,
                           SUM(copy_status = 'maintenance') AS maintenance_copies,
                           SUM(condition_status = 'excellent') AS excellent_copies,
                           SUM(condition_status = 'good') AS good_copies,
                           SUM(condition_status = 'fair') AS fair_copies,
                           SUM(condition_status = 'damaged') AS damaged_condition_copies,
                           SUM(condition_status = 'lost') AS lost_condition_copies
                    FROM book_copies
                    GROUP BY book_id
                 ) copy_totals ON copy_totals.book_id = b.id
                 LEFT JOIN (
                    SELECT book_id, GROUP_CONCAT(author_name ORDER BY author_order SEPARATOR ', ') AS authors
                    FROM book_authors
                    GROUP BY book_id
                 ) author_list ON author_list.book_id = b.id
                 ORDER BY b.title ASC, b.isbn ASC"
            )->fetchAll();
            $copyStatusColumns = [
                'available' => ['Available Copies'],
                'borrowed' => ['Borrowed Copies'],
                'reserved' => ['Reserved Copies'],
                'damaged' => ['Damaged Copies', 'Damaged Condition Copies'],
                'lost' => ['Lost Copies', 'Lost Condition Copies'],
                'maintenance' => ['Maintenance Copies'],
            ];
            foreach ($raw as $r) {
                $row = [
                    'ISBN' => (string) $r['isbn'],
                    'Title' => (string) $r['title'],
                    'Subtitle' => (string) ($r['subtitle'] ?? ''),
                    'Authors' => (string) $r['authors'],
                    'Category' => (string) $r['category_name'],
                    'Publisher' => (string) $r['publisher'],
                    'Publication Year' => (int) $r['publication_year'],
                    'Edition' => (string) $r['edition'],
                    'Language' => (string) $r['language'],
                    'Shelf Location' => (string) $r['shelf_location'],
                    'Description' => (string) ($r['description'] ?? ''),
                    'Record Status' => (string) $r['record_status'],
                    'Total Copies' => (int) $r['total_copies'],
                    'Available Copies' => (int) $r['available_copies'],
                    'Borrowed Copies' => (int) $r['borrowed_copies'],
                    'Reserved Copies' => (int) $r['reserved_copies'],
                    'Damaged Copies' => (int) $r['damaged_copies'],
                    'Lost Copies' => (int) $r['lost_copies'],
                    'Maintenance Copies' => (int) $r['maintenance_copies'],
                    'Excellent Condition Copies' => (int) $r['excellent_copies'],
                    'Good Condition Copies' => (int) $r['good_copies'],
                    'Fair Condition Copies' => (int) $r['fair_copies'],
                    'Damaged Condition Copies' => (int) $r['damaged_condition_copies'],
                    'Lost Condition Copies' => (int) $r['lost_condition_copies'],
                    'Created' => substr((string) $r['created_at'], 0, 10),
                    'Updated' => substr((string) $r['updated_at'], 0, 10),
                ];
                $copyStatusColumn = $copyStatusColumns[$statusFilter] ?? null;
                $hasMatchingCopyStatus = $copyStatusColumn !== null
                    && count(array_filter($copyStatusColumn, fn($column) => $row[$column] > 0)) > 0;
                if (
                    $statusFilter === 'all'
                    || $row['Record Status'] === $statusFilter
                    || $hasMatchingCopyStatus
                ) {
                    $rows[] = $row;
                }
            }
            $totalCopies = array_sum(array_column($rows, 'Total Copies'));
            $availableCopies = array_sum(array_column($rows, 'Available Copies'));
            $borrowedCopies = array_sum(array_column($rows, 'Borrowed Copies'));
            $reservedCopies = array_sum(array_column($rows, 'Reserved Copies'));
            $summary = [
                ['label' => 'Book Titles Shown', 'value' => count($rows)],
                ['label' => 'Total Copies', 'value' => $totalCopies],
                ['label' => 'Available Copies', 'value' => $availableCopies],
                ['label' => 'Borrowed Copies', 'value' => $borrowedCopies],
                ['label' => 'Reserved Copies', 'value' => $reservedCopies],
            ];
            break;
        }
        case 'members': {
            $title = 'Member Registration & Status Report';
            $columns = ['Member ID', 'Student ID', 'Full Name', 'Email', 'Course', 'Year', 'Status', 'Registered'];
            $stmt = $pdo->prepare(
                'SELECT m.*, u.email, u.account_status FROM members m JOIN users u ON u.id = m.user_id WHERE m.created_at BETWEEN ? AND ? ORDER BY m.id ASC'
            );
            $stmt->execute([$fromSql, $toSql]);
            foreach ($stmt->fetchAll() as $m) {
                $row = [
                    'Member ID' => (string) $m['member_code'],
                    'Student ID' => (string) $m['student_number'],
                    'Full Name' => get_member_display_name_row($m),
                    'Email' => (string) $m['email'],
                    'Course' => (string) ($m['course'] ?? ''),
                    'Year' => (string) ($m['year_level'] ?? ''),
                    'Status' => (string) $m['account_status'],
                    'Registered' => substr((string) $m['created_at'], 0, 10),
                ];
                if ($statusFilter === 'all' || $row['Status'] === $statusFilter) {
                    $rows[] = $row;
                }
            }
            $summary = [
                ['label' => 'Members in Period', 'value' => count($rows)],
                ['label' => 'Active', 'value' => count(array_filter($rows, fn($r) => $r['Status'] === 'active'))],
                ['label' => 'Inactive / Pending', 'value' => count(array_filter($rows, fn($r) => $r['Status'] !== 'active'))],
            ];
            break;
        }
        case 'users': {
            $title = 'Users Report';
            $columns = [
                'User ID', 'Name', 'Role', 'Email', 'Student ID', 'Contact Number',
                'Course / Department', 'Year', 'Account Status', 'Registered',
                'Total Loans', 'Current Loans', 'Overdue Loans', 'Outstanding Fine Balance',
                'Transaction ID', 'Book Borrowed', 'Accession #', 'Issued', 'Due',
                'Returned', 'Loan Status', 'Renewals', 'Return Condition',
            ];
            $stmt = $pdo->prepare(
                "SELECT u.id, u.role, u.email, u.account_status, u.created_at,
                        CASE
                            WHEN m.user_id IS NOT NULL THEN CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name)
                            WHEN lp.user_id IS NOT NULL THEN CONCAT_WS(' ', lp.first_name, lp.last_name)
                            ELSE ''
                        END AS full_name,
                        COALESCE(m.student_number, '') AS student_number,
                        COALESCE(m.contact_number, lp.contact_number, '') AS contact_number,
                        COALESCE(m.course, lp.department, '') AS affiliation,
                        COALESCE(m.year_level, '') AS year_level,
                        l.transaction_code, b.title AS book_title, bc.accession_number,
                        l.issued_at, l.due_at, l.returned_at, l.status AS loan_status,
                        l.renewal_count, l.return_condition,
                        (SELECT COUNT(*) FROM loans all_loans WHERE all_loans.member_id = m.id) AS total_loans,
                        (SELECT COUNT(*) FROM loans current_loans
                         WHERE current_loans.member_id = m.id AND current_loans.status IN ('checked_out', 'overdue')) AS current_loans,
                        (SELECT COUNT(*) FROM loans overdue_loans
                         WHERE overdue_loans.member_id = m.id AND overdue_loans.status = 'overdue') AS overdue_loans,
                        (SELECT COALESCE(SUM(f.balance), 0) FROM fines f
                         WHERE f.member_id = m.id AND f.status NOT IN ('paid', 'waived')) AS outstanding_fines
                 FROM users u
                 LEFT JOIN members m ON m.user_id = u.id
                 LEFT JOIN librarian_profiles lp ON lp.user_id = u.id
                 LEFT JOIN loans l ON l.member_id = m.id AND l.issued_at BETWEEN ? AND ?
                 LEFT JOIN book_copies bc ON bc.id = l.copy_id
                 LEFT JOIN books b ON b.id = bc.book_id
                 ORDER BY u.id ASC, l.issued_at DESC, l.id DESC"
            );
            $stmt->execute([$fromSql, $toSql]);
            $uniqueUsers = [];
            foreach ($stmt->fetchAll() as $user) {
                $row = [
                    'User ID' => (string) $user['id'],
                    'Name' => (string) $user['full_name'],
                    'Role' => (string) $user['role'],
                    'Email' => (string) $user['email'],
                    'Student ID' => (string) $user['student_number'],
                    'Contact Number' => (string) $user['contact_number'],
                    'Course / Department' => (string) $user['affiliation'],
                    'Year' => (string) $user['year_level'],
                    'Account Status' => (string) $user['account_status'],
                    'Registered' => substr((string) $user['created_at'], 0, 10),
                    'Total Loans' => (int) $user['total_loans'],
                    'Current Loans' => (int) $user['current_loans'],
                    'Overdue Loans' => (int) $user['overdue_loans'],
                    'Outstanding Fine Balance' => sprintf('₱%.2f', (float) $user['outstanding_fines']),
                    'Transaction ID' => $user['transaction_code'] !== null ? (string) $user['transaction_code'] : '—',
                    'Book Borrowed' => $user['book_title'] !== null ? (string) $user['book_title'] : '—',
                    'Accession #' => $user['accession_number'] !== null ? (string) $user['accession_number'] : '—',
                    'Issued' => $user['issued_at'] !== null ? substr((string) $user['issued_at'], 0, 10) : '—',
                    'Due' => $user['due_at'] !== null ? substr((string) $user['due_at'], 0, 10) : '—',
                    'Returned' => $user['returned_at'] !== null ? substr((string) $user['returned_at'], 0, 10) : '—',
                    'Loan Status' => $user['loan_status'] !== null ? (string) $user['loan_status'] : '—',
                    'Renewals' => $user['renewal_count'] !== null ? (int) $user['renewal_count'] : '—',
                    'Return Condition' => $user['return_condition'] !== null ? (string) $user['return_condition'] : '—',
                ];
                if ($statusFilter === 'all' || $row['Account Status'] === $statusFilter) {
                    $rows[] = $row;
                    $uniqueUsers[$row['User ID']] = [
                        'Role' => $row['Role'],
                        'Account Status' => $row['Account Status'],
                        'Total Loans' => (int) $user['total_loans'],
                        'Current Loans' => (int) $user['current_loans'],
                        'Overdue Loans' => (int) $user['overdue_loans'],
                        'Outstanding Fine Balance' => (float) $user['outstanding_fines'],
                    ];
                }
            }
            $summary = [
                ['label' => 'Users Shown', 'value' => count($uniqueUsers)],
                ['label' => 'Borrowers', 'value' => count(array_filter($uniqueUsers, fn($r) => $r['Role'] === 'borrower'))],
                ['label' => 'Administrators', 'value' => count(array_filter($uniqueUsers, fn($r) => $r['Role'] === 'admin'))],
                ['label' => 'Active Users', 'value' => count(array_filter($uniqueUsers, fn($r) => $r['Account Status'] === 'active'))],
                ['label' => 'Loans in Period', 'value' => count(array_filter($rows, fn($r) => $r['Transaction ID'] !== '—'))],
                ['label' => 'Current Loans', 'value' => array_sum(array_column($uniqueUsers, 'Current Loans'))],
                ['label' => 'Overdue Loans', 'value' => array_sum(array_column($uniqueUsers, 'Overdue Loans'))],
                ['label' => 'Outstanding Fines', 'value' => sprintf('₱%.2f', array_sum(array_column($uniqueUsers, 'Outstanding Fine Balance')))],
            ];
            break;
        }
        case 'transactions': {
            $title = 'Library Transaction Report';
            $columns = [
                'Activity ID', 'Date', 'Activity Type', 'User', 'Email', 'Student ID',
                'Book', 'Accession #', 'Status', 'Details', 'Amount',
            ];
            $activityQueries = [
                <<<'SQL'
SELECT CONCAT('LOAN-', l.transaction_code) AS activity_id, l.issued_at AS activity_date,
       'Book Checkout' AS activity_type, CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name) AS user_name,
       u.email, m.student_number, b.title AS book_title, bc.accession_number,
       l.status AS status,
       CONCAT('Due: ', l.due_at, '; Renewals: ', l.renewal_count) AS details,
       NULL AS amount
FROM loans l
JOIN members m ON m.id = l.member_id
JOIN users u ON u.id = m.user_id
JOIN book_copies bc ON bc.id = l.copy_id
JOIN books b ON b.id = bc.book_id
WHERE l.issued_at BETWEEN ? AND ?
SQL,
                <<<'SQL'
SELECT CONCAT('RETURN-', l.transaction_code), l.returned_at,
       'Book Return', CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name),
       u.email, m.student_number, b.title, bc.accession_number,
       l.status,
       CONCAT('Return condition: ', COALESCE(l.return_condition, 'Not recorded')),
       NULL
FROM loans l
JOIN members m ON m.id = l.member_id
JOIN users u ON u.id = m.user_id
JOIN book_copies bc ON bc.id = l.copy_id
JOIN books b ON b.id = bc.book_id
WHERE l.returned_at IS NOT NULL AND l.returned_at BETWEEN ? AND ?
SQL,
                <<<'SQL'
SELECT CONCAT('BR-', br.id), br.requested_at,
       'Borrow Request', CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name),
       u.email, m.student_number, b.title, bc.accession_number,
       br.status,
       CONCAT('Decision note: ', COALESCE(br.decision_note, '—')),
       NULL
FROM borrow_requests br
JOIN members m ON m.id = br.member_id
JOIN users u ON u.id = m.user_id
JOIN books b ON b.id = br.book_id
LEFT JOIN book_copies bc ON bc.id = br.held_copy_id
WHERE br.requested_at BETWEEN ? AND ?
SQL,
                <<<'SQL'
SELECT CONCAT('BR-DECISION-', br.id), br.decision_at,
       'Borrow Request Decision', CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name),
       u.email, m.student_number, b.title, bc.accession_number,
       br.status,
       CONCAT('Decision: ', br.status, '; Note: ', COALESCE(br.decision_note, '—')),
       NULL
FROM borrow_requests br
JOIN members m ON m.id = br.member_id
JOIN users u ON u.id = m.user_id
JOIN books b ON b.id = br.book_id
LEFT JOIN book_copies bc ON bc.id = br.held_copy_id
WHERE br.decision_at IS NOT NULL AND br.decision_at BETWEEN ? AND ?
SQL,
                <<<'SQL'
SELECT CONCAT('RES-', r.id), r.reserved_at,
       'Reservation', CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name),
       u.email, m.student_number, b.title, bc.accession_number,
       r.status,
       CONCAT('Queue position: ', r.queue_position, '; Expires: ', COALESCE(r.expires_at, '—')),
       NULL
FROM reservations r
JOIN members m ON m.id = r.member_id
JOIN users u ON u.id = m.user_id
JOIN books b ON b.id = r.book_id
LEFT JOIN book_copies bc ON bc.id = r.assigned_copy_id
WHERE r.reserved_at BETWEEN ? AND ?
SQL,
                <<<'SQL'
SELECT CONCAT('RES-FULFILLED-', r.id), r.fulfilled_at,
       'Reservation Fulfilled', CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name),
       u.email, m.student_number, b.title, bc.accession_number,
       r.status,
       CONCAT('Queue position: ', r.queue_position),
       NULL
FROM reservations r
JOIN members m ON m.id = r.member_id
JOIN users u ON u.id = m.user_id
JOIN books b ON b.id = r.book_id
LEFT JOIN book_copies bc ON bc.id = r.assigned_copy_id
WHERE r.fulfilled_at IS NOT NULL AND r.fulfilled_at BETWEEN ? AND ?
SQL,
                <<<'SQL'
SELECT CONCAT('APT-', a.id), a.created_at,
       'Appointment', CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name),
       u.email, m.student_number, '', '',
       a.status,
       CONCAT(a.purpose, '; Scheduled: ', a.appointment_start, '; Note: ', COALESCE(a.student_note, '—')),
       NULL
FROM appointments a
JOIN members m ON m.id = a.member_id
JOIN users u ON u.id = m.user_id
WHERE a.created_at BETWEEN ? AND ?
SQL,
                <<<'SQL'
SELECT CONCAT('FINE-', f.id), f.created_at,
       'Fine Assessment', CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name),
       u.email, m.student_number, b.title, bc.accession_number,
       f.status,
       CONCAT(f.fine_type, ': ', f.reason, '; Balance: ', f.balance),
       f.amount
FROM fines f
JOIN members m ON m.id = f.member_id
JOIN users u ON u.id = m.user_id
LEFT JOIN loans l ON l.id = f.loan_id
LEFT JOIN book_copies bc ON bc.id = l.copy_id
LEFT JOIN books b ON b.id = bc.book_id
WHERE f.created_at BETWEEN ? AND ?
SQL,
                <<<'SQL'
SELECT CONCAT('PAY-', p.id), p.paid_at,
       'Fine Payment', CONCAT_WS(' ', m.first_name, m.middle_name, m.last_name),
       u.email, m.student_number, b.title, bc.accession_number,
       p.payment_status,
       CONCAT(p.payment_method, '; Receipt: ', p.receipt_number, '; Reference: ', COALESCE(p.reference_number, '—')),
       p.amount
FROM payments p
JOIN fines f ON f.id = p.fine_id
JOIN members m ON m.id = f.member_id
JOIN users u ON u.id = m.user_id
LEFT JOIN loans l ON l.id = f.loan_id
LEFT JOIN book_copies bc ON bc.id = l.copy_id
LEFT JOIN books b ON b.id = bc.book_id
WHERE p.paid_at BETWEEN ? AND ?
SQL,
            ];
            $queryParams = [];
            for ($queryIndex = 0; $queryIndex < count($activityQueries); $queryIndex++) {
                $queryParams[] = $fromSql;
                $queryParams[] = $toSql;
            }
            $stmt = $pdo->prepare(implode("\nUNION ALL\n", $activityQueries) . "\nORDER BY activity_date DESC, activity_id DESC");
            $stmt->execute($queryParams);
            $eventCounts = [];
            $fineAssessed = 0.0;
            $paymentsRecorded = 0.0;
            foreach ($stmt->fetchAll() as $activity) {
                $row = [
                    'Activity ID' => (string) $activity['activity_id'],
                    'Date' => substr((string) $activity['activity_date'], 0, 19),
                    'Activity Type' => (string) $activity['activity_type'],
                    'User' => (string) $activity['user_name'],
                    'Email' => (string) $activity['email'],
                    'Student ID' => (string) $activity['student_number'],
                    'Book' => (string) ($activity['book_title'] ?? ''),
                    'Accession #' => (string) ($activity['accession_number'] ?? ''),
                    'Status' => (string) $activity['status'],
                    'Details' => (string) $activity['details'],
                    'Amount' => $activity['amount'] !== null ? sprintf('₱%.2f', (float) $activity['amount']) : '—',
                ];
                if ($statusFilter === 'all' || $row['Status'] === $statusFilter) {
                    $rows[] = $row;
                    $eventCounts[$row['Activity Type']] = ($eventCounts[$row['Activity Type']] ?? 0) + 1;
                    if ($row['Activity Type'] === 'Fine Assessment') {
                        $fineAssessed += (float) ($activity['amount'] ?? 0);
                    } elseif ($row['Activity Type'] === 'Fine Payment') {
                        $paymentsRecorded += (float) ($activity['amount'] ?? 0);
                    }
                }
            }
            $summary = [
                ['label' => 'Total Activities', 'value' => count($rows)],
                ['label' => 'Book Checkouts', 'value' => $eventCounts['Book Checkout'] ?? 0],
                ['label' => 'Book Returns', 'value' => $eventCounts['Book Return'] ?? 0],
                ['label' => 'Borrow Requests', 'value' => ($eventCounts['Borrow Request'] ?? 0) + ($eventCounts['Borrow Request Decision'] ?? 0)],
                ['label' => 'Reservations', 'value' => ($eventCounts['Reservation'] ?? 0) + ($eventCounts['Reservation Fulfilled'] ?? 0)],
                ['label' => 'Appointments', 'value' => $eventCounts['Appointment'] ?? 0],
                ['label' => 'Fine Assessments', 'value' => sprintf('₱%.2f', to_currency($fineAssessed))],
                ['label' => 'Payments Recorded', 'value' => sprintf('₱%.2f', to_currency($paymentsRecorded))],
            ];
            break;
        }
        case 'overdue': {
            $title = 'Overdue Loans Report';
            $columns = ['Transaction ID', 'Member ID', 'Member', 'Book Title', 'ISBN', 'Due Date', 'Fine Balance'];
            $raw = $pdo->query(
                "SELECT l.transaction_code, l.due_at, m.member_code, m.first_name, m.middle_name, m.last_name,
                        b.title AS book_title, b.isbn,
                        (SELECT f.balance FROM fines f WHERE f.loan_id = l.id LIMIT 1) AS fine_balance
                 FROM loans l
                 JOIN members m ON m.id = l.member_id
                 JOIN book_copies bc ON bc.id = l.copy_id
                 JOIN books b ON b.id = bc.book_id
                 WHERE l.status = 'overdue'
                 ORDER BY l.due_at ASC"
            )->fetchAll();
            foreach ($raw as $r) {
                $rows[] = [
                    'Transaction ID' => (string) $r['transaction_code'],
                    'Member ID' => (string) $r['member_code'],
                    'Member' => get_member_display_name_row($r),
                    'Book Title' => (string) $r['book_title'],
                    'ISBN' => (string) $r['isbn'],
                    'Due Date' => substr((string) $r['due_at'], 0, 10),
                    'Fine Balance' => sprintf('₱%.2f', (float) ($r['fine_balance'] ?? 0)),
                ];
            }
            $summary = [['label' => 'Active Overdue Loans', 'value' => count($rows)]];
            break;
        }
        case 'top-books': {
            $title = 'Most Borrowed Books Report';
            $columns = ['ISBN', 'Title', 'Authors', 'Category', 'Borrow Count', 'Total Copies', 'Available'];
            $cStmt = $pdo->prepare(
                'SELECT bc.book_id, COUNT(*) AS cnt FROM loans l JOIN book_copies bc ON bc.id = l.copy_id WHERE l.issued_at BETWEEN ? AND ? GROUP BY bc.book_id'
            );
            $cStmt->execute([$fromSql, $toSql]);
            $counts = [];
            foreach ($cStmt->fetchAll() as $cr) {
                $counts[(int) $cr['book_id']] = (int) $cr['cnt'];
            }
            $bookRows = $pdo->query('SELECT b.*, c.name AS category_name FROM books b LEFT JOIN categories c ON c.id = b.category_id')->fetchAll();
            foreach (enrich_books($pdo, $bookRows, false) as $b) {
                $rows[] = [
                    'ISBN' => $b['isbn'],
                    'Title' => $b['title'],
                    'Authors' => implode(', ', $b['authors']),
                    'Category' => $b['categoryName'],
                    'Borrow Count' => $counts[$b['id']] ?? 0,
                    'Total Copies' => $b['totalCopies'],
                    'Available' => $b['availableCopies'],
                ];
            }
            usort($rows, fn($a, $b) => (int) $b['Borrow Count'] <=> (int) $a['Borrow Count']);
            $summary = [['label' => 'Titles Analyzed', 'value' => count($rows)]];
            break;
        }
        case 'reservations': {
            $title = 'Reservations & Fulfilment Report';
            $columns = ['Reservation ID', 'Member', 'Book Title', 'Queue Pos', 'Reserved At', 'Expires At', 'Status'];
            $stmt = $pdo->prepare(
                'SELECT r.*, m.first_name, m.middle_name, m.last_name, b.title AS book_title
                 FROM reservations r
                 JOIN members m ON m.id = r.member_id
                 JOIN books b ON b.id = r.book_id
                 WHERE r.reserved_at BETWEEN ? AND ?
                 ORDER BY r.reserved_at DESC'
            );
            $stmt->execute([$fromSql, $toSql]);
            foreach ($stmt->fetchAll() as $r) {
                $row = [
                    'Reservation ID' => 'RES-' . $r['id'],
                    'Member' => get_member_display_name_row($r),
                    'Book Title' => (string) $r['book_title'],
                    'Queue Pos' => (int) $r['queue_position'],
                    'Reserved At' => substr((string) $r['reserved_at'], 0, 10),
                    'Expires At' => $r['expires_at'] ? substr((string) $r['expires_at'], 0, 10) : '—',
                    'Status' => (string) $r['status'],
                ];
                if ($statusFilter === 'all' || $row['Status'] === $statusFilter) {
                    $rows[] = $row;
                }
            }
            $summary = [
                ['label' => 'Total Reservations', 'value' => count($rows)],
                ['label' => 'Fulfilled', 'value' => count(array_filter($rows, fn($r) => $r['Status'] === 'fulfilled'))],
            ];
            break;
        }
        case 'appointments': {
            $title = 'Library Appointment Activity Report';
            $columns = ['Appointment ID', 'Member', 'Purpose', 'Start Time', 'Status', 'Staff Note'];
            $stmt = $pdo->prepare(
                'SELECT a.*, m.first_name, m.middle_name, m.last_name
                 FROM appointments a JOIN members m ON m.id = a.member_id
                 WHERE a.created_at BETWEEN ? AND ? ORDER BY a.created_at DESC'
            );
            $stmt->execute([$fromSql, $toSql]);
            foreach ($stmt->fetchAll() as $a) {
                $row = [
                    'Appointment ID' => 'APT-' . $a['id'],
                    'Member' => get_member_display_name_row($a),
                    'Purpose' => (string) $a['purpose'],
                    'Start Time' => substr(str_replace('T', ' ', (string) $a['appointment_start']), 0, 16),
                    'Status' => (string) $a['status'],
                    'Staff Note' => $a['staff_note'] ?: '—',
                ];
                if ($statusFilter === 'all' || $row['Status'] === $statusFilter) {
                    $rows[] = $row;
                }
            }
            $summary = [['label' => 'Appointments in Period', 'value' => count($rows)]];
            break;
        }
        case 'fines':
        default: {
            $title = 'Fines Assessed, Collected & Outstanding Report';
            $columns = ['Fine ID', 'Member', 'Type', 'Assessed', 'Paid', 'Balance', 'Status', 'Date'];
            $stmt = $pdo->prepare(
                'SELECT f.*, m.first_name, m.middle_name, m.last_name
                 FROM fines f JOIN members m ON m.id = f.member_id
                 WHERE f.created_at BETWEEN ? AND ? ORDER BY f.created_at DESC'
            );
            $stmt->execute([$fromSql, $toSql]);
            $assessed = 0.0;
            $collected = 0.0;
            $outstanding = 0.0;
            foreach ($stmt->fetchAll() as $f) {
                if ($statusFilter !== 'all' && $f['status'] !== $statusFilter) {
                    continue;
                }
                $assessed += (float) $f['amount'];
                $collected += (float) $f['amount_paid'];
                $outstanding += (float) $f['balance'];
                $rows[] = [
                    'Fine ID' => 'FIN-' . $f['id'],
                    'Member' => get_member_display_name_row($f),
                    'Type' => (string) $f['fine_type'],
                    'Assessed' => sprintf('₱%.2f', (float) $f['amount']),
                    'Paid' => sprintf('₱%.2f', (float) $f['amount_paid']),
                    'Balance' => sprintf('₱%.2f', (float) $f['balance']),
                    'Status' => (string) $f['status'],
                    'Date' => substr((string) $f['created_at'], 0, 10),
                ];
            }
            $summary = [
                ['label' => 'Total Assessed', 'value' => sprintf('₱%.2f', to_currency($assessed))],
                ['label' => 'Total Collected', 'value' => sprintf('₱%.2f', to_currency($collected))],
                ['label' => 'Outstanding Balance', 'value' => sprintf('₱%.2f', to_currency($outstanding))],
            ];
            break;
        }
    }

    return [
        'title' => $title,
        'period' => ['from' => $fromStr, 'to' => $toStr],
        'generatedAt' => to_iso(now_utc_sql()),
        'columns' => $columns,
        'rows' => $rows,
        'summary' => $summary,
    ];
}

function report_excel_column_name(int $columnNumber): string {
    $name = '';
    while ($columnNumber > 0) {
        $remainder = ($columnNumber - 1) % 26;
        $name = chr(65 + $remainder) . $name;
        $columnNumber = intdiv($columnNumber - 1, 26);
    }
    return $name;
}

function create_report_xlsx_file(array $report): string {
    if (!class_exists(ZipArchive::class)) {
        throw new RuntimeException('XLSX export requires the PHP Zip extension.');
    }

    $sheetRows = [];
    $rowNumber = 1;
    $appendRow = static function (array $values) use (&$sheetRows, &$rowNumber): void {
        $cells = [];
        foreach (array_values($values) as $index => $value) {
            $cellRef = report_excel_column_name($index + 1) . $rowNumber;
            $escaped = htmlspecialchars((string) ($value ?? ''), ENT_XML1 | ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
            $cells[] = '<c r="' . $cellRef . '" t="inlineStr"><is><t xml:space="preserve">' . $escaped . '</t></is></c>';
        }
        $sheetRows[] = '<row r="' . $rowNumber . '">' . implode('', $cells) . '</row>';
        $rowNumber++;
    };

    $appendRow([(string) $report['title']]);
    if ($report['title'] === 'Books Report') {
        $appendRow(['Catalogue snapshot', (string) $report['generatedAt']]);
    } else {
        $appendRow(['Reporting Period', (string) $report['period']['from'], 'to', (string) $report['period']['to']]);
    }
    $appendRow(['Generated At', (string) $report['generatedAt']]);
    $appendRow([]);
    $appendRow(['Summary']);
    foreach ($report['summary'] as $item) {
        $appendRow([(string) $item['label'], $item['value']]);
    }
    $appendRow([]);
    $appendRow($report['columns']);
    foreach ($report['rows'] as $row) {
        $appendRow(array_map(static fn($column) => $row[$column] ?? '', $report['columns']));
    }

    $parts = [
        '[Content_Types].xml' => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            . '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            . '</Types>',
        '_rels/.rels' => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            . '</Relationships>',
        'xl/workbook.xml' => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . '<sheets><sheet name="Library Report" sheetId="1" r:id="rId1"/></sheets>'
            . '</workbook>',
        'xl/_rels/workbook.xml.rels' => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            . '</Relationships>',
        'xl/worksheets/sheet1.xml' => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
            . implode('', $sheetRows)
            . '</sheetData></worksheet>',
    ];

    $tempFile = tempnam(sys_get_temp_dir(), 'library-report-');
    if ($tempFile === false) {
        throw new RuntimeException('Unable to create a temporary XLSX report file.');
    }

    $zip = new ZipArchive();
    if ($zip->open($tempFile, ZipArchive::OVERWRITE) !== true) {
        unlink($tempFile);
        throw new RuntimeException('Unable to initialize the XLSX report file.');
    }
    foreach ($parts as $name => $contents) {
        if (!$zip->addFromString($name, $contents)) {
            $zip->close();
            unlink($tempFile);
            throw new RuntimeException('Unable to write the XLSX report file.');
        }
    }
    if (!$zip->close()) {
        unlink($tempFile);
        throw new RuntimeException('Unable to finish the XLSX report file.');
    }
    return $tempFile;
}

function handle_circulation_and_admin(PDO $pdo, string $method, string $path): bool {
    // ==================== BORROW REQUESTS ====================
    if ($method === 'GET' && $path === '/borrow-requests') {
        $session = require_auth();
        $isAdmin = ($session['role'] ?? '') === 'admin';
        $status = (string) ($_GET['status'] ?? 'all');

        $myMember = !$isAdmin ? get_borrower_member($pdo, (int) $session['userId']) : null;
        if (!$isAdmin && !$myMember) {
            json_response(['requests' => []]);
        }

        $sql = 'SELECT br.*, m.member_code, m.student_number, m.first_name, m.middle_name, m.last_name, b.title AS book_title, b.isbn
                FROM borrow_requests br
                JOIN members m ON m.id = br.member_id
                JOIN books b ON b.id = br.book_id
                WHERE 1=1';
        $params = [];
        if (!$isAdmin) {
            $sql .= ' AND br.member_id = ?';
            $params[] = (int) $myMember['id'];
        }
        if ($status !== 'all') {
            $sql .= ' AND br.status = ?';
            $params[] = $status;
        }
        $sql .= ' ORDER BY br.requested_at DESC, br.id DESC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $bookIds = array_values(array_unique(array_map(fn($r) => (int) $r['book_id'], $rows)));
        $enrichedById = [];
        if (count($bookIds) > 0) {
            $ph = implode(',', array_fill(0, count($bookIds), '?'));
            $bStmt = $pdo->prepare("SELECT b.*, c.name AS category_name FROM books b LEFT JOIN categories c ON c.id = b.category_id WHERE b.id IN ($ph)");
            $bStmt->execute($bookIds);
            foreach (enrich_books($pdo, $bStmt->fetchAll(), $isAdmin) as $eb) {
                $enrichedById[$eb['id']] = $eb;
            }
        }

        $items = array_map(function ($r) use ($enrichedById, $isAdmin) {
            $eb = $enrichedById[(int) $r['book_id']] ?? null;
            $availOpts = [];
            if ($isAdmin && $eb && isset($eb['copies'])) {
                $availOpts = array_values(array_filter($eb['copies'], fn($c) => $c['copyStatus'] === 'available'));
            }
            return [
                'id' => (int) $r['id'],
                'memberId' => (int) $r['member_id'],
                'bookId' => (int) $r['book_id'],
                'heldCopyId' => $r['held_copy_id'] !== null ? (int) $r['held_copy_id'] : null,
                'requestedAt' => to_iso($r['requested_at']),
                'status' => (string) $r['status'],
                'decisionBy' => $r['decision_by'] !== null ? (int) $r['decision_by'] : null,
                'decisionAt' => to_iso($r['decision_at']),
                'decisionNote' => $r['decision_note'],
                'memberCode' => (string) $r['member_code'],
                'memberName' => get_member_display_name_row($r),
                'studentNumber' => (string) $r['student_number'],
                'bookTitle' => (string) $r['book_title'],
                'isbn' => (string) $r['isbn'],
                'availableCopies' => $eb ? $eb['availableCopies'] : 0,
                'availableCopyOptions' => $availOpts,
            ];
        }, $rows);

        json_response(['requests' => $items]);
    }

    if ($method === 'POST' && $path === '/borrow-requests') {
        $session = require_auth();
        require_csrf($session);
        $body = json_body();
        $bookId = (int) ($body['bookId'] ?? 0);
        if (!$bookId) {
            json_error('Book ID is required.', 400);
        }

        $member = get_borrower_member($pdo, (int) $session['userId']);
        if (!$member) {
            json_error('Only registered borrower accounts can submit borrow requests.', 403);
        }
        $uStmt = $pdo->prepare('SELECT account_status FROM users WHERE id = ? LIMIT 1');
        $uStmt->execute([(int) $session['userId']]);
        $user = $uStmt->fetch();
        if (!$user || $user['account_status'] !== 'active') {
            json_error('Your account must be active to borrow books.', 403);
        }

        $bStmt = $pdo->prepare("SELECT * FROM books WHERE id = ? AND record_status = 'active' LIMIT 1");
        $bStmt->execute([$bookId]);
        $book = $bStmt->fetch();
        if (!$book) {
            json_error('Requested book is unavailable or archived.', 404);
        }

        $settings = load_settings($pdo);
        $memberId = (int) $member['id'];

        $cntStmt = $pdo->prepare("SELECT COUNT(*) FROM loans WHERE member_id = ? AND status IN ('checked_out', 'overdue')");
        $cntStmt->execute([$memberId]);
        if ((int) $cntStmt->fetchColumn() >= $settings['maxActiveLoans']) {
            json_error("You have reached the maximum limit of {$settings['maxActiveLoans']} active loans.", 400);
        }

        $dupStmt = $pdo->prepare(
            "SELECT id FROM borrow_requests WHERE member_id = ? AND book_id = ? AND status IN ('pending_approval', 'approved', 'ready_for_pickup') LIMIT 1"
        );
        $dupStmt->execute([$memberId, $bookId]);
        if ($dupStmt->fetch()) {
            json_error('You already have an active borrowing request for this title.', 409);
        }

        $alrStmt = $pdo->prepare(
            "SELECT l.id FROM loans l JOIN book_copies bc ON bc.id = l.copy_id
             WHERE l.member_id = ? AND bc.book_id = ? AND l.status IN ('checked_out', 'overdue') LIMIT 1"
        );
        $alrStmt->execute([$memberId, $bookId]);
        if ($alrStmt->fetch()) {
            json_error('You currently have a copy of this title checked out.', 409);
        }

        $availStmt = $pdo->prepare("SELECT COUNT(*) FROM book_copies WHERE book_id = ? AND copy_status = 'available'");
        $availStmt->execute([$bookId]);
        if ((int) $availStmt->fetchColumn() === 0) {
            json_error('No copies are currently available for borrowing. Please place a reservation instead.', 400);
        }

        $nowSql = now_utc_sql();
        $pdo->prepare(
            "INSERT INTO borrow_requests (member_id, book_id, held_copy_id, requested_at, status) VALUES (?, ?, NULL, ?, 'pending_approval')"
        )->execute([$memberId, $bookId, $nowSql]);
        $reqId = (int) $pdo->lastInsertId();

        $mName = get_member_display_name_row($member);
        create_notification(
            $pdo,
            (int) $member['user_id'],
            'Borrow Request Submitted',
            sprintf('Your request for "%s" was submitted and is waiting for library staff approval.', $book['title']),
            'borrow_request',
            'borrow_request',
            $reqId
        );
        foreach ($pdo->query("SELECT id FROM users WHERE role = 'admin'")->fetchAll() as $adm) {
            create_notification(
                $pdo,
                (int) $adm['id'],
                'New Borrow Request',
                "{$mName} requested \"{$book['title']}\".",
                'borrow_request',
                'borrow_request',
                $reqId
            );
        }
        append_audit_log($pdo, (int) $session['userId'], 'BORROW_REQUEST_CREATED', 'borrow_request', $reqId, "Borrower requested \"{$book['title']}\"", get_client_ip());

        json_response([
            'request' => [
                'id' => $reqId,
                'memberId' => $memberId,
                'bookId' => $bookId,
                'heldCopyId' => null,
                'requestedAt' => to_iso($nowSql),
                'status' => 'pending_approval',
                'decisionBy' => null,
                'decisionAt' => null,
                'decisionNote' => null,
            ],
        ], 201);
    }

    if ($method === 'POST' && preg_match('#^/borrow-requests/(\d+)/decide$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        $id = (int) $m[1];
        $body = json_body();
        $decision = (string) ($body['decision'] ?? '');
        $decisionNote = trim((string) ($body['decisionNote'] ?? ''));
        $holdCopyId = !empty($body['holdCopyId']) ? (int) $body['holdCopyId'] : null;
        $isAdmin = ($session['role'] ?? '') === 'admin';

        $stmt = $pdo->prepare('SELECT * FROM borrow_requests WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $reqRec = $stmt->fetch();
        if (!$reqRec) {
            json_error('Borrow request not found.', 404);
        }

        $mStmt = $pdo->prepare('SELECT * FROM members WHERE id = ? LIMIT 1');
        $mStmt->execute([(int) $reqRec['member_id']]);
        $member = $mStmt->fetch();

        $bStmt = $pdo->prepare('SELECT * FROM books WHERE id = ? LIMIT 1');
        $bStmt->execute([(int) $reqRec['book_id']]);
        $book = $bStmt->fetch();

        $nowSql = now_utc_sql();

        if ($decision === 'cancel') {
            if (!$isAdmin && (!$member || (int) $member['user_id'] !== (int) $session['userId'])) {
                json_error('Not authorized to cancel this request.', 403);
            }
            if (!in_array($reqRec['status'], ['pending_approval', 'approved', 'ready_for_pickup'], true)) {
                json_error('This request can no longer be cancelled.', 400);
            }
            if ($reqRec['held_copy_id']) {
                $pdo->prepare("UPDATE book_copies SET copy_status = 'available', updated_at = ? WHERE id = ? AND copy_status = 'reserved'")
                    ->execute([$nowSql, (int) $reqRec['held_copy_id']]);
            }
            $note = $decisionNote !== '' ? $decisionNote : 'Cancelled by user';
            $pdo->prepare("UPDATE borrow_requests SET status = 'cancelled', held_copy_id = NULL, decision_at = ?, decision_note = ? WHERE id = ?")
                ->execute([$nowSql, $note, $id]);

            $stmt->execute([$id]);
            $u = $stmt->fetch();
            json_response(['request' => [
                'id' => (int) $u['id'],
                'memberId' => (int) $u['member_id'],
                'bookId' => (int) $u['book_id'],
                'heldCopyId' => null,
                'requestedAt' => to_iso($u['requested_at']),
                'status' => (string) $u['status'],
                'decisionBy' => $u['decision_by'] !== null ? (int) $u['decision_by'] : null,
                'decisionAt' => to_iso($u['decision_at']),
                'decisionNote' => $u['decision_note'],
            ]]);
        }

        if (!$isAdmin) {
            json_error('Only admins can approve or reject requests.', 403);
        }

        $pdo->beginTransaction();
        try {
            $heldCopyId = $reqRec['held_copy_id'] ? (int) $reqRec['held_copy_id'] : null;
            if ($decision === 'approve' || $decision === 'ready_for_pickup') {
                if (!in_array($reqRec['status'], ['pending_approval', 'approved'], true)) {
                    $pdo->rollBack();
                    json_error('Request is not in an approvable state.', 400);
                }
                if ($holdCopyId) {
                    $cStmt = $pdo->prepare('SELECT * FROM book_copies WHERE id = ? AND book_id = ? LIMIT 1');
                    $cStmt->execute([$holdCopyId, (int) $reqRec['book_id']]);
                    $copy = $cStmt->fetch();
                    if (!$copy || $copy['copy_status'] !== 'available') {
                        $pdo->rollBack();
                        json_error('Selected physical copy is not available.', 400);
                    }
                    $pdo->prepare("UPDATE book_copies SET copy_status = 'reserved', updated_at = ? WHERE id = ?")
                        ->execute([$nowSql, $holdCopyId]);
                    $heldCopyId = $holdCopyId;
                }
                $newStatus = $decision === 'ready_for_pickup' ? 'ready_for_pickup' : 'approved';
                $note = $decisionNote !== '' ? $decisionNote : 'Approved — present your Student ID when picking up your book.';
                $pdo->prepare('UPDATE borrow_requests SET status = ?, held_copy_id = ?, decision_by = ?, decision_at = ?, decision_note = ? WHERE id = ?')
                    ->execute([$newStatus, $heldCopyId, (int) $session['userId'], $nowSql, $note, $id]);

                if ($member) {
                    create_notification(
                        $pdo,
                        (int) $member['user_id'],
                        'Borrow Request Approved',
                        sprintf('Your request for "%s" was approved. %s', $book['title'] ?? 'Book', $note),
                        'request_approved',
                        'borrow_request',
                        $id
                    );
                }
            } elseif ($decision === 'reject') {
                if ($heldCopyId) {
                    $pdo->prepare("UPDATE book_copies SET copy_status = 'available', updated_at = ? WHERE id = ? AND copy_status = 'reserved'")
                        ->execute([$nowSql, $heldCopyId]);
                    $heldCopyId = null;
                }
                $newStatus = 'rejected';
                $note = $decisionNote !== '' ? $decisionNote : 'Request declined by library admin.';
                $pdo->prepare('UPDATE borrow_requests SET status = ?, held_copy_id = NULL, decision_by = ?, decision_at = ?, decision_note = ? WHERE id = ?')
                    ->execute([$newStatus, (int) $session['userId'], $nowSql, $note, $id]);

                if ($member) {
                    create_notification(
                        $pdo,
                        (int) $member['user_id'],
                        'Borrow Request Declined',
                        sprintf('Your request for "%s" was declined: %s', $book['title'] ?? 'Book', $note),
                        'request_rejected',
                        'borrow_request',
                        $id
                    );
                }
            } else {
                $pdo->rollBack();
                json_error('Unsupported request decision.', 400);
            }

            append_audit_log($pdo, (int) $session['userId'], 'BORROW_REQUEST_' . strtoupper($newStatus), 'borrow_request', $id, sprintf('Request #%d for "%s" marked %s', $id, $book['title'] ?? '', $newStatus), get_client_ip());
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $stmt->execute([$id]);
        $u = $stmt->fetch();
        json_response(['request' => [
            'id' => (int) $u['id'],
            'memberId' => (int) $u['member_id'],
            'bookId' => (int) $u['book_id'],
            'heldCopyId' => $u['held_copy_id'] !== null ? (int) $u['held_copy_id'] : null,
            'requestedAt' => to_iso($u['requested_at']),
            'status' => (string) $u['status'],
            'decisionBy' => $u['decision_by'] !== null ? (int) $u['decision_by'] : null,
            'decisionAt' => to_iso($u['decision_at']),
            'decisionNote' => $u['decision_note'],
        ]]);
    }

    // ==================== LOANS: CHECK-OUT, RETURN, RENEW ====================
    if ($method === 'GET' && $path === '/loans') {
        $session = require_auth();
        $isAdmin = ($session['role'] ?? '') === 'admin';
        $status = (string) ($_GET['status'] ?? 'all');
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));

        $myMember = !$isAdmin ? get_borrower_member($pdo, (int) $session['userId']) : null;
        if (!$isAdmin && !$myMember) {
            json_response(['loans' => []]);
        }

        $sql = 'SELECT l.*, m.member_code, m.student_number, m.first_name, m.middle_name, m.last_name,
                       bc.accession_number, b.id AS book_id, b.title AS book_title, b.isbn,
                       (SELECT f.balance FROM fines f WHERE f.loan_id = l.id LIMIT 1) AS fine_balance,
                       (SELECT f.status FROM fines f WHERE f.loan_id = l.id LIMIT 1) AS fine_status
                FROM loans l
                JOIN members m ON m.id = l.member_id
                JOIN book_copies bc ON bc.id = l.copy_id
                JOIN books b ON b.id = bc.book_id
                WHERE 1=1';
        $params = [];
        if (!$isAdmin) {
            $sql .= ' AND l.member_id = ?';
            $params[] = (int) $myMember['id'];
        }
        if ($status === 'active') {
            $sql .= " AND l.status IN ('checked_out', 'overdue')";
        } elseif ($status !== 'all') {
            $sql .= ' AND l.status = ?';
            $params[] = $status;
        }
        $sql .= ' ORDER BY l.issued_at DESC, l.id DESC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $authorsMap = [];
        if (count($rows) > 0) {
            $bIds = array_values(array_unique(array_map(fn($r) => (int) $r['book_id'], $rows)));
            $ph = implode(',', array_fill(0, count($bIds), '?'));
            $aStmt = $pdo->prepare("SELECT book_id, author_name FROM book_authors WHERE book_id IN ($ph) ORDER BY author_order ASC");
            $aStmt->execute($bIds);
            foreach ($aStmt->fetchAll() as $ar) {
                $authorsMap[(int) $ar['book_id']][] = (string) $ar['author_name'];
            }
        }

        $loans = array_map(function ($l) use ($authorsMap) {
            $row = format_loan_row($l);
            $row['memberCode'] = (string) $l['member_code'];
            $row['studentNumber'] = (string) $l['student_number'];
            $row['memberName'] = get_member_display_name_row($l);
            $row['accessionNumber'] = (string) $l['accession_number'];
            $row['bookId'] = (int) $l['book_id'];
            $row['bookTitle'] = (string) $l['book_title'];
            $row['isbn'] = (string) $l['isbn'];
            $row['authors'] = implode(', ', $authorsMap[(int) $l['book_id']] ?? ['—']);
            $row['fineBalance'] = $l['fine_balance'] !== null ? to_currency($l['fine_balance']) : 0.0;
            $row['fineStatus'] = $l['fine_status'] !== null ? (string) $l['fine_status'] : null;
            return $row;
        }, $rows);

        if ($q !== '') {
            $loans = array_values(array_filter($loans, fn($l) =>
                str_contains(strtolower($l['transactionCode']), $q) ||
                str_contains(strtolower($l['bookTitle']), $q) ||
                str_contains(strtolower($l['isbn']), $q) ||
                str_contains(strtolower($l['accessionNumber']), $q) ||
                str_contains(strtolower($l['memberName']), $q) ||
                str_contains(strtolower($l['memberCode']), $q)
            ));
        }

        json_response(['loans' => $loans]);
    }

    if ($method === 'POST' && $path === '/loans/checkout') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();

        $memberId = (int) ($body['memberId'] ?? 0);
        $copyId = (int) ($body['copyId'] ?? 0);
        $borrowRequestId = !empty($body['borrowRequestId']) ? (int) $body['borrowRequestId'] : null;
        $reservationId = !empty($body['reservationId']) ? (int) $body['reservationId'] : null;
        $customDueDate = !empty($body['dueAt']) ? (string) $body['dueAt'] : null;
        $notes = trim((string) ($body['notes'] ?? '')) ?: null;

        if (!$memberId || !$copyId) {
            json_error('Member and physical book copy are required for check-out.', 400);
        }

        $pdo->beginTransaction();
        try {
            $mStmt = $pdo->prepare('SELECT m.*, u.account_status FROM members m JOIN users u ON u.id = m.user_id WHERE m.id = ? LIMIT 1');
            $mStmt->execute([$memberId]);
            $member = $mStmt->fetch();
            if (!$member) {
                $pdo->rollBack();
                json_error('Member not found.', 404);
            }
            if ($member['account_status'] !== 'active') {
                $pdo->rollBack();
                json_error('Member account is inactive and cannot borrow.', 400);
            }

            $settings = load_settings($pdo);
            $cntStmt = $pdo->prepare("SELECT COUNT(*) FROM loans WHERE member_id = ? AND status IN ('checked_out', 'overdue')");
            $cntStmt->execute([$memberId]);
            if ((int) $cntStmt->fetchColumn() >= $settings['maxActiveLoans']) {
                $pdo->rollBack();
                json_error("Member has reached the configured active-loan limit ({$settings['maxActiveLoans']}).", 400);
            }

            $cStmt = $pdo->prepare('SELECT bc.*, b.title AS book_title, b.record_status FROM book_copies bc JOIN books b ON b.id = bc.book_id WHERE bc.id = ? LIMIT 1 FOR UPDATE');
            $cStmt->execute([$copyId]);
            $copy = $cStmt->fetch();
            if (!$copy) {
                $pdo->rollBack();
                json_error('Book copy not found.', 404);
            }
            if ($copy['record_status'] !== 'active') {
                $pdo->rollBack();
                json_error('Archived titles cannot be checked out.', 400);
            }

            $openStmt = $pdo->prepare("SELECT id FROM loans WHERE copy_id = ? AND status IN ('checked_out', 'overdue') LIMIT 1");
            $openStmt->execute([$copyId]);
            if ($openStmt->fetch()) {
                $pdo->rollBack();
                json_error('This physical copy is already checked out.', 409);
            }

            $isAuthorizedHold = false;
            if ($copy['copy_status'] === 'reserved') {
                if ($borrowRequestId) {
                    $brS = $pdo->prepare('SELECT member_id, held_copy_id FROM borrow_requests WHERE id = ? LIMIT 1');
                    $brS->execute([$borrowRequestId]);
                    $br = $brS->fetch();
                    if ($br && (int) $br['member_id'] === $memberId && (int) $br['held_copy_id'] === $copyId) {
                        $isAuthorizedHold = true;
                    }
                }
                if ($reservationId) {
                    $rsS = $pdo->prepare('SELECT member_id, assigned_copy_id FROM reservations WHERE id = ? LIMIT 1');
                    $rsS->execute([$reservationId]);
                    $rs = $rsS->fetch();
                    if ($rs && (int) $rs['member_id'] === $memberId && (int) $rs['assigned_copy_id'] === $copyId) {
                        $isAuthorizedHold = true;
                    }
                }
            }

            if ($copy['copy_status'] !== 'available' && !$isAuthorizedHold) {
                $pdo->rollBack();
                json_error("Physical copy {$copy['accession_number']} is currently marked \"{$copy['copy_status']}\" and cannot be issued.", 400);
            }

            $nowTs = time();
            if ($customDueDate !== null) {
                $dueDt = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', substr($customDueDate, 0, 10) . ' 17:00:00', new DateTimeZone(APP_TIMEZONE));
                $dueTs = $dueDt ? $dueDt->getTimestamp() : 0;
            } else {
                $dueTs = $nowTs + ((int) $settings['loanDurationDays'] * 86400);
            }
            if ($dueTs <= $nowTs) {
                $pdo->rollBack();
                json_error('Due date must be a valid future date.', 400);
            }

            $nowSql = gmdate('Y-m-d H:i:s', $nowTs);
            $dueSql = gmdate('Y-m-d H:i:s', $dueTs);
            $nextLoanNum = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM loans')->fetchColumn();
            $tempTxn = sprintf('TXN-2026-%04d', $nextLoanNum + 100);

            $pdo->prepare(
                "INSERT INTO loans (transaction_code, copy_id, member_id, borrow_request_id, issued_by, issued_at, due_at, renewal_count, status, notes)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'checked_out', ?)"
            )->execute([$tempTxn, $copyId, $memberId, $borrowRequestId, (int) $session['userId'], $nowSql, $dueSql, $notes]);
            $loanId = (int) $pdo->lastInsertId();
            $txnCode = sprintf('TXN-2026-%04d', $loanId + 100);
            if ($txnCode !== $tempTxn) {
                $pdo->prepare('UPDATE loans SET transaction_code = ? WHERE id = ?')->execute([$txnCode, $loanId]);
            }

            $pdo->prepare("UPDATE book_copies SET copy_status = 'borrowed', updated_at = ? WHERE id = ?")
                ->execute([$nowSql, $copyId]);

            if ($borrowRequestId) {
                $pdo->prepare("UPDATE borrow_requests SET status = 'fulfilled', decision_by = ?, decision_at = ? WHERE id = ?")
                    ->execute([(int) $session['userId'], $nowSql, $borrowRequestId]);
            }
            if ($reservationId) {
                $pdo->prepare("UPDATE reservations SET status = 'fulfilled', fulfilled_at = ? WHERE id = ?")
                    ->execute([$nowSql, $reservationId]);
            }

            create_notification(
                $pdo,
                (int) $member['user_id'],
                'Book Checked Out',
                sprintf('"%s" (%s) has been issued. Due date: %s.', $copy['book_title'], $copy['accession_number'], substr($dueSql, 0, 10)),
                'loan_issued',
                'loan',
                $loanId
            );
            append_audit_log(
                $pdo,
                (int) $session['userId'],
                'BOOK_CHECKED_OUT',
                'loan',
                $loanId,
                sprintf('Issued %s ("%s") to %s; due %s', $copy['accession_number'], $copy['book_title'], $member['member_code'], substr($dueSql, 0, 10)),
                get_client_ip()
            );

            $pdo->commit();
            $lStmt = $pdo->prepare('SELECT * FROM loans WHERE id = ? LIMIT 1');
            $lStmt->execute([$loanId]);
            json_response(['loan' => format_loan_row($lStmt->fetch())], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    if ($method === 'POST' && preg_match('#^/loans/(\d+)/return$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $id = (int) $m[1];
        $body = json_body();

        $returnCondition = (string) ($body['returnCondition'] ?? 'good');
        $damageFineAmount = (float) ($body['damageFineAmount'] ?? 0);
        $notes = trim((string) ($body['notes'] ?? '')) ?: null;

        if (!in_array($returnCondition, ['excellent', 'good', 'fair', 'damaged', 'lost'], true)) {
            json_error('Invalid return condition specified.', 400);
        }

        $pdo->beginTransaction();
        try {
            $lStmt = $pdo->prepare('SELECT * FROM loans WHERE id = ? LIMIT 1');
            $lStmt->execute([$id]);
            $loan = $lStmt->fetch();
            if (!$loan) {
                $pdo->rollBack();
                json_error('Loan transaction not found.', 404);
            }
            if (in_array($loan['status'], ['returned', 'lost'], true)) {
                $pdo->rollBack();
                json_error('This loan has already been closed.', 400);
            }

            $nowTs = time();
            $nowSql = gmdate('Y-m-d H:i:s', $nowTs);
            $bookIdStmt = $pdo->prepare('SELECT book_id FROM book_copies WHERE id = ? LIMIT 1');
            $bookIdStmt->execute([(int) $loan['copy_id']]);
            $bookId = (int) $bookIdStmt->fetchColumn();
            $bookLockStmt = $pdo->prepare('SELECT id FROM books WHERE id = ? LIMIT 1 FOR UPDATE');
            $bookLockStmt->execute([$bookId]);
            $cStmt = $pdo->prepare('SELECT bc.*, b.title AS book_title FROM book_copies bc JOIN books b ON b.id = bc.book_id WHERE bc.id = ? LIMIT 1 FOR UPDATE');
            $cStmt->execute([(int) $loan['copy_id']]);
            $copy = $cStmt->fetch();

            $mStmt = $pdo->prepare('SELECT * FROM members WHERE id = ? LIMIT 1');
            $mStmt->execute([(int) $loan['member_id']]);
            $member = $mStmt->fetch();

            $loanStatus = $returnCondition === 'lost' ? 'lost' : 'returned';
            $finalNotes = $notes !== null ? $notes : $loan['notes'];

            $pdo->prepare(
                'UPDATE loans SET returned_at = ?, received_by = ?, return_condition = ?, status = ?, notes = ? WHERE id = ?'
            )->execute([$nowSql, (int) $session['userId'], $returnCondition, $loanStatus, $finalNotes, $id]);

            if (($returnCondition === 'damaged' || $returnCondition === 'lost') && $damageFineAmount > 0) {
                $amt = to_currency($damageFineAmount);
                $fineType = $returnCondition === 'lost' ? 'lost' : 'damaged';
                $acc = $copy['accession_number'] ?? 'copy';
                $pdo->prepare(
                    "INSERT INTO fines (loan_id, member_id, fine_type, amount, amount_paid, balance, status, reason, adjusted_by, adjusted_at, created_at)
                     VALUES (?, ?, ?, ?, 0.00, ?, 'unpaid', ?, ?, ?, ?)"
                )->execute([
                    $id,
                    (int) $loan['member_id'],
                    $fineType,
                    $amt,
                    $amt,
                    "Book returned in {$returnCondition} condition ({$acc})",
                    (int) $session['userId'],
                    $nowSql,
                    $nowSql,
                ]);
            }

            if ($copy) {
                if ($returnCondition === 'lost') {
                    $newCopyStatus = 'lost';
                } elseif ($returnCondition === 'damaged') {
                    $newCopyStatus = 'damaged';
                } else {
                    $settings = load_settings($pdo);
                    $nextResStmt = $pdo->prepare(
                        "SELECT r.*, m.user_id AS member_user_id FROM reservations r JOIN members m ON m.id = r.member_id
                         WHERE r.book_id = ? AND r.status IN ('queued', 'pending')
                         ORDER BY r.queue_position ASC, r.id ASC LIMIT 1"
                    );
                    $nextResStmt->execute([(int) $copy['book_id']]);
                    $nextRes = $nextResStmt->fetch();
                    if ($nextRes) {
                        $newCopyStatus = 'reserved';
                        $expiresSql = gmdate('Y-m-d H:i:s', $nowTs + ((int) $settings['reservationPickupHours'] * 3600));
                        $pdo->prepare("UPDATE reservations SET status = 'ready_for_pickup', assigned_copy_id = ?, queue_position = 0, expires_at = ? WHERE id = ?")
                            ->execute([(int) $copy['id'], $expiresSql, (int) $nextRes['id']]);
                        create_notification(
                            $pdo,
                            (int) $nextRes['member_user_id'],
                            'Reserved Book Ready for Pickup',
                            sprintf('"%s" (%s) has been returned and is held for you until %s.', $copy['book_title'], $copy['accession_number'], substr($expiresSql, 0, 10)),
                            'reservation_ready',
                            'reservation',
                            (int) $nextRes['id']
                        );
                    } else {
                        $newCopyStatus = 'available';
                    }
                }
                $pdo->prepare('UPDATE book_copies SET condition_status = ?, copy_status = ?, updated_at = ? WHERE id = ?')
                    ->execute([$returnCondition, $newCopyStatus, $nowSql, (int) $copy['id']]);
            }

            if ($member) {
                create_notification(
                    $pdo,
                    (int) $member['user_id'],
                    'Book Return Recorded',
                    sprintf('Return recorded for "%s" (%s) in %s condition.', $copy['book_title'] ?? 'Book', $loan['transaction_code'], $returnCondition),
                    'loan_returned',
                    'loan',
                    $id
                );
            }

            append_audit_log(
                $pdo,
                (int) $session['userId'],
                'BOOK_RETURNED',
                'loan',
                $id,
                sprintf('Returned %s (%s) with condition=%s', $copy['accession_number'] ?? '', $loan['transaction_code'], $returnCondition),
                get_client_ip()
            );

            $pdo->commit();
            $lStmt->execute([$id]);
            json_response(['loan' => format_loan_row($lStmt->fetch())]);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    if ($method === 'POST' && preg_match('#^/loans/(\d+)/renew$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        $id = (int) $m[1];
        $isAdmin = ($session['role'] ?? '') === 'admin';

        $lStmt = $pdo->prepare('SELECT l.*, m.user_id AS member_user_id, bc.book_id FROM loans l JOIN members m ON m.id = l.member_id JOIN book_copies bc ON bc.id = l.copy_id WHERE l.id = ? LIMIT 1');
        $lStmt->execute([$id]);
        $loan = $lStmt->fetch();
        if (!$loan) {
            json_error('Loan not found.', 404);
        }
        if (!$isAdmin && (int) $loan['member_user_id'] !== (int) $session['userId']) {
            json_error('Access denied.', 403);
        }
        if ($loan['status'] !== 'checked_out') {
            json_error('Only active non-overdue loans can be renewed.', 400);
        }
        $settings = load_settings($pdo);
        if ((int) $loan['renewal_count'] >= $settings['maxRenewals']) {
            json_error("Maximum renewal limit ({$settings['maxRenewals']}) reached.", 400);
        }

        $qStmt = $pdo->prepare("SELECT id FROM reservations WHERE book_id = ? AND status IN ('queued', 'pending') LIMIT 1");
        $qStmt->execute([(int) $loan['book_id']]);
        if ($qStmt->fetch()) {
            json_error('Cannot renew because another borrower is waiting in the reservation queue for this title.', 400);
        }

        $dueTs = strtotime($loan['due_at'] . ' UTC') ?: time();
        $newDueTs = max($dueTs, time()) + ((int) $settings['loanDurationDays'] * 86400);
        $newDueSql = gmdate('Y-m-d H:i:s', $newDueTs);
        $newCount = (int) $loan['renewal_count'] + 1;

        $pdo->prepare('UPDATE loans SET due_at = ?, renewal_count = ? WHERE id = ?')
            ->execute([$newDueSql, $newCount, $id]);

        append_audit_log(
            $pdo,
            (int) $session['userId'],
            'LOAN_RENEWED',
            'loan',
            $id,
            sprintf('Renewed %s (renewal #%d); new due date %s', $loan['transaction_code'], $newCount, substr($newDueSql, 0, 10)),
            get_client_ip()
        );

        $uStmt = $pdo->prepare('SELECT * FROM loans WHERE id = ? LIMIT 1');
        $uStmt->execute([$id]);
        json_response(['loan' => format_loan_row($uStmt->fetch())]);
    }

    // ==================== RESERVATIONS ====================
    if ($method === 'GET' && $path === '/reservations') {
        $session = require_auth();
        $isAdmin = ($session['role'] ?? '') === 'admin';
        $myMember = !$isAdmin ? get_borrower_member($pdo, (int) $session['userId']) : null;
        if (!$isAdmin && !$myMember) {
            json_response(['reservations' => []]);
        }

        $sql = 'SELECT r.*, m.member_code, m.first_name, m.middle_name, m.last_name,
                       b.title AS book_title, b.isbn, bc.accession_number AS assigned_accession
                FROM reservations r
                JOIN members m ON m.id = r.member_id
                JOIN books b ON b.id = r.book_id
                LEFT JOIN book_copies bc ON bc.id = r.assigned_copy_id';
        $params = [];
        if (!$isAdmin) {
            $sql .= ' WHERE r.member_id = ?';
            $params[] = (int) $myMember['id'];
        }
        $sql .= ' ORDER BY r.reserved_at DESC, r.id DESC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        $items = array_map(function ($r) {
            $row = format_reservation_row($r);
            $row['memberCode'] = (string) $r['member_code'];
            $row['memberName'] = get_member_display_name_row($r);
            $row['bookTitle'] = (string) $r['book_title'];
            $row['isbn'] = (string) $r['isbn'];
            $row['assignedAccession'] = $r['assigned_accession'] !== null ? (string) $r['assigned_accession'] : null;
            return $row;
        }, $stmt->fetchAll());

        json_response(['reservations' => $items]);
    }

    if ($method === 'POST' && $path === '/reservations') {
        $session = require_auth();
        require_csrf($session);
        $body = json_body();
        $bookId = (int) ($body['bookId'] ?? 0);
        $reqMemberId = !empty($body['memberId']) ? (int) $body['memberId'] : null;
        $isAdmin = ($session['role'] ?? '') === 'admin';
        if ($bookId < 1) {
            json_error('Book ID is required.', 400);
        }

        if ($isAdmin && $reqMemberId) {
            $mStmt = $pdo->prepare('SELECT m.*, u.account_status FROM members m JOIN users u ON u.id = m.user_id WHERE m.id = ? LIMIT 1');
            $mStmt->execute([$reqMemberId]);
            $member = $mStmt->fetch();
        } else {
            $mStmt = $pdo->prepare('SELECT m.*, u.account_status FROM members m JOIN users u ON u.id = m.user_id WHERE m.user_id = ? LIMIT 1');
            $mStmt->execute([(int) $session['userId']]);
            $member = $mStmt->fetch();
        }
        if (!$member) {
            json_error('Member profile not found.', 404);
        }
        if ($member['account_status'] !== 'active') {
            json_error('Member account must be active to place reservations.', 400);
        }
        $memberId = (int) $member['id'];

        $settings = load_settings($pdo);

        $pdo->beginTransaction();
        try {
            $bStmt = $pdo->prepare("SELECT * FROM books WHERE id = ? AND record_status = 'active' LIMIT 1 FOR UPDATE");
            $bStmt->execute([$bookId]);
            $book = $bStmt->fetch();
            if (!$book) {
                $pdo->rollBack();
                json_error('Book not found or archived.', 404);
            }

            $cntStmt = $pdo->prepare("SELECT COUNT(*) FROM reservations WHERE member_id = ? AND status IN ('pending', 'queued', 'ready_for_pickup')");
            $cntStmt->execute([$memberId]);
            if ((int) $cntStmt->fetchColumn() >= $settings['reservationLimit']) {
                $pdo->rollBack();
                json_error("Reservation limit ({$settings['reservationLimit']} active reservations) reached.", 400);
            }

            $dupStmt = $pdo->prepare("SELECT id FROM reservations WHERE member_id = ? AND book_id = ? AND status IN ('pending', 'queued', 'ready_for_pickup') LIMIT 1");
            $dupStmt->execute([$memberId, $bookId]);
            if ($dupStmt->fetch()) {
                $pdo->rollBack();
                json_error('Member already has an active reservation for this book.', 409);
            }

            $firstQueuedStmt = $pdo->prepare(
                "SELECT r.*, m.user_id AS member_user_id
                 FROM reservations r
                 JOIN members m ON m.id = r.member_id
                 WHERE r.book_id = ? AND r.status IN ('queued', 'pending')
                 ORDER BY r.queue_position ASC, r.id ASC
                 LIMIT 1 FOR UPDATE"
            );
            $firstQueuedStmt->execute([$bookId]);
            $firstQueued = $firstQueuedStmt->fetch();

            $avStmt = $pdo->prepare("SELECT * FROM book_copies WHERE book_id = ? AND copy_status = 'available' ORDER BY id ASC LIMIT 1 FOR UPDATE");
            $avStmt->execute([$bookId]);
            $availCopy = $avStmt->fetch();

            $nowTs = time();
            $nowSql = gmdate('Y-m-d H:i:s', $nowTs);
            if ($firstQueued && $availCopy) {
                $firstExpiresSql = gmdate('Y-m-d H:i:s', $nowTs + ((int) $settings['reservationPickupHours'] * 3600));
                $pdo->prepare("UPDATE reservations SET status = 'ready_for_pickup', assigned_copy_id = ?, queue_position = 0, expires_at = ? WHERE id = ?")
                    ->execute([(int) $availCopy['id'], $firstExpiresSql, (int) $firstQueued['id']]);
                $pdo->prepare("UPDATE book_copies SET copy_status = 'reserved', updated_at = ? WHERE id = ?")
                    ->execute([$nowSql, (int) $availCopy['id']]);
                create_notification(
                    $pdo,
                    (int) $firstQueued['member_user_id'],
                    'Reserved Book Ready for Pickup',
                    sprintf('"%s" (%s) is now held for you until %s.', $book['title'], $availCopy['accession_number'], substr($firstExpiresSql, 0, 10)),
                    'reservation_ready',
                    'reservation',
                    (int) $firstQueued['id']
                );
            }

            $queueStmt = $pdo->prepare("SELECT COALESCE(MAX(queue_position), 0) FROM reservations WHERE book_id = ? AND status IN ('pending', 'queued')");
            $queueStmt->execute([$bookId]);
            $queuePosition = (int) $queueStmt->fetchColumn() + 1;
            $assignToCurrent = !$firstQueued && (bool) $availCopy;
            $status = $assignToCurrent ? 'ready_for_pickup' : 'queued';
            $assignedCopyId = $assignToCurrent ? (int) $availCopy['id'] : null;
            $queuePos = $assignToCurrent ? 0 : $queuePosition;
            $expiresSql = $assignToCurrent
                ? gmdate('Y-m-d H:i:s', $nowTs + ((int) $settings['reservationPickupHours'] * 3600))
                : null;

            $pdo->prepare(
                'INSERT INTO reservations (member_id, book_id, assigned_copy_id, queue_position, status, reserved_at, expires_at, fulfilled_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, NULL)'
            )->execute([$memberId, $bookId, $assignedCopyId, $queuePos, $status, $nowSql, $expiresSql]);
            $resId = (int) $pdo->lastInsertId();

            if ($assignToCurrent) {
                $pdo->prepare("UPDATE book_copies SET copy_status = 'reserved', updated_at = ? WHERE id = ?")
                    ->execute([$nowSql, $assignedCopyId]);
            }

            create_notification(
                $pdo,
                (int) $member['user_id'],
                $assignToCurrent ? 'Book Held for Pickup' : 'Added to Reservation Queue',
                $assignToCurrent
                    ? sprintf('"%s" (%s) is reserved for pickup until %s.', $book['title'], $availCopy['accession_number'], substr((string) $expiresSql, 0, 10))
                    : sprintf('You are #%d in the reservation queue for "%s".', $queuePos, $book['title']),
                'reservation_created',
                'reservation',
                $resId
            );

            append_audit_log(
                $pdo,
                (int) $session['userId'],
                'RESERVATION_CREATED',
                'reservation',
                $resId,
                sprintf('Reserved "%s" for %s (status: %s)', $book['title'], $member['member_code'], $status),
                get_client_ip()
            );

            $pdo->commit();
            $rStmt = $pdo->prepare('SELECT * FROM reservations WHERE id = ? LIMIT 1');
            $rStmt->execute([$resId]);
            json_response(['reservation' => format_reservation_row($rStmt->fetch())], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    if ($method === 'PATCH' && preg_match('#^/reservations/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        $id = (int) $m[1];
        $body = json_body();
        $status = (string) ($body['status'] ?? '');
        $isAdmin = ($session['role'] ?? '') === 'admin';

        $stmt = $pdo->prepare('SELECT * FROM reservations WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $resRec = $stmt->fetch();
        if (!$resRec) {
            json_error('Reservation not found.', 404);
        }
        $mStmt = $pdo->prepare('SELECT * FROM members WHERE id = ? LIMIT 1');
        $mStmt->execute([(int) $resRec['member_id']]);
        $member = $mStmt->fetch();

        if (!$isAdmin && (!$member || (int) $member['user_id'] !== (int) $session['userId'] || $status !== 'cancelled')) {
            json_error('Not authorized to modify this reservation.', 403);
        }

        $nowTs = time();
        $nowSql = gmdate('Y-m-d H:i:s', $nowTs);
        $settings = load_settings($pdo);

        $pdo->beginTransaction();
        try {
            if ($status === 'cancelled' || $status === 'expired') {
                $releasedCopyId = $resRec['assigned_copy_id'] ? (int) $resRec['assigned_copy_id'] : null;
                $pdo->prepare('UPDATE reservations SET status = ?, assigned_copy_id = NULL WHERE id = ?')
                    ->execute([$status, $id]);

                if ($releasedCopyId) {
                    $nStmt = $pdo->prepare(
                        "SELECT r.*, m.user_id AS member_user_id, b.title AS book_title
                         FROM reservations r
                         JOIN members m ON m.id = r.member_id
                         JOIN books b ON b.id = r.book_id
                         WHERE r.book_id = ? AND r.status IN ('queued', 'pending')
                         ORDER BY r.queue_position ASC, r.id ASC LIMIT 1"
                    );
                    $nStmt->execute([(int) $resRec['book_id']]);
                    $nextInQueue = $nStmt->fetch();

                    $cStmt = $pdo->prepare('SELECT * FROM book_copies WHERE id = ? LIMIT 1');
                    $cStmt->execute([$releasedCopyId]);
                    $copy = $cStmt->fetch();

                    if ($copy && $nextInQueue) {
                        $expSql = gmdate('Y-m-d H:i:s', $nowTs + ((int) $settings['reservationPickupHours'] * 3600));
                        $pdo->prepare("UPDATE reservations SET status = 'ready_for_pickup', assigned_copy_id = ?, queue_position = 0, expires_at = ? WHERE id = ?")
                            ->execute([$releasedCopyId, $expSql, (int) $nextInQueue['id']]);
                        $pdo->prepare("UPDATE book_copies SET copy_status = 'reserved', updated_at = ? WHERE id = ?")
                            ->execute([$nowSql, $releasedCopyId]);

                        create_notification(
                            $pdo,
                            (int) $nextInQueue['member_user_id'],
                            'Reserved Book Ready for Pickup',
                            sprintf('Copy %s of "%s" is now held for you.', $copy['accession_number'], $nextInQueue['book_title']),
                            'reservation_ready',
                            'reservation',
                            (int) $nextInQueue['id']
                        );
                    } elseif ($copy && $copy['copy_status'] === 'reserved') {
                        $pdo->prepare("UPDATE book_copies SET copy_status = 'available', updated_at = ? WHERE id = ?")
                            ->execute([$nowSql, $releasedCopyId]);
                    }
                }
            } elseif ($isAdmin && $status === 'ready_for_pickup') {
                $avStmt = $pdo->prepare("SELECT * FROM book_copies WHERE book_id = ? AND copy_status = 'available' ORDER BY id ASC LIMIT 1");
                $avStmt->execute([(int) $resRec['book_id']]);
                $availCopy = $avStmt->fetch();
                if (!$availCopy) {
                    $pdo->rollBack();
                    json_error('No available copy to assign for pickup.', 400);
                }
                $expSql = gmdate('Y-m-d H:i:s', $nowTs + ((int) $settings['reservationPickupHours'] * 3600));
                $pdo->prepare("UPDATE book_copies SET copy_status = 'reserved', updated_at = ? WHERE id = ?")
                    ->execute([$nowSql, (int) $availCopy['id']]);
                $pdo->prepare("UPDATE reservations SET status = 'ready_for_pickup', assigned_copy_id = ?, queue_position = 0, expires_at = ? WHERE id = ?")
                    ->execute([(int) $availCopy['id'], $expSql, $id]);
            } elseif ($isAdmin && $status === 'fulfilled') {
                $pdo->prepare("UPDATE reservations SET status = 'fulfilled', fulfilled_at = ? WHERE id = ?")
                    ->execute([$nowSql, $id]);
            }

            append_audit_log($pdo, (int) $session['userId'], 'RESERVATION_UPDATED', 'reservation', $id, "Updated reservation #{$id} status to {$status}", get_client_ip());
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $stmt->execute([$id]);
        json_response(['reservation' => format_reservation_row($stmt->fetch())]);
    }

    // ==================== LIBRARY APPOINTMENTS ====================
    if ($method === 'GET' && $path === '/appointments/slots') {
        require_auth();
        $dateStr = trim((string) ($_GET['date'] ?? gmdate('Y-m-d')));
        $settings = load_settings($pdo);

        $tzManila = new DateTimeZone(APP_TIMEZONE);
        $tzUtc = new DateTimeZone('UTC');
        $target = new DateTimeImmutable($dateStr . ' 12:00:00', $tzManila);
        $dayOfWeek = (int) $target->format('w'); // 0=Sun..6=Sat
        $isOperatingDay = in_array($dayOfWeek, $settings['appointmentOperatingDays'], true);
        $slotMinutes = max(15, (int) $settings['appointmentSlotMinutes']);
        $capacity = max(1, (int) $settings['appointmentSlotCapacity']);

        $activeAppts = $pdo->query(
            "SELECT appointment_start, appointment_end FROM appointments WHERE status NOT IN ('rejected', 'cancelled', 'no_show')"
        )->fetchAll();

        $slots = [];
        if ($isOperatingDay) {
            for ($mins = 9 * 60; $mins < 17 * 60; $mins += $slotMinutes) {
                $sh = str_pad((string) intdiv($mins, 60), 2, '0', STR_PAD_LEFT);
                $sm = str_pad((string) ($mins % 60), 2, '0', STR_PAD_LEFT);
                $endMins = $mins + $slotMinutes;
                $eh = str_pad((string) intdiv($endMins, 60), 2, '0', STR_PAD_LEFT);
                $em = str_pad((string) ($endMins % 60), 2, '0', STR_PAD_LEFT);

                $startLocal = new DateTimeImmutable("{$dateStr} {$sh}:{$sm}:00", $tzManila);
                $endLocal = new DateTimeImmutable("{$dateStr} {$eh}:{$em}:00", $tzManila);
                $startSql = $startLocal->setTimezone($tzUtc)->format('Y-m-d H:i:s');
                $endSql = $endLocal->setTimezone($tzUtc)->format('Y-m-d H:i:s');

                $booked = 0;
                foreach ($activeAppts as $a) {
                    if ($a['appointment_start'] < $endSql && $a['appointment_end'] > $startSql) {
                        $booked++;
                    }
                }

                $slots[] = [
                    'startIso' => $startLocal->setTimezone($tzUtc)->format('Y-m-d\TH:i:s.000\Z'),
                    'endIso' => $endLocal->setTimezone($tzUtc)->format('Y-m-d\TH:i:s.000\Z'),
                    'label' => "{$sh}:{$sm} – {$eh}:{$em} PHT",
                    'booked' => $booked,
                    'remaining' => max(0, $capacity - $booked),
                ];
            }
        }

        json_response([
            'date' => $dateStr,
            'timezone' => $settings['timezone'],
            'isOperatingDay' => $isOperatingDay,
            'purposes' => $settings['appointmentPurposes'],
            'slots' => $slots,
        ]);
    }

    if ($method === 'GET' && $path === '/appointments') {
        $session = require_auth();
        $isAdmin = ($session['role'] ?? '') === 'admin';
        $myMember = !$isAdmin ? get_borrower_member($pdo, (int) $session['userId']) : null;
        if (!$isAdmin && !$myMember) {
            json_response(['appointments' => []]);
        }

        $sql = 'SELECT a.*, m.member_code, m.first_name, m.middle_name, m.last_name
                FROM appointments a JOIN members m ON m.id = a.member_id';
        $params = [];
        if (!$isAdmin) {
            $sql .= ' WHERE a.member_id = ?';
            $params[] = (int) $myMember['id'];
        }
        $sql .= ' ORDER BY a.appointment_start DESC, a.id DESC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        $items = array_map(function ($a) use ($pdo) {
            $row = format_appointment_row($a);
            $row['memberCode'] = (string) $a['member_code'];
            $row['memberName'] = get_member_display_name_row($a);
            $row['reviewerName'] = $a['reviewed_by'] !== null ? get_user_display_name($pdo, (int) $a['reviewed_by']) : null;
            return $row;
        }, $stmt->fetchAll());

        json_response(['appointments' => $items]);
    }

    if ($method === 'POST' && $path === '/appointments') {
        $session = require_auth();
        require_csrf($session);
        $body = json_body();
        $purpose = trim((string) ($body['purpose'] ?? ''));
        $startRaw = (string) ($body['appointmentStart'] ?? '');
        $endRaw = (string) ($body['appointmentEnd'] ?? '');
        $studentNote = trim((string) ($body['studentNote'] ?? '')) ?: null;
        $reqMemberId = !empty($body['memberId']) ? (int) $body['memberId'] : null;
        $isAdmin = ($session['role'] ?? '') === 'admin';

        if ($purpose === '' || $startRaw === '' || $endRaw === '') {
            json_error('Appointment purpose, start time, and end time are required.', 400);
        }

        $startSql = iso_to_utc_sql($startRaw);
        $endSql = iso_to_utc_sql($endRaw);
        if (!$startSql || !$endSql) {
            json_error('Invalid appointment time format.', 400);
        }

        if ($isAdmin && $reqMemberId) {
            $mStmt = $pdo->prepare('SELECT * FROM members WHERE id = ? LIMIT 1');
            $mStmt->execute([$reqMemberId]);
            $member = $mStmt->fetch();
        } else {
            $member = get_borrower_member($pdo, (int) $session['userId']);
        }
        if (!$member) {
            json_error('Member profile not found.', 404);
        }
        $memberId = (int) $member['id'];

        $settings = load_settings($pdo);
        $ovStmt = $pdo->prepare(
            "SELECT member_id FROM appointments
             WHERE status NOT IN ('rejected', 'cancelled', 'no_show')
               AND appointment_start < ? AND appointment_end > ?"
        );
        $ovStmt->execute([$endSql, $startSql]);
        $overlapping = $ovStmt->fetchAll();

        if (count($overlapping) >= $settings['appointmentSlotCapacity']) {
            json_error('This appointment slot is already at full capacity. Please select another slot.', 409);
        }
        foreach ($overlapping as $ov) {
            if ((int) $ov['member_id'] === $memberId) {
                json_error('You already have a booking in this time slot.', 409);
            }
        }

        $nowSql = now_utc_sql();
        $status = $isAdmin ? 'approved' : 'pending';
        $reviewedBy = $isAdmin ? (int) $session['userId'] : null;

        $pdo->prepare(
            'INSERT INTO appointments (member_id, purpose, appointment_start, appointment_end, status, student_note, reviewed_by, staff_note, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)'
        )->execute([$memberId, $purpose, $startSql, $endSql, $status, $studentNote, $reviewedBy, $nowSql, $nowSql]);
        $apptId = (int) $pdo->lastInsertId();

        if (!$isAdmin) {
            $mName = get_member_display_name_row($member);
            foreach ($pdo->query("SELECT id FROM users WHERE role = 'admin'")->fetchAll() as $adm) {
                create_notification(
                    $pdo,
                    (int) $adm['id'],
                    'New Library Appointment Request',
                    sprintf('%s requested %s on %s.', $mName, $purpose, substr($startSql, 0, 10)),
                    'appointment_request',
                    'appointment',
                    $apptId
                );
            }
        }

        append_audit_log($pdo, (int) $session['userId'], 'APPOINTMENT_CREATED', 'appointment', $apptId, "Booked {$purpose} at {$startRaw}", get_client_ip());

        $aStmt = $pdo->prepare('SELECT * FROM appointments WHERE id = ? LIMIT 1');
        $aStmt->execute([$apptId]);
        json_response(['appointment' => format_appointment_row($aStmt->fetch())], 201);
    }

    if ($method === 'PATCH' && preg_match('#^/appointments/(\d+)$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        $id = (int) $m[1];
        $body = json_body();
        $isAdmin = ($session['role'] ?? '') === 'admin';

        $stmt = $pdo->prepare('SELECT * FROM appointments WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $appt = $stmt->fetch();
        if (!$appt) {
            json_error('Appointment not found.', 404);
        }

        $mStmt = $pdo->prepare('SELECT * FROM members WHERE id = ? LIMIT 1');
        $mStmt->execute([(int) $appt['member_id']]);
        $member = $mStmt->fetch();

        $reqStatus = $body['status'] ?? null;
        if (!$isAdmin) {
            if (!$member || (int) $member['user_id'] !== (int) $session['userId']) {
                json_error('Access denied.', 403);
            }
            if ($reqStatus !== 'cancelled' && $reqStatus !== 'reschedule_requested') {
                json_error('Borrowers may only cancel or request rescheduling.', 403);
            }
        }

        $startSql = $appt['appointment_start'];
        $endSql = $appt['appointment_end'];
        if (!empty($body['appointmentStart']) && !empty($body['appointmentEnd'])) {
            $sSql = iso_to_utc_sql((string) $body['appointmentStart']);
            $eSql = iso_to_utc_sql((string) $body['appointmentEnd']);
            if ($sSql && $eSql) {
                $settings = load_settings($pdo);
                $ovStmt = $pdo->prepare(
                    "SELECT COUNT(*) FROM appointments
                     WHERE id <> ? AND status NOT IN ('rejected', 'cancelled', 'no_show')
                       AND appointment_start < ? AND appointment_end > ?"
                );
                $ovStmt->execute([$id, $eSql, $sSql]);
                if ((int) $ovStmt->fetchColumn() >= $settings['appointmentSlotCapacity']) {
                    json_error('Target appointment slot is full.', 409);
                }
                $startSql = $sSql;
                $endSql = $eSql;
            }
        }

        $status = $reqStatus ? (string) $reqStatus : (string) $appt['status'];
        $staffNote = ($isAdmin && array_key_exists('staffNote', $body))
            ? (trim((string) ($body['staffNote'] ?? '')) ?: null)
            : $appt['staff_note'];
        $reviewedBy = $isAdmin ? (int) $session['userId'] : ($appt['reviewed_by'] !== null ? (int) $appt['reviewed_by'] : null);
        $nowSql = now_utc_sql();

        $pdo->prepare(
            'UPDATE appointments SET appointment_start = ?, appointment_end = ?, status = ?, staff_note = ?, reviewed_by = ?, updated_at = ? WHERE id = ?'
        )->execute([$startSql, $endSql, $status, $staffNote, $reviewedBy, $nowSql, $id]);

        if ($member && $isAdmin) {
            create_notification(
                $pdo,
                (int) $member['user_id'],
                'Appointment Status Updated',
                sprintf('Your %s appointment is now "%s". %s', $appt['purpose'], str_replace('_', ' ', $status), $staffNote ?? ''),
                'appointment_update',
                'appointment',
                $id
            );
        }
        append_audit_log($pdo, (int) $session['userId'], 'APPOINTMENT_UPDATED', 'appointment', $id, "Appointment #{$id} updated to {$status}", get_client_ip());

        $stmt->execute([$id]);
        json_response(['appointment' => format_appointment_row($stmt->fetch())]);
    }

    // ==================== FINES & PAYMENTS ====================
    if ($method === 'GET' && $path === '/fines') {
        $session = require_auth();
        $isAdmin = ($session['role'] ?? '') === 'admin';
        $myMember = !$isAdmin ? get_borrower_member($pdo, (int) $session['userId']) : null;
        if (!$isAdmin && !$myMember) {
            json_response(['fines' => []]);
        }

        $sql = 'SELECT f.*, m.member_code, m.first_name, m.middle_name, m.last_name,
                       l.transaction_code, b.title AS book_title
                FROM fines f
                JOIN members m ON m.id = f.member_id
                LEFT JOIN loans l ON l.id = f.loan_id
                LEFT JOIN book_copies bc ON bc.id = l.copy_id
                LEFT JOIN books b ON b.id = bc.book_id';
        $params = [];
        if (!$isAdmin) {
            $sql .= ' WHERE f.member_id = ?';
            $params[] = (int) $myMember['id'];
        }
        $sql .= ' ORDER BY f.created_at DESC, f.id DESC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $fineRows = $stmt->fetchAll();

        $paymentsByFine = [];
        if (count($fineRows) > 0) {
            $fineIds = array_map(fn($f) => (int) $f['id'], $fineRows);
            $ph = implode(',', array_fill(0, count($fineIds), '?'));
            $pStmt = $pdo->prepare("SELECT * FROM payments WHERE fine_id IN ($ph) ORDER BY paid_at DESC, id DESC");
            $pStmt->execute($fineIds);
            foreach ($pStmt->fetchAll() as $p) {
                $pr = format_payment_row($p);
                $pr['recordedByName'] = get_user_display_name($pdo, (int) $p['recorded_by']);
                $paymentsByFine[(int) $p['fine_id']][] = $pr;
            }
        }

        $fines = array_map(function ($f) use ($paymentsByFine) {
            $row = format_fine_row($f);
            $row['memberCode'] = (string) $f['member_code'];
            $row['memberName'] = get_member_display_name_row($f);
            $row['transactionCode'] = $f['transaction_code'] ? (string) $f['transaction_code'] : 'Manual Assessment';
            $row['bookTitle'] = $f['book_title'] ? (string) $f['book_title'] : '—';
            $row['payments'] = $paymentsByFine[(int) $f['id']] ?? [];
            return $row;
        }, $fineRows);

        json_response(['fines' => $fines]);
    }

    if ($method === 'POST' && $path === '/fines/manual') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();

        $memberId = (int) ($body['memberId'] ?? 0);
        $amount = to_currency($body['amount'] ?? 0);
        $fineType = (string) ($body['fineType'] ?? 'manual_adjustment');
        if (!in_array($fineType, ['damaged', 'lost', 'manual_adjustment', 'overdue'], true)) {
            $fineType = 'manual_adjustment';
        }
        $reason = trim((string) ($body['reason'] ?? ''));

        if (!$memberId || $amount <= 0 || $reason === '') {
            json_error('Member, positive amount, and reason are required.', 400);
        }

        $mStmt = $pdo->prepare('SELECT * FROM members WHERE id = ? LIMIT 1');
        $mStmt->execute([$memberId]);
        $member = $mStmt->fetch();
        if (!$member) {
            json_error('Member not found.', 404);
        }

        $nowSql = now_utc_sql();
        $pdo->prepare(
            "INSERT INTO fines (loan_id, member_id, fine_type, amount, amount_paid, balance, status, reason, adjusted_by, adjusted_at, created_at)
             VALUES (NULL, ?, ?, ?, 0.00, ?, 'unpaid', ?, ?, ?, ?)"
        )->execute([$memberId, $fineType, $amount, $amount, $reason, (int) $session['userId'], $nowSql, $nowSql]);
        $fineId = (int) $pdo->lastInsertId();

        create_notification(
            $pdo,
            (int) $member['user_id'],
            'Library Fee Assessed',
            sprintf('A ₱%.2f charge was added to your account: %s', $amount, $reason),
            'fine_assessed',
            'fine',
            $fineId
        );
        append_audit_log(
            $pdo,
            (int) $session['userId'],
            'MANUAL_FINE_CREATED',
            'fine',
            $fineId,
            sprintf('Assessed ₱%.2f (%s) to %s: %s', $amount, $fineType, $member['member_code'], $reason),
            get_client_ip()
        );

        $fStmt = $pdo->prepare('SELECT * FROM fines WHERE id = ? LIMIT 1');
        $fStmt->execute([$fineId]);
        json_response(['fine' => format_fine_row($fStmt->fetch())], 201);
    }

    if ($method === 'POST' && preg_match('#^/fines/(\d+)/adjust$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $id = (int) $m[1];
        $body = json_body();
        $action = (string) ($body['action'] ?? '');
        $cleanReason = trim((string) ($body['reason'] ?? ''));

        if ($cleanReason === '') {
            json_error('An adjustment or waiver reason is required.', 400);
        }

        $fStmt = $pdo->prepare('SELECT * FROM fines WHERE id = ? LIMIT 1');
        $fStmt->execute([$id]);
        $fine = $fStmt->fetch();
        if (!$fine) {
            json_error('Fine not found.', 404);
        }

        $amount = (float) $fine['amount'];
        $amountPaid = (float) $fine['amount_paid'];
        $balance = (float) $fine['balance'];
        $status = (string) $fine['status'];

        if ($action === 'waive') {
            $balance = 0.0;
            $status = 'waived';
        } elseif ($action === 'dispute') {
            $status = 'disputed';
        } elseif ($action === 'adjust') {
            $val = to_currency($body['newAmount'] ?? 0);
            if ($val < $amountPaid) {
                json_error('Adjusted amount cannot be less than the amount already paid.', 400);
            }
            $amount = $val;
            $balance = to_currency($val - $amountPaid);
            $status = $balance <= 0 ? 'paid' : ($amountPaid > 0 ? 'partially_paid' : 'unpaid');
        } else {
            json_error('Invalid adjustment action.', 400);
        }

        $nowSql = now_utc_sql();
        $newReason = "{$fine['reason']} | Staff Note: {$cleanReason}";
        $pdo->prepare(
            'UPDATE fines SET amount = ?, balance = ?, status = ?, adjusted_by = ?, adjusted_at = ?, reason = ? WHERE id = ?'
        )->execute([$amount, $balance, $status, (int) $session['userId'], $nowSql, $newReason, $id]);

        append_audit_log($pdo, (int) $session['userId'], 'FINE_' . strtoupper($action), 'fine', $id, "Fine #{$id} {$action}: {$cleanReason}", get_client_ip());

        $fStmt->execute([$id]);
        json_response(['fine' => format_fine_row($fStmt->fetch())]);
    }

    if ($method === 'POST' && preg_match('#^/fines/(\d+)/payments$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $fineId = (int) $m[1];
        $body = json_body();

        $amount = to_currency($body['amount'] ?? 0);
        $paymentMethod = (string) ($body['paymentMethod'] ?? 'cash');
        if (!in_array($paymentMethod, ['cash', 'bank_transfer_verified', 'digital_wallet_pending', 'waiver_credit'], true)) {
            $paymentMethod = 'cash';
        }
        $referenceNumber = trim((string) ($body['referenceNumber'] ?? '')) ?: null;
        $notes = trim((string) ($body['notes'] ?? '')) ?: null;

        if ($amount <= 0) {
            json_error('Payment amount must be greater than zero.', 400);
        }

        $pdo->beginTransaction();
        try {
            $fStmt = $pdo->prepare('SELECT * FROM fines WHERE id = ? LIMIT 1');
            $fStmt->execute([$fineId]);
            $fine = $fStmt->fetch();
            if (!$fine) {
                $pdo->rollBack();
                json_error('Fine not found.', 404);
            }
            if (in_array($fine['status'], ['paid', 'waived'], true)) {
                $pdo->rollBack();
                json_error('This fine is already settled.', 400);
            }
            if ($amount > (float) $fine['balance']) {
                $pdo->rollBack();
                json_error(sprintf('Payment (₱%.2f) exceeds remaining balance (₱%.2f).', $amount, (float) $fine['balance']), 400);
            }

            $nextPay = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM payments')->fetchColumn();
            $tempRcp = sprintf('RCP-2026-%04d', $nextPay);
            $paymentStatus = $paymentMethod === 'digital_wallet_pending' ? 'pending_verification' : 'verified';
            $nowSql = now_utc_sql();

            $pdo->prepare(
                'INSERT INTO payments (receipt_number, fine_id, amount, payment_method, reference_number, recorded_by, payment_status, paid_at, notes)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$tempRcp, $fineId, $amount, $paymentMethod, $referenceNumber, (int) $session['userId'], $paymentStatus, $nowSql, $notes]);
            $payId = (int) $pdo->lastInsertId();
            $receiptNumber = sprintf('RCP-2026-%04d', $payId);
            if ($receiptNumber !== $tempRcp) {
                $pdo->prepare('UPDATE payments SET receipt_number = ? WHERE id = ?')->execute([$receiptNumber, $payId]);
            }

            if ($paymentStatus === 'verified') {
                $newPaid = to_currency((float) $fine['amount_paid'] + $amount);
                $newBal = to_currency(max(0, (float) $fine['amount'] - $newPaid));
                $newStatus = $newBal <= 0 ? 'paid' : 'partially_paid';
                $pdo->prepare('UPDATE fines SET amount_paid = ?, balance = ?, status = ? WHERE id = ?')
                    ->execute([$newPaid, $newBal, $newStatus, $fineId]);
            } else {
                $newBal = to_currency($fine['balance']);
            }

            $mStmt = $pdo->prepare('SELECT user_id FROM members WHERE id = ? LIMIT 1');
            $mStmt->execute([(int) $fine['member_id']]);
            if ($mem = $mStmt->fetch()) {
                create_notification(
                    $pdo,
                    (int) $mem['user_id'],
                    'Fine Payment Recorded',
                    sprintf('Payment of ₱%.2f (%s) recorded. Remaining balance: ₱%.2f.', $amount, $receiptNumber, $newBal),
                    'payment_recorded',
                    'fine',
                    $fineId
                );
            }

            append_audit_log(
                $pdo,
                (int) $session['userId'],
                'PAYMENT_RECORDED',
                'payment',
                $payId,
                sprintf('Recorded %s payment %s of ₱%.2f for fine #%d', $paymentMethod, $receiptNumber, $amount, $fineId),
                get_client_ip()
            );

            $pdo->commit();

            $pStmt = $pdo->prepare('SELECT * FROM payments WHERE id = ? LIMIT 1');
            $pStmt->execute([$payId]);
            $fStmt->execute([$fineId]);
            json_response([
                'payment' => format_payment_row($pStmt->fetch()),
                'fine' => format_fine_row($fStmt->fetch()),
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    // Borrower: Submit cash slip or digital payment for own fine
    if ($method === 'POST' && preg_match('#^/fines/(\d+)/pay$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        $fineId = (int) $m[1];
        $body = json_body();

        $amount = to_currency($body['amount'] ?? 0);
        $payMethod = trim((string) ($body['method'] ?? ''));
        $channel = trim((string) ($body['channel'] ?? ''));
        $referenceNumber = trim((string) ($body['referenceNumber'] ?? '')) ?: null;
        $notes = trim((string) ($body['notes'] ?? '')) ?: null;

        if ($amount <= 0) {
            json_error('Payment amount must be greater than zero.', 400);
        }
        if ($payMethod !== 'cash' && $payMethod !== 'digital') {
            json_error('Payment method must be cash or digital.', 400);
        }
        if ($payMethod === 'digital' && !$referenceNumber) {
            json_error('Please enter the transaction reference number for digital payment.', 400);
        }

        $member = get_borrower_member($pdo, (int) $session['userId']);
        if (!$member) {
            json_error('Borrower profile not found.', 404);
        }

        $pdo->beginTransaction();
        try {
            $fStmt = $pdo->prepare('SELECT * FROM fines WHERE id = ? LIMIT 1');
            $fStmt->execute([$fineId]);
            $fine = $fStmt->fetch();
            if (!$fine) {
                $pdo->rollBack();
                json_error('Fine not found.', 404);
            }
            if ((int) $fine['member_id'] !== (int) $member['id']) {
                $pdo->rollBack();
                json_error('You can only pay fines on your own account.', 403);
            }
            if (in_array($fine['status'], ['paid', 'waived'], true)) {
                $pdo->rollBack();
                json_error('This fine is already settled.', 400);
            }

            $pendStmt = $pdo->prepare("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE fine_id = ? AND payment_status = 'pending_verification'");
            $pendStmt->execute([$fineId]);
            $pendingSum = to_currency($pendStmt->fetchColumn());
            $maxPayable = to_currency(max(0, (float) $fine['balance'] - $pendingSum));

            if ($maxPayable <= 0) {
                $pdo->rollBack();
                json_error('This fine already has a pending payment awaiting desk verification.', 400);
            }
            if ($amount > $maxPayable) {
                $pdo->rollBack();
                json_error(sprintf('Amount (₱%.2f) exceeds available payable balance (₱%.2f).', $amount, $maxPayable), 400);
            }

            $nextPay = (int) $pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM payments')->fetchColumn();
            $tempRcp = sprintf('RCP-2026-%04d', $nextPay);
            $dbMethod = $payMethod === 'cash' ? 'cash' : 'digital_wallet_pending';
            $channelLabel = $payMethod === 'digital' ? ($channel ?: 'Digital Wallet') : 'Circulation Desk Cash';
            $combinedNote = implode(' · ', array_filter([$channelLabel, $notes])) ?: null;
            $nowSql = now_utc_sql();

            $pdo->prepare(
                "INSERT INTO payments (receipt_number, fine_id, amount, payment_method, reference_number, recorded_by, payment_status, paid_at, notes)
                 VALUES (?, ?, ?, ?, ?, ?, 'pending_verification', ?, ?)"
            )->execute([$tempRcp, $fineId, $amount, $dbMethod, $referenceNumber, (int) $session['userId'], $nowSql, $combinedNote]);
            $payId = (int) $pdo->lastInsertId();
            $receiptNumber = sprintf('RCP-2026-%04d', $payId);
            $finalRef = $payMethod === 'cash' ? ($referenceNumber ?: "DESK-{$receiptNumber}") : $referenceNumber;

            $pdo->prepare('UPDATE payments SET receipt_number = ?, reference_number = ? WHERE id = ?')
                ->execute([$receiptNumber, $finalRef, $payId]);

            $borrowerName = get_member_display_name_row($member);
            foreach ($pdo->query("SELECT id FROM users WHERE role = 'admin' AND account_status = 'active'")->fetchAll() as $adm) {
                create_notification(
                    $pdo,
                    (int) $adm['id'],
                    'Borrower Fine Payment Submitted',
                    sprintf('%s (%s) submitted a %s payment of ₱%.2f (%s) for verification.', $borrowerName, $member['member_code'], $channelLabel, $amount, $receiptNumber),
                    'payment_submitted',
                    'fine',
                    $fineId
                );
            }

            create_notification(
                $pdo,
                (int) $member['user_id'],
                $payMethod === 'cash' ? 'Cash Payment Slip Created' : 'Digital Payment Submitted',
                $payMethod === 'cash'
                    ? sprintf('Cash payment slip %s for ₱%.2f created. Present this reference at the Circulation Desk.', $receiptNumber, $amount)
                    : sprintf('Digital payment %s (Ref: %s) for ₱%.2f submitted for admin verification.', $receiptNumber, $finalRef, $amount),
                'payment_submitted',
                'fine',
                $fineId
            );

            append_audit_log(
                $pdo,
                (int) $session['userId'],
                'BORROWER_PAYMENT_SUBMITTED',
                'payment',
                $payId,
                sprintf('%s submitted %s payment %s of ₱%.2f for fine #%d', $member['member_code'], $channelLabel, $receiptNumber, $amount, $fineId),
                get_client_ip()
            );

            $pdo->commit();
            $pStmt = $pdo->prepare('SELECT * FROM payments WHERE id = ? LIMIT 1');
            $pStmt->execute([$payId]);
            $fStmt->execute([$fineId]);
            json_response([
                'payment' => format_payment_row($pStmt->fetch()),
                'fine' => format_fine_row($fStmt->fetch()),
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    // Admin: Verify or void a pending fine payment
    if ($method === 'POST' && preg_match('#^/fines/payments/(\d+)/verify$#', $path, $m)) {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $paymentId = (int) $m[1];
        $body = json_body();
        $action = trim((string) ($body['action'] ?? ''));
        $note = trim((string) ($body['note'] ?? ''));

        if ($action !== 'verify' && $action !== 'void') {
            json_error('Action must be verify or void.', 400);
        }

        $pdo->beginTransaction();
        try {
            $pStmt = $pdo->prepare('SELECT * FROM payments WHERE id = ? LIMIT 1');
            $pStmt->execute([$paymentId]);
            $payment = $pStmt->fetch();
            if (!$payment) {
                $pdo->rollBack();
                json_error('Payment record not found.', 404);
            }
            if ($payment['payment_status'] !== 'pending_verification') {
                $pdo->rollBack();
                json_error('Only pending payments can be verified or voided.', 400);
            }

            $fStmt = $pdo->prepare('SELECT * FROM fines WHERE id = ? LIMIT 1');
            $fStmt->execute([(int) $payment['fine_id']]);
            $fine = $fStmt->fetch();
            if (!$fine) {
                $pdo->rollBack();
                json_error('Associated fine record not found.', 404);
            }

            $mStmt = $pdo->prepare('SELECT user_id FROM members WHERE id = ? LIMIT 1');
            $mStmt->execute([(int) $fine['member_id']]);
            $mem = $mStmt->fetch();

            $payAmt = to_currency($payment['amount']);
            if ($action === 'verify') {
                if ($fine['status'] === 'waived' || (float) $fine['balance'] <= 0) {
                    $pdo->rollBack();
                    json_error('Associated fine has no remaining balance.', 400);
                }
                if ($payAmt > (float) $fine['balance']) {
                    $pdo->rollBack();
                    json_error(sprintf('Payment amount (₱%.2f) exceeds current remaining balance (₱%.2f).', $payAmt, (float) $fine['balance']), 400);
                }

                $newNote = $note !== '' ? ($payment['notes'] ? "{$payment['notes']} · Verified: {$note}" : $note) : $payment['notes'];
                $pdo->prepare("UPDATE payments SET payment_status = 'verified', recorded_by = ?, notes = ? WHERE id = ?")
                    ->execute([(int) $session['userId'], $newNote, $paymentId]);

                $newPaid = to_currency((float) $fine['amount_paid'] + $payAmt);
                $newBal = to_currency(max(0, (float) $fine['amount'] - $newPaid));
                $newStatus = $newBal <= 0 ? 'paid' : 'partially_paid';
                $pdo->prepare('UPDATE fines SET amount_paid = ?, balance = ?, status = ? WHERE id = ?')
                    ->execute([$newPaid, $newBal, $newStatus, (int) $fine['id']]);

                if ($mem) {
                    create_notification(
                        $pdo,
                        (int) $mem['user_id'],
                        'Fine Payment Verified',
                        sprintf('Your payment %s of ₱%.2f has been verified. Remaining balance: ₱%.2f.', $payment['receipt_number'], $payAmt, $newBal),
                        'payment_verified',
                        'fine',
                        (int) $fine['id']
                    );
                }
                append_audit_log(
                    $pdo,
                    (int) $session['userId'],
                    'PAYMENT_VERIFIED',
                    'payment',
                    $paymentId,
                    sprintf('Verified payment %s (₱%.2f) for fine #%d', $payment['receipt_number'], $payAmt, (int) $fine['id']),
                    get_client_ip()
                );
            } else {
                $newNote = $note !== '' ? ($payment['notes'] ? "{$payment['notes']} · Voided: {$note}" : "Voided: {$note}") : $payment['notes'];
                $pdo->prepare("UPDATE payments SET payment_status = 'voided', recorded_by = ?, notes = ? WHERE id = ?")
                    ->execute([(int) $session['userId'], $newNote, $paymentId]);

                if ($mem) {
                    create_notification(
                        $pdo,
                        (int) $mem['user_id'],
                        'Fine Payment Voided',
                        sprintf('Your submitted payment %s of ₱%.2f could not be verified.%s', $payment['receipt_number'], $payAmt, $note ? " Reason: {$note}" : ''),
                        'payment_voided',
                        'fine',
                        (int) $fine['id']
                    );
                }
                append_audit_log(
                    $pdo,
                    (int) $session['userId'],
                    'PAYMENT_VOIDED',
                    'payment',
                    $paymentId,
                    sprintf('Voided payment %s (₱%.2f) for fine #%d%s', $payment['receipt_number'], $payAmt, (int) $fine['id'], $note ? ": {$note}" : ''),
                    get_client_ip()
                );
            }

            $pdo->commit();
            $pStmt->execute([$paymentId]);
            $fStmt->execute([(int) $fine['id']]);
            json_response([
                'payment' => format_payment_row($pStmt->fetch()),
                'fine' => format_fine_row($fStmt->fetch()),
            ]);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    // ==================== REPORTS & CSV EXPORT ====================
    if ($method === 'GET' && preg_match('#^/reports/([a-z-]+)$#', $path, $m)) {
        $session = require_auth();
        require_role($session, ['admin']);
        $type = $m[1];
        $nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $fromStr = trim((string) ($_GET['from'] ?? $nowUtc->modify('-90 days')->format('Y-m-d')));
        $toStr = trim((string) ($_GET['to'] ?? $nowUtc->format('Y-m-d')));
        $statusFilter = (string) ($_GET['status'] ?? 'all');

        json_response(build_report_data($pdo, $type, $fromStr, $toStr, $statusFilter));
    }

    if ($method === 'GET' && preg_match('#^/reports/([a-z-]+)/xlsx$#', $path, $m)) {
        $session = require_auth();
        require_role($session, ['admin']);
        $type = $m[1];
        $nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $fromStr = trim((string) ($_GET['from'] ?? $nowUtc->modify('-90 days')->format('Y-m-d')));
        $toStr = trim((string) ($_GET['to'] ?? $nowUtc->format('Y-m-d')));
        $statusFilter = (string) ($_GET['status'] ?? 'all');

        $report = build_report_data($pdo, $type, $fromStr, $toStr, $statusFilter);
        $tempFile = create_report_xlsx_file($report);
        $xlsxContents = file_get_contents($tempFile);
        if ($xlsxContents === false) {
            unlink($tempFile);
            throw new RuntimeException('Unable to read the generated XLSX report.');
        }
        unlink($tempFile);

        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header('Content-Disposition: attachment; filename="library_report_' . $type . '_' . gmdate('Ymd_His') . '.xlsx"');
        header('Content-Length: ' . strlen($xlsxContents));
        echo $xlsxContents;
        exit;
    }

    if ($method === 'GET' && preg_match('#^/reports/([a-z-]+)/csv$#', $path, $m)) {
        $session = require_auth();
        require_role($session, ['admin']);
        $type = $m[1];
        $nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $fromStr = trim((string) ($_GET['from'] ?? $nowUtc->modify('-90 days')->format('Y-m-d')));
        $toStr = trim((string) ($_GET['to'] ?? $nowUtc->format('Y-m-d')));
        $statusFilter = (string) ($_GET['status'] ?? 'all');

        $report = build_report_data($pdo, $type, $fromStr, $toStr, $statusFilter);
        $header = implode(',', array_map('csv_escape', $report['columns']));
        $lines = [$header];
        foreach ($report['rows'] as $row) {
            $line = [];
            foreach ($report['columns'] as $col) {
                $line[] = csv_escape($row[$col] ?? '');
            }
            $lines[] = implode(',', $line);
        }

        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="library_report_' . $type . '.csv"');
        echo implode("\n", $lines);
        exit;
    }

    // ==================== SETTINGS & AUDIT LOGS ====================
    if ($method === 'GET' && $path === '/settings') {
        $session = require_auth();
        require_role($session, ['admin']);
        json_response(['settings' => load_settings($pdo)]);
    }

    if ($method === 'PATCH' && $path === '/settings') {
        $session = require_auth();
        require_csrf($session);
        require_role($session, ['admin']);
        $body = json_body();

        $updates = [];
        $strMap = [
            'libraryName' => 'library_name',
            'libraryAddress' => 'library_address',
            'libraryEmail' => 'library_email',
            'libraryPhone' => 'library_phone',
            'operatingHours' => 'operating_hours',
            'timezone' => 'timezone',
        ];
        foreach ($strMap as $k => $dbKey) {
            if (!empty($body[$k])) {
                $updates[$dbKey] = trim((string) $body[$k]);
            }
        }
        if (isset($body['loanDurationDays'])) $updates['loan_duration_days'] = (string) max(1, (int) $body['loanDurationDays']);
        if (isset($body['maxActiveLoans'])) $updates['max_active_loans'] = (string) max(1, (int) $body['maxActiveLoans']);
        if (isset($body['maxRenewals'])) $updates['max_renewals'] = (string) max(0, (int) $body['maxRenewals']);
        if (isset($body['reservationLimit'])) $updates['reservation_limit'] = (string) max(1, (int) $body['reservationLimit']);
        if (isset($body['reservationPickupHours'])) $updates['reservation_pickup_hours'] = (string) max(12, (int) $body['reservationPickupHours']);
        if (isset($body['finePerDay'])) $updates['fine_per_day'] = number_format(max(0, (float) $body['finePerDay']), 2, '.', '');
        if (isset($body['maxFinePerLoan'])) $updates['max_fine_per_loan'] = number_format(max(0, (float) $body['maxFinePerLoan']), 2, '.', '');
        if (isset($body['fineGraceDays'])) $updates['fine_grace_days'] = (string) max(0, (int) $body['fineGraceDays']);
        if (isset($body['appointmentSlotMinutes'])) $updates['appointment_slot_minutes'] = (string) max(15, (int) $body['appointmentSlotMinutes']);
        if (isset($body['appointmentSlotCapacity'])) $updates['appointment_slot_capacity'] = (string) max(1, (int) $body['appointmentSlotCapacity']);
        if (isset($body['appointmentOperatingDays']) && is_array($body['appointmentOperatingDays'])) {
            $updates['appointment_operating_days'] = json_encode(array_map('intval', $body['appointmentOperatingDays']));
        }
        if (isset($body['registrationAutoApprove']) && is_bool($body['registrationAutoApprove'])) {
            $updates['registration_auto_approve'] = $body['registrationAutoApprove'] ? 'true' : 'false';
        }
        if (isset($body['publicCatalogueEnabled']) && is_bool($body['publicCatalogueEnabled'])) {
            $updates['public_catalogue_enabled'] = $body['publicCatalogueEnabled'] ? 'true' : 'false';
        }

        $nowSql = now_utc_sql();
        $upsert = $pdo->prepare(
            'INSERT INTO settings (setting_key, setting_value, updated_by, updated_at)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)'
        );
        foreach ($updates as $dbKey => $val) {
            $upsert->execute([$dbKey, $val, (int) $session['userId'], $nowSql]);
        }

        append_audit_log($pdo, (int) $session['userId'], 'SETTINGS_UPDATED', 'settings', null, 'Updated library policy and configuration settings', get_client_ip());
        json_response(['settings' => load_settings($pdo)]);
    }

    if ($method === 'GET' && $path === '/audit-logs') {
        $session = require_auth();
        require_role($session, ['admin']);

        $rows = $pdo->query('SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT 150')->fetchAll();
        $logs = array_map(fn($r) => [
            'id' => (int) $r['id'],
            'userId' => $r['user_id'] !== null ? (int) $r['user_id'] : null,
            'actorName' => $r['user_id'] !== null ? get_user_display_name($pdo, (int) $r['user_id']) : 'Visitor / System',
            'action' => (string) $r['action'],
            'entityType' => (string) $r['entity_type'],
            'entityId' => $r['entity_id'] !== null ? (string) $r['entity_id'] : null,
            'details' => (string) ($r['details'] ?? ''),
            'ipAddress' => (string) ($r['ip_address'] ?? '127.0.0.1'),
            'createdAt' => to_iso($r['created_at']),
        ], $rows);

        json_response(['logs' => $logs]);
    }

    return false;
}
