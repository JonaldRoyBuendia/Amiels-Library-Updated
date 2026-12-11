# Amiel's Library — Library Management System (PHP 8 + MySQL + React)

A full-stack, role-based **Library Management System** powered by a **PHP 8 + PDO MySQL** backend and a book-styled **React + Tailwind CSS** frontend, ready for **XAMPP** (Apache + MariaDB/MySQL) with Philippine defaults (`₱` PHP currency, `Asia/Manila` PHT timezone, `+63` phone numbers, STI school email `@ortigas-cainta.sti.edu.ph`, and a Student ID format of `02000` followed by six digits).

## Implemented Features

- **Authentication & Role-Based Access Control (RBAC)**: Signed HTTP-only cookie sessions (`lms_session`), CSRF verification (`X-CSRF-Token`), PHP `password_hash()` (`PASSWORD_BCRYPT`) authentication, borrower self-registration with validated STI ID, school email, Philippine mobile number, approved course selection, and password requirements, show/hide password toggles, and server-enforced **Admin** / **Borrower** guards.
- **Admin Dashboard**: Live MySQL-derived KPI cards, Checkout vs. Return analytics chart, Overdue History table, Recent Check-outs table, and Top Books & New Arrivals panels.
- **Members & Admin Accounts**: Searchable/filterable borrower directory, Add/Edit Borrower, CSV Import/Export, Member History drawer, account activation/deactivation, and Admin account management.
- **Book Catalogue & Physical Copy Inventory**: Normalized bibliographic records and physical `book_copies`, validated cover image upload (`PNG`/`JPEG`/`WebP` stored in `/uploads`), full Book Details view modal, and archive/restore workflows.
- **Borrowing, Check-out, Renewal & Return Workflow**: Borrow requests -> Admin approval -> Transactional check-out -> Renewal -> Return inspection -> Automatic overdue fine calculation (`₱15.00/day`, `₱500.00` cap) & reservation queue promotion.
- **Reservations & Library Appointments**: Queue-based holds with expiry deadlines and configurable operating days/slot capacities (`Asia/Manila`).
- **Fines & Payments Ledger**: Borrower cash slip or digital payment submission (`GCash` / `Maya` / bank reference), Admin payment verification/voiding, manual fines/waivers, and printable payment receipts.
- **Reports, Notifications, Announcements, Support & Audit Trail**: Three Excel (`.xlsx`) and CSV reports: a complete book catalogue with copy statuses and conditions; user profiles with borrowing history, current/overdue loans, and fine balances; and a dated library activity log covering checkouts, returns, requests, reservations, appointments, fines, and payments. Also includes an admin notification center with click-through links to related records, announcements, support tickets, configurable policy settings, and audit logs.

---

## Building and Running on XAMPP (Windows)

If you received a built package, do not build the source yourself. Follow the
included `INSTALL-XAMPP.txt`; it has the recipient's setup steps.

1. **Install & Open XAMPP Control Panel**
   - Click **Start** next to **Apache** and **Start** next to **MySQL**.
2. **Create & Import the Database in phpMyAdmin**
   - Open `http://localhost/phpmyadmin` in your browser.
   - Click the **Import** tab at the top, select `database/schema.sql`, and click **Import** (this creates the `library_management_system` database and all 18 tables).
   - Click **Import** again, select `database/seed.sql`, and click **Import** (this loads the books, settings, and default accounts).
   - For an existing installation, do not re-import `database/seed.sql`; it contains fixed-ID sample records and is intended for a fresh database. Back up the database and use a migration tailored to the installation's current data.
   - To add profile photos to an existing database, run `ALTER TABLE users ADD COLUMN profile_image VARCHAR(500) NULL;` once in phpMyAdmin. Fresh imports of `database/schema.sql` already include this column.
   - For existing databases, create the password reset-code table by running:
     ```sql
     CREATE TABLE IF NOT EXISTS password_reset_codes (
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
     ```
   - Forgot-password verification is a **local demo only**: the server shows a 6-digit code in a popup, valid for 10 minutes with up to 5 attempts. The API rejects this visible-code flow unless both the host and client are loopback addresses. Do not expose it on a public server; production recovery requires verified email delivery.
3. **Build the Production Bundle (`dist/`)**
   - Open a terminal in the project folder and run:
     ```bash
     npm install
     npm run build
     ```
   - This creates a self-contained XAMPP package inside `dist/`, including the database scripts and setup guide. Local uploads and the developer's session key are excluded.
4. **Copy the Built `dist/` Files into XAMPP `htdocs`**
   - Create a folder named `amiels-library` inside your XAMPP `htdocs` directory (for example, `C:\xampp\htdocs\amiels-library\` on Windows).
   - Copy or zip **everything inside `dist/`** (NOT the raw project root), including hidden `.htaccess` files. Send this package to your friend; they do not need Node.js.
   - *(Optional)* To host at `http://localhost/` directly, copy the contents of `dist/` directly into `C:\xampp\htdocs\`, or point an Apache VirtualHost `DocumentRoot` to `dist/`.
5. **Configure MySQL Credentials (Only if changed)**
   - By default XAMPP MySQL uses host `127.0.0.1`, port `3306`, user `root`, and an empty password `""`.
   - If your XAMPP MySQL has a password or different port, update `api/config.php` (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`) inside your deployed folder.
6. **Open the App in Your Browser**
   - Visit `http://localhost/amiels-library/` (or `http://localhost/` if deployed to the root).
   - Always access the site via `http://localhost/...` rather than double-clicking `index.html` as a `file://` URL so Apache executes the PHP backend.

## Deploying the Frontend to Vercel

Vercel hosts the React frontend; the PHP API and MySQL database remain on a separate PHP host. The Vercel configuration currently proxies `/api/*` and `/uploads/*` to `https://amiels-library.rf.gd`. If the PHP host changes, update those destinations in `vercel.json`.

1. On the PHP host, create a MySQL database. In InfinityFree, select that database in phpMyAdmin and import edited copies of `database/schema.sql` and `database/seed.sql`: remove the schema file's `CREATE DATABASE` and `USE library_management_system` statements, and remove the seed file's `USE library_management_system` statement. If upgrading an existing database, run `ALTER TABLE users ADD COLUMN profile_image VARCHAR(500) NULL;` once instead. Import `database/seed.sql` only for a demo database.
2. Upload `api.php`, the `api/` directory, `uploads/`, and `public/.htaccess` to the PHP host's web root. Configure the database values in the hosted `api/config.php` using the host's MySQL details.
3. Before making the app public, change the seeded default passwords and use demo data only. Do not store real student records on free shared hosting.
   - The visible reset-code popup is disabled on public hosts. Configure a verified email-delivery flow before offering password recovery online.
4. Deploy the project to Vercel as `amiels-library` using the Vercel CLI (`npx vercel`) or connect a Git repository. The build command and `dist/` output directory are configured in `vercel.json`; Vercel builds omit the PHP backend files because those are served by the PHP host.
5. Test sign-in, API calls, and cover images on the Vercel URL. Keep the PHP host and its database available; Vercel's `/api/*` and `/uploads/*` rewrites depend on them.

---

## First Local Administrator

The public seed contains sample accounts with disabled passwords. To use admin features in a fresh local XAMPP installation:

1. Register your own test account in the app using valid local demo details.
2. In phpMyAdmin, select `library_management_system` and run:

   ```sql
   UPDATE users
   SET role = 'admin', account_status = 'active'
   WHERE email = 'your-registration-email';
   ```

Use demo data only. Do not add real student records, passwords, or personal uploads to this public repository.