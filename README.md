# Business Management System (Catering & Event Management)

An offline-first, local-storage **Business Management System** built for catering and event businesses using Next.js, Prisma ORM, and SQLite.

It manages **Quotations**, **Bills / Invoices & Part Payments**, **Event Calendar**, **Cash Book & Event Profit Tracking**, **Employee Attendance & Payroll**, **Menu Items & Categories**, **Company Branding**, **WhatsApp Sharing**, and **Automated Local + Google Drive Backups** protected by local single-admin authentication.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Key Features](#key-features)
- [Architecture & Security](#architecture--security)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started (Local Development & Production)](#getting-started-local-development--production)
- [Environment Variables (Google Drive Backup)](#environment-variables-google-drive-backup)
- [Database Schema Overview](#database-schema-overview)
- [Available Scripts](#available-scripts)
- [API Endpoints Reference](#api-endpoints-reference)

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 16 (App Router, Turbopack, Proxy auth) |
| **UI** | React 19, TypeScript 5, Tailwind CSS 4, Lucide Icons |
| **Database & ORM** | SQLite (`better-sqlite3`) + Prisma ORM 7 (`@prisma/adapter-better-sqlite3`) |
| **Forms** | React Hook Form |
| **Document Exports** | `html2pdf.js` (PDF), `docx` (Word `.docx`), `xlsx-js-style` (Styled Excel `.xlsx`), native `window.print()` |
| **Backup & Cloud** | `adm-zip`, `node-cron`, `googleapis` (Google Drive API v3 + OAuth 2.0) |

---

## Key Features

### 1. Dashboard (`/`)
- Live summary counters for **Quotations**, **Bills**, **Food Items**, **Categories**, and **Clients**.
- **Pending Bill Dues** summary card showing total outstanding balance and count of unpaid/partially paid bills.
- **Overall Cash Book** overview card showing all-time Income, Expense, and Net balance.
- **Backup Status** widget displaying latest local backup, latest Google Drive upload, pending upload count, and next scheduled backup.

### 2. Quotation Management (`/quotations`, `/quotations/new`, `/quotations/[id]`)
- Create **Catering + Decoration** or **Decoration Only** quotations via a unified `QuotationForm` component.
- **Multi-day & Multi-session support**: Configure multiple event dates, each with meal sessions, guest counts, and per-person rates.
- **Bilingual Menu Selection**: Pick items from Gujarati/English food catalogs, search items, add custom items, reorder items up/down, or load reusable **Menu Templates**.
- **One-Click Convert to Bill**: Convert any quotation directly into an itemized bill (`POST /api/quotations/[id]/convert-to-bill`) with linked tracking.
- **Profit per Event**: View linked bills, collected payments, linked Cash Book income/expenses, and Net Event Profit directly on the quotation detail page.
- **Export & Share**: Print, download **PDF** (`html2pdf.js`), download **Word (`.docx`)**, or share formatted summaries via **WhatsApp** (`wa.me`).

### 3. Billing & Payment Tracking (`/bills`, `/bills/new`, `/bills/[id]`)
- Generate itemized customer bills via a unified `BillForm` component with advance deduction, optional **GST**, and amount in words (`src/lib/amountInWords.ts`).
- **Multi-Payment Tracking (`BillPayment`)**: Record multiple part payments per bill (Cash, UPI, Bank, Cheque with reference numbers and notes), view Paid / Pending balances and status badges (`Paid`, `Partial`, `Unpaid`).
- Automatically embeds configured company logo, bank details, UPI ID, payment QR code, payment instructions, and authorized signature.
- Print, download **PDF** or **DOCX**, or share payment summary & UPI details via **WhatsApp**.

### 4. Event Calendar (`/calendar`)
- Monthly visual calendar showing booked event dates from quotations, client names, session timings, and per-day / monthly total guest counts.

### 5. Cash Book (`/cashbook`)
- Daily income and expense ledger organized by date (`AddEntriesTab` & `BookTab`).
- Optionally link any Cash Book income or expense entry to a **Quotation / Event** for per-event profit tracking.
- Filter and categorize entries by payment method (**Cash**, **UPI**, **Bank**, **Cheque**).
- **Attachment Uploads**: Attach images, PDF, Word, or Excel files saved under `uploads/` and served securely via `/api/uploads/[filename]`.
- **Styled Excel Export (`/api/cashbook/export`)**: Export Today, Selected Date, This Month, Last Month, or Custom Date Range to `.xlsx`.

### 6. Employee Attendance, Advances & Payroll (`/employees`)
- Modular tabs (`EmployeesTab`, `AttendanceTab`, `UpadTab`, `SalaryTab`) for employee profiles, day-by-day monthly attendance, salary advances (**Upad**), and monthly salary calculation.
- **Styled Excel Export (`/api/employees/export`)**: Export single or all-employee attendance, salary, and Upad reports as `.xlsx`.

### 7. Food Menu, Categories & Templates (`/food-items`, `/categories`)
- Hierarchical menu organization: **Category** → optional **Sub-Category** → **Food Item** (with Gujarati/English names, active toggle, and order controls).
- Comprehensive catering seed data in `prisma/seed.ts`.

### 8. Company Settings & Security (`/settings`)
- Configure company info, logo, dual contacts, GSTIN, bank details, UPI ID, signature, payment QR code, footer text, and default quotation terms.
- **Account Security**: Update admin username and password (`POST /api/auth/change-password`), invalidating prior sessions.

### 9. Automated Local & Google Drive Backup (`/settings` → Backup & Restore)
- **Scheduled Local Backups (`src/lib/cronService.ts`)**: Daily/weekly/manual schedules initialized via `src/instrumentation.ts`, missed-backup recovery on startup, and configurable daily/monthly retention policies.
- **Google Drive Sync (`src/lib/googleDriveService.ts`)**: OAuth 2.0 integration storing backups under `CatNess/<Year>/<MonthName>/<filename>.zip`, with internet checks and non-blocking automatic retry queue.
- **Safe Restore (`src/lib/backupService.ts`, `/api/backup/restore`)**: Validates ZIP archive structure (blocking Zip Slip path traversal), checks SQLite file header and `PRAGMA integrity_check`, creates a pre-restore safety backup, handles WAL sidecar files, and rolls back automatically on failure.

---

## Architecture & Security

1. **Single-Admin Session Authentication (`src/lib/auth.ts`, `src/proxy.ts`, `/login`)**
   - Passwords are salted and hashed with Node.js `crypto.scryptSync` and verified via `crypto.timingSafeEqual`.
   - First-time visits prompt for initial admin setup at `/login`.
   - Sessions use `HttpOnly`, `SameSite=Lax` HMAC-SHA256 session cookies (cleared when the browser closes, requiring login per session) enforced across pages and `/api/*` endpoints via Next.js 16 `src/proxy.ts`.

2. **SQLite Concurrency & Snapshot Safety (`src/lib/prisma.ts`, `src/lib/backupService.ts`)**
   - Configures SQLite pragmas on connection: `journal_mode = WAL`, `busy_timeout = 5000`, `foreign_keys = ON`.
   - Database backups use SQLite `VACUUM INTO` via `better-sqlite3` for consistent point-in-time snapshots during active reads/writes.

3. **Financial Data Protection (`src/lib/auditLog.ts`)**
   - Deleting **Bills**, **Bill Payments**, **Quotations**, or **Cash Book Entries** applies soft-deletes (`deletedAt`) rather than permanently erasing rows.
   - `AuditLog` records `CREATE`, `UPDATE`, and `DELETE` events with field-level diffs and summaries.

4. **Dynamic Runtime Attachment Serving (`/api/uploads/[filename]`)**
   - Uploaded receipts are stored in `uploads/` at runtime and served through `GET /api/uploads/[filename]` (with legacy `public/uploads/` fallback and strict basename path validation), ensuring attachments work reliably in production (`npm run start`).

---

## Project Structure

```text
business-management-system-main/
├── prisma/
│   ├── schema.prisma             # 18 SQLite models (Auth, Quotations, Bills, Payments, CashBook, Employees, Backup, AuditLog)
│   ├── seed.ts                   # Seed script for catering categories, sub-categories & food items
│   └── migrations/               # Prisma SQLite migration history
├── uploads/                      # Runtime Cash Book attachments (served via /api/uploads/[filename])
├── src/
│   ├── proxy.ts                  # Next.js 16 Proxy authentication guard
│   ├── instrumentation.ts        # Boots BackupScheduler on Next.js Node.js runtime startup
│   ├── app/
│   │   ├── login/                # Admin setup & sign-in page
│   │   ├── calendar/             # Event Calendar page
│   │   ├── bills/                # Bills list, create, view (+ part payments), edit
│   │   ├── quotations/           # Quotations list, create, view (+ profit & convert-to-bill), edit
│   │   ├── cashbook/             # Daily cash book ledger & event linking UI
│   │   ├── employees/            # Employees, attendance, Upad & salary UI
│   │   ├── food-items/           # Food catalog management
│   │   ├── categories/           # Categories & sub-categories management
│   │   ├── settings/             # Company settings, Backup/Restore & Account Security
│   │   └── api/                  # REST API Route Handlers
│   ├── components/
│   │   ├── BillForm.tsx          # Unified create/edit bill wizard
│   │   ├── QuotationForm.tsx     # Unified create/edit quotation wizard
│   │   ├── BackupRestore.tsx     # Backup dashboard, history, settings & restore modal
│   │   ├── BillPreview.tsx       # Printable/exportable invoice template
│   │   ├── QuotationPreview.tsx  # Printable/exportable quotation template
│   │   ├── cashbook/             # AddEntriesTab & BookTab components
│   │   ├── employees/            # EmployeesTab, AttendanceTab, UpadTab & SalaryTab
│   │   ├── PortalDropdown.tsx
│   │   ├── Sidebar.tsx
│   │   └── Toast.tsx
│   └── lib/
│       ├── prisma.ts             # Singleton PrismaClient + getDbPath() + WAL pragmas
│       ├── auth.ts               # scrypt password hashing & HMAC session tokens
│       ├── amountInWords.ts      # Indian numbering currency-to-words helper
│       ├── whatsapp.ts           # WhatsApp summary formatter & wa.me launcher
│       ├── backupService.ts      # Safe zip snapshot creation, validation, restore, retention
│       ├── cronService.ts        # node-cron scheduler & missed-backup check
│       ├── googleDriveService.ts # Google OAuth 2.0 & Drive v3 sync/retry queue
│       └── auditLog.ts           # Financial change & soft-delete audit logger
├── next.config.ts                # serverExternalPackages config for better-sqlite3
├── prisma.config.ts              # Prisma CLI datasource & migrations config
└── package.json
```

---

## Prerequisites

- **Node.js** (v20 or higher recommended) and **npm**
- *(Optional)* A **Google Cloud Project** with the **Google Drive API** enabled and OAuth 2.0 Web Client credentials for cloud backups.

---

## Getting Started (Local Development & Production)

1. **Install dependencies** (also generates Prisma Client via `postinstall`):
   ```bash
   npm install
   ```

2. **Apply database migrations**:
   ```bash
   npx prisma migrate deploy
   ```

3. ***(Optional)* Seed food categories and items**:
   ```bash
   npx prisma db seed
   ```
   > **Note:** Check whether `dev.db` already contains client data before seeding.

4. **Start the application**:
   - Development:
     ```bash
     npm run dev
     ```
   - Production:
     ```bash
     npm run build
     npm run start
     ```
   Open [http://localhost:3000](http://localhost:3000). On first launch, create your admin username and password on the `/login` setup screen.

---

## Environment Variables (Google Drive Backup)

Create a `.env` file in the project root if you want to enable Google Drive backups. Local backups and all other features work without `.env`.

```env
GOOGLE_CLIENT_ID="your-google-oauth-client-id"
GOOGLE_CLIENT_SECRET="your-google-oauth-client-secret"
# Optional — defaults to http://localhost:3000/api/backup/oauth/callback
GOOGLE_REDIRECT_URI="http://localhost:3000/api/backup/oauth/callback"
# Optional — custom SQLite database file path
DATABASE_PATH="./dev.db"
```

---

## Database Schema Overview

Defined in [`prisma/schema.prisma`](prisma/schema.prisma):

- **Authentication & Auditing:** `AdminAuth`, `AuditLog`
- **Company & Menu:** `CompanySettings`, `Category`, `SubCategory`, `FoodItem`, `MenuTemplate`, `MenuTemplateItem`
- **Quotations:** `Client`, `Quotation` *(soft-deletable)*, `QuotationDay`, `EventSession`, `SessionItem`
- **Billing & Payments:** `Bill` *(soft-deletable)*, `BillItem`, `BillPayment` *(soft-deletable)*
- **Cash Book:** `CashBookDay`, `CashBookEntry` *(soft-deletable, optionally linked to Quotation)*
- **Employees:** `Employee`, `Attendance`, `SalaryAdvance`
- **Backups:** `BackupSettings`, `BackupHistory`

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Next.js development server on port `3000` |
| `npm run build` | Builds optimized Next.js production bundle |
| `npm run start` | Starts Next.js production server |
| `npm run lint` | Runs ESLint |
| `npx prisma generate` | Regenerates the Prisma Client |
| `npx prisma migrate dev` | Creates/applies SQLite migrations in development |
| `npx prisma db seed` | Runs `prisma/seed.ts` via `tsx` |

---

## API Endpoints Reference

| Area | Endpoints |
| --- | --- |
| **Authentication** | `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/change-password` |
| **Dashboard & Calendar** | `GET /api/stats`, `GET /api/calendar`, `GET/PUT /api/settings` |
| **Quotations & Clients** | `GET/POST /api/quotations`, `GET/PUT/DELETE /api/quotations/[id]`, `POST /api/quotations/[id]/convert-to-bill`, `GET/POST /api/clients` |
| **Bills & Payments** | `GET/POST /api/bills`, `GET/PUT/DELETE /api/bills/[id]`, `POST /api/bills/[id]/payments`, `DELETE /api/bills/[id]/payments/[paymentId]` |
| **Cash Book & Uploads** | `GET/POST /api/cashbook`, `PUT/DELETE /api/cashbook/entries/[id]`, `POST /api/cashbook/upload`, `GET /api/uploads/[filename]`, `GET /api/cashbook/export` |
| **Employees** | `GET/POST /api/employees`, `PUT/DELETE /api/employees/[id]`, `GET/POST /api/employees/attendance`, `GET/POST /api/employees/upad`, `DELETE /api/employees/upad/[id]`, `GET /api/employees/export` |
| **Menu & Templates** | `GET/POST /api/categories`, `PUT/DELETE /api/categories/[id]`, `GET/POST /api/sub-categories`, `PUT/DELETE /api/sub-categories/[id]`, `GET/POST /api/food-items`, `PUT/DELETE /api/food-items/[id]`, `GET/POST /api/templates`, `GET/PUT/DELETE /api/templates/[id]` |
| **Backup & Restore** | `GET/POST /api/backup`, `GET /api/backup/status`, `POST /api/backup/create`, `GET /api/backup/download`, `POST /api/backup/restore`, `DELETE /api/backup/delete`, `POST /api/backup/upload`, `POST /api/backup/connect-google`, `GET /api/backup/oauth/callback`, `POST /api/backup/disconnect` |
