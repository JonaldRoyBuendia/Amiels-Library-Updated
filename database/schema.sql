-- ============================================================================
-- Amiel's Library — Normalized MySQL / MariaDB Database Schema (XAMPP Ready)
-- Charset: utf8mb4 / Collation: utf8mb4_unicode_ci
-- Timestamps stored in UTC; formatted in configured APP_TIMEZONE (Asia/Manila)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS library_management_system
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE library_management_system;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS settings;
DROP TABLE IF EXISTS support_tickets;
DROP TABLE IF EXISTS announcements;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS fines;
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS reservations;
DROP TABLE IF EXISTS loans;
DROP TABLE IF EXISTS borrow_requests;
DROP TABLE IF EXISTS book_copies;
DROP TABLE IF EXISTS book_authors;
DROP TABLE IF EXISTS books;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS librarian_profiles;
DROP TABLE IF EXISTS password_reset_codes;
DROP TABLE IF EXISTS members;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Central authentication & role-based access table (Admin & Borrower only)
CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  role ENUM('admin', 'borrower') NOT NULL DEFAULT 'borrower',
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  account_status ENUM('active', 'pending_approval', 'inactive', 'archived') NOT NULL DEFAULT 'active',
  profile_image VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_status (role, account_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_reset_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  code_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_password_reset_user (user_id, used_at, expires_at),
  CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Student / borrower profile records
CREATE TABLE members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  member_code VARCHAR(32) NOT NULL,
  student_number VARCHAR(64) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100) NULL,
  last_name VARCHAR(100) NOT NULL,
  contact_number VARCHAR(40) NOT NULL,
  course VARCHAR(120) NULL,
  year_level VARCHAR(40) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_members_user_id (user_id),
  UNIQUE KEY uq_members_code (member_code),
  UNIQUE KEY uq_members_student_number (student_number),
  KEY idx_members_name (last_name, first_name),
  CONSTRAINT fk_members_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Admin / staff profile records
CREATE TABLE librarian_profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  staff_code VARCHAR(32) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  contact_number VARCHAR(40) NOT NULL,
  department VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_librarian_user_id (user_id),
  UNIQUE KEY uq_librarian_staff_code (staff_code),
  CONSTRAINT fk_librarian_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Book subject categories
CREATE TABLE categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Bibliographic book title records (separated from physical copies)
CREATE TABLE books (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  isbn VARCHAR(32) NOT NULL,
  title VARCHAR(255) NOT NULL,
  subtitle VARCHAR(255) NULL,
  publisher VARCHAR(160) NOT NULL,
  publication_year SMALLINT UNSIGNED NOT NULL,
  edition VARCHAR(60) NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  description TEXT NULL,
  language VARCHAR(60) NOT NULL DEFAULT 'English',
  shelf_location VARCHAR(80) NOT NULL,
  cover_image VARCHAR(500) NULL,
  cover_accent VARCHAR(20) NOT NULL DEFAULT '#14263C',
  record_status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_books_isbn (isbn),
  KEY idx_books_title (title),
  KEY idx_books_category_status (category_id, record_status),
  CONSTRAINT fk_books_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Normalized authors per book title
CREATE TABLE book_authors (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  book_id BIGINT UNSIGNED NOT NULL,
  author_name VARCHAR(160) NOT NULL,
  author_order SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY idx_book_authors_book (book_id),
  KEY idx_book_authors_name (author_name),
  CONSTRAINT fk_book_authors_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Physical book copy inventory (each copy has its own accession number & status)
CREATE TABLE book_copies (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  book_id BIGINT UNSIGNED NOT NULL,
  accession_number VARCHAR(64) NOT NULL,
  shelf_location VARCHAR(80) NOT NULL,
  copy_status ENUM('available', 'borrowed', 'reserved', 'damaged', 'lost', 'maintenance') NOT NULL DEFAULT 'available',
  condition_status ENUM('excellent', 'good', 'fair', 'damaged', 'lost') NOT NULL DEFAULT 'good',
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_book_copies_accession (accession_number),
  KEY idx_book_copies_book_status (book_id, copy_status),
  CONSTRAINT fk_book_copies_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Student / borrower borrowing requests
CREATE TABLE borrow_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  held_copy_id BIGINT UNSIGNED NULL,
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('pending_approval', 'approved', 'rejected', 'ready_for_pickup', 'fulfilled', 'cancelled') NOT NULL DEFAULT 'pending_approval',
  decision_by BIGINT UNSIGNED NULL,
  decision_at DATETIME NULL,
  decision_note VARCHAR(255) NULL,
  PRIMARY KEY (id),
  KEY idx_borrow_requests_member_status (member_id, status),
  KEY idx_borrow_requests_book_status (book_id, status),
  CONSTRAINT fk_br_member FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_br_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_br_held_copy FOREIGN KEY (held_copy_id) REFERENCES book_copies (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_br_decision_by FOREIGN KEY (decision_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Physical check-out and return transactions
CREATE TABLE loans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transaction_code VARCHAR(32) NOT NULL,
  copy_id BIGINT UNSIGNED NOT NULL,
  member_id BIGINT UNSIGNED NOT NULL,
  borrow_request_id BIGINT UNSIGNED NULL,
  issued_by BIGINT UNSIGNED NOT NULL,
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_at DATETIME NOT NULL,
  returned_at DATETIME NULL,
  received_by BIGINT UNSIGNED NULL,
  return_condition ENUM('excellent', 'good', 'fair', 'damaged', 'lost') NULL,
  renewal_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('checked_out', 'returned', 'overdue', 'lost') NOT NULL DEFAULT 'checked_out',
  notes VARCHAR(255) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_loans_transaction_code (transaction_code),
  KEY idx_loans_member_status (member_id, status),
  KEY idx_loans_copy_status (copy_id, status),
  KEY idx_loans_due_status (due_at, status),
  KEY idx_loans_issued_at (issued_at),
  CONSTRAINT fk_loans_copy FOREIGN KEY (copy_id) REFERENCES book_copies (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_loans_member FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_loans_request FOREIGN KEY (borrow_request_id) REFERENCES borrow_requests (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_loans_issued_by FOREIGN KEY (issued_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_loans_received_by FOREIGN KEY (received_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Book title reservations and queue management
CREATE TABLE reservations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  assigned_copy_id BIGINT UNSIGNED NULL,
  queue_position INT UNSIGNED NOT NULL DEFAULT 1,
  status ENUM('pending', 'queued', 'ready_for_pickup', 'fulfilled', 'expired', 'cancelled') NOT NULL DEFAULT 'queued',
  reserved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NULL,
  fulfilled_at DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_reservations_book_status (book_id, status, queue_position),
  KEY idx_reservations_member_status (member_id, status),
  CONSTRAINT fk_res_member FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_res_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_res_copy FOREIGN KEY (assigned_copy_id) REFERENCES book_copies (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Library appointments
CREATE TABLE appointments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id BIGINT UNSIGNED NOT NULL,
  purpose VARCHAR(120) NOT NULL,
  appointment_start DATETIME NOT NULL,
  appointment_end DATETIME NOT NULL,
  status ENUM('pending', 'approved', 'rejected', 'reschedule_requested', 'completed', 'cancelled', 'no_show') NOT NULL DEFAULT 'pending',
  student_note VARCHAR(500) NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  staff_note VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_appointments_start_status (appointment_start, status),
  KEY idx_appointments_member (member_id),
  CONSTRAINT fk_appt_member FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_appt_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Assessed fines (strictly DECIMAL currency in PHP ₱)
CREATE TABLE fines (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  loan_id BIGINT UNSIGNED NULL,
  member_id BIGINT UNSIGNED NOT NULL,
  fine_type ENUM('overdue', 'damaged', 'lost', 'manual_adjustment') NOT NULL DEFAULT 'overdue',
  amount DECIMAL(10,2) NOT NULL,
  amount_paid DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  balance DECIMAL(10,2) NOT NULL,
  status ENUM('unpaid', 'partially_paid', 'paid', 'waived', 'disputed') NOT NULL DEFAULT 'unpaid',
  reason VARCHAR(255) NOT NULL,
  adjusted_by BIGINT UNSIGNED NULL,
  adjusted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_fines_member_status (member_id, status),
  KEY idx_fines_loan (loan_id),
  CONSTRAINT fk_fines_loan FOREIGN KEY (loan_id) REFERENCES loans (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_fines_member FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_fines_adjusted_by FOREIGN KEY (adjusted_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Immutable payment history ledger
CREATE TABLE payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  receipt_number VARCHAR(40) NOT NULL,
  fine_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  payment_method ENUM('cash', 'bank_transfer_verified', 'digital_wallet_pending', 'waiver_credit') NOT NULL DEFAULT 'cash',
  reference_number VARCHAR(80) NULL,
  recorded_by BIGINT UNSIGNED NOT NULL,
  payment_status ENUM('verified', 'pending_verification', 'voided') NOT NULL DEFAULT 'verified',
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notes VARCHAR(255) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payments_receipt (receipt_number),
  KEY idx_payments_fine (fine_id),
  CONSTRAINT fk_payments_fine FOREIGN KEY (fine_id) REFERENCES fines (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_payments_recorded_by FOREIGN KEY (recorded_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. In-app notifications
CREATE TABLE notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(60) NOT NULL,
  related_record_type VARCHAR(60) NULL,
  related_record_id BIGINT UNSIGNED NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user_read (user_id, is_read, created_at),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Library announcements
CREATE TABLE announcements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(180) NOT NULL,
  content TEXT NOT NULL,
  audience ENUM('all', 'borrowers', 'admins') NOT NULL DEFAULT 'all',
  published_by BIGINT UNSIGNED NOT NULL,
  published_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('published', 'archived') NOT NULL DEFAULT 'published',
  PRIMARY KEY (id),
  KEY idx_announcements_status_audience (status, audience),
  CONSTRAINT fk_announcements_publisher FOREIGN KEY (published_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Help / Support tickets
CREATE TABLE support_tickets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('open', 'in_progress', 'resolved', 'closed') NOT NULL DEFAULT 'open',
  assigned_to BIGINT UNSIGNED NULL,
  staff_reply TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_support_user_status (user_id, status),
  CONSTRAINT fk_support_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_support_assigned FOREIGN KEY (assigned_to) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Configurable policy and library metadata settings
CREATE TABLE settings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_key VARCHAR(100) NOT NULL,
  setting_value TEXT NOT NULL,
  updated_by BIGINT UNSIGNED NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_settings_key (setting_key),
  CONSTRAINT fk_settings_updated_by FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Security & administrative audit trail
CREATE TABLE audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(64) NULL,
  details TEXT NULL,
  ip_address VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_created (created_at),
  KEY idx_audit_entity (entity_type, entity_id),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
