# CatNess — Business Management System (Catering & Farmhouse)

An offline-first **Business Management System** built for **Catering** and **Farmhouse** businesses using Next.js 16, Prisma ORM 7, and SQLite.

It manages **Quotations**, **Catering & Farmhouse Events**, **Bills / Invoices & Part Payments**, **Farmhouse Properties, Facilities, Blocked Dates & Refundable Security Deposits**, **Shared Customers**, **Unified Calendar**, **Cash Book**, **Employees (Attendance, Advances & Payroll)**, **Reports**, **Food Menu & Templates**, **Multi-User Roles & Audit Logging**, **WhatsApp Sharing**, and **Automated Local + Google Drive Backups**.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Key Features](#key-features)
- [Architecture & Security](#architecture--security)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started (Local Development & Production)](#getting-started-local-development--production)
- [Environment Variables](#environment-variables)
- [Database Schema Overview](#database-schema-overview)
- [Available Scripts](#available-scripts)
- [API Endpoints Reference](#api-endpoints-reference)

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 16 (App Router, Turbopack, `src/proxy.ts` auth guard) |
| **UI** | React 19, TypeScript 5, Tailwind CSS 4, Lucide Icons |
| **Database & ORM** | SQLite (`better-sqlite3`) + Prisma ORM 7 (`@prisma/adapter-better-sqlite3`) |
| **Forms** | React Hook Form |
| **Document Exports** | Browser Print-to-PDF (`src/lib/printAndPdf.ts`), `docx` (Word `.docx`), `xlsx-js-style` (Styled Excel `.xlsx`) |
| **Backup & Cloud** | `adm-zip`, `node-cron`, `googleapis` (Google Drive API v3 + OAuth 2.0) |

---

## Key Features

### 1. First-Time Setup, Modules & Workspace Switcher (`/setup`, `/settings`)
- **Fresh-Install Setup Wizard (`/setup`):** After creating the first Admin account on an empty database, choose **Catering**, **Farmhouse**, or **Both**, select enabled modules, review, and save. Existing installs skip the wizard and default to Catering with existing modules enabled.
- **Module Controls (`Settings → Modules`):** Turn modules on/off later without deleting data. Disabled modules are hidden from the sidebar and blocked on both pages and APIs (`403 MODULE_DISABLED`).
- **Top-Centre Workspace Switcher (`Catering | Farmhouse`):** Shown only when both businesses are enabled. Remembers the last choice, warns before switching if a form has unsaved changes, and switches automatically when opening a record from the other business.
- **Configurable Capacity:** Set **Max Catering events per day** (default `3`) in `Settings → Modules`.

### 2. Multi-User Auth, Roles & Audit Logging (`/login`, `Settings → Users`)
- **Three Roles:**
  - **Admin:** Full access including users, settings, backup, restore, and delete.
  - **Owner:** View both businesses, view/export all reports, view backup status (no user management, settings, or restore).
  - **Normal User:** Daily data entry (no reports, settings, backup, or delete).
- Permissions are enforced **server-side** (`requirePermission()` in `src/lib/rbac.ts`) on every API route.
- Admin can add, disable, change roles, and reset passwords. Disabling or demoting the **last active Admin** is blocked.
- **Audit Logging (`AuditLog`):** Records `CREATE`, `UPDATE`, and `DELETE` actions with field-level diffs and the acting user (`userId`, `username`).
- **Mobile-Ready Auth:** Supports both `HttpOnly` session cookies and `Authorization: Bearer <token>` tokens (no mobile app built yet).

### 3. Shared Customer Management (`/clients`, `/clients/[id]`)
- Shared across both **Catering** and **Farmhouse**.
- **Strict Phone Matching (`src/lib/clientMatching.ts`):** Normalises phones (ignores spaces, dashes, `+91`, leading `0`). Same name with a different phone creates a separate customer. Empty phone never auto-matches by name. Matching phone with a different name opens `CustomerConflictModal` instead of overwriting silently.
- **Customer Profile (`/clients/[id]`):** Displays quotations, bills, payments, events, and pending dues, each labelled **Catering** or **Farmhouse**.
- **Duplicate Review & Unlinked Bills** tabs help clean up legacy records without auto-merging.
- **Delete Guard:** Blocks deleting any customer who has linked quotations, bills, or events.

### 4. Catering Workspace
- **Quotations (`/quotations`):** Multi-day/multi-session catering + decoration or decoration-only quotations, Gujarati/English food picker, custom items, menu templates, direct-total mode, optional **Quotation Number**, **Convert to Bill** (opens `/bills/new?quotationId=...`), **Create Event**, Word, WhatsApp, Print, and **PDF (Print-to-PDF)**.
- **Catering Events (`/catering-events`):** Create directly or from an accepted quotation. Tracks dates, sessions, guest counts, menu, status (`Tentative`, `Confirmed`, `Completed`, `Cancelled`), and booking advance. Warns (non-blocking) when daily active events exceed `maxCateringEventsPerDay`. One-click **Create Final Bill** deducts advance **once** via `lessAdvance` and prevents duplicate bills.
- **Bills & Part Payments (`/bills`):** Itemized bills with optional **Bill Number**, optional GST, advance deduction, amount in words, company logo/bank/UPI/QR/signature, multi-payment tracking (`BillPayment`), WhatsApp share, Print, **PDF**, and Word export.
- **Menu & Templates (`/food-items`, `/categories`):** Category → optional Sub-Category → Food Item hierarchy (Gujarati/English) plus reusable Menu Templates.

### 5. Farmhouse Workspace
- **Properties & Facilities (`/farmhouse/properties`):** Name, address, description, guest capacity, price per day, active/inactive status, and uploaded photos (saved in `uploads/`, served via `/api/uploads/[filename]`, automatically included in backup & restore). Per-property facilities (`Pool`, `Garden`, `Parking`, `Games`, `Kitchen` + custom) with availability toggle, extra charge, and under-maintenance flag.
- **Availability & Blocked Dates (`/farmhouse/availability`):** Block multi-day date ranges per property with reason (`Maintenance`, `Personal Use`, etc.).
- **Quotations (`/farmhouse/quotations`):** Dedicated Farmhouse layout (no menu or meal sessions) with check-in/out dates & times, guests, facilities, discount, tax, terms, optional **Quotation Number**, Print, **PDF**, Word, WhatsApp, and **Create Event**.
- **Overlap Prevention (`src/lib/farmhouseAvailability.ts`):** Enforced in both UI and API (`409 AVAILABILITY_CONFLICT`) against blocked dates and `Confirmed`/`Checked-in` events. Check-in on a previous booking's check-out day is allowed.
- **Events & Check-in/out (`/farmhouse/events`):** Status workflow (`Tentative`, `Confirmed`, `Checked-in`, `Completed`, `Cancelled`), advance & security deposit recording, check-in actual guests/time, check-out time, extra charges, and damage deductions.
- **Security Deposits Ledger (`/farmhouse/deposits`):** Refundable deposit ledger kept strictly **separate from rent and business income**. Tracks collected, currently held, damage deductions, and refunded amounts.
- **Bills (`/farmhouse/bills`):** Create **standalone** bills (`/farmhouse/bills/new`) **or** prefill from a Farmhouse event (`/farmhouse/bills/new?eventId=...`). Supports custom line items (negative rate for discounts), GST, `Less Advance`, edit (`/farmhouse/bills/[id]/edit`), part payments, Print, **PDF**, Word, WhatsApp, and a separate Refundable Security Deposit summary box.

### 6. Unified Calendar (`/calendar`)
- Shows **Catering Events**, older **Catering Quotations without an event** (deduplicated by `quotationId`), **Farmhouse Events**, and **Blocked Farmhouse Dates**.
- Distinct colours: **Catering** (rose), **Farmhouse** (teal), **Blocked Dates** (amber). Tentative/draft items appear dashed; confirmed items appear solid.
- Excludes **Rejected** quotations and **Cancelled** events.
- Filter pills (**All | Catering | Farmhouse**) appear when both businesses are enabled. Clicking any item switches to its business and opens its record.

### 7. Cash Book (`/cashbook`)
- Daily income/expense ledger **isolated per business** (`@@unique([businessId, date])`).
- Optional link to a quotation (same business only), payment method filtering, attachment uploads under `uploads/`, and styled Excel export (`/api/cashbook/export`).

### 8. Employees (`/employees`)
- Shared across both businesses.
- Includes **Job Role** field (e.g., `Cook`, `Waiter`, `Manager`, `Caretaker` — separate from login roles).
- **4-State Attendance (`src/lib/attendance.ts`):** Click to cycle `Present (✓)` → `Absent (A)` → `Half Day (HD)` → `Leave (L)` stored in `statusJson` (auto-converting legacy `absentDays` while keeping it synced).
- **Salary Rule:** `Leave` = paid (0 deducted), `Half Day` = 0.5 day paid (0.5 deducted), `Absent` = unpaid (1 day deducted).
- **Styled Excel Export (`/api/employees/export`):** Attendance, Salary (with Role, P/A/HD/L, Paid Days), and Upad reports.

### 9. Financial Reports (`/reports`) — Admin & Owner Only
- Three scopes: **Catering**, **Farmhouse**, **Combined** with custom date range and quick presets (`This Month`, `Last Month`, `This Year`).
- Shows **Billed Amount**, **Bill Payments Received**, **Advances Deducted**, **Pending Dues**, **Cash Book Income/Expense**, and **Event Count** (excluding cancelled & soft-deleted records).
- **Bill Payments and Cash Book are kept strictly separate** (never added together) with an on-screen accounting notice.
- **Refundable Security Deposits** are excluded from income and shown separately for visibility.
- **Shared Staff Salary & Advances** appear **only** in the **Combined** scope.
- Export to **Excel (`.xlsx`)** and **PDF (Print-to-PDF)**.

### 10. Optional Document Numbers
- Quotation Number, Event Number, and Bill Number fields are **normal optional input fields** across all Catering and Farmhouse forms (no forced asterisks or popups).
- Typed numbers are saved verbatim (duplicate numbers still return `409`).
- Leaving a number blank saves a temporary unique `DRAFT-...` placeholder (because SQLite's existing `@unique` constraint requires unique non-empty strings) that can be edited anytime.

### 11. Browser Print-to-PDF (`src/lib/printAndPdf.ts`)
- All PDF downloads (Quotations, Bills, Farmhouse Quotations/Bills, Reports) live inside one function — **`downloadElementAsPdf()`** — backed by **`printElementById()`** so it can later be swapped directly for Electron's `printToPDF`.
- Opens Chrome's print dialog with a toast hint: **`"Choose Save as PDF in the print dialog"`**.
- Temporarily sets `document.title` to the suggested filename (without `.pdf`) and restores it after printing.
- Waits for stylesheets, fonts, logo, signature, and QR code images (including `img.decode()`) before printing.
- Enforces **A4 portrait**, `print-color-adjust: exact`, repeated `<thead>` headers, non-repeating `<tfoot>`, non-split table rows/totals/signature blocks, and keeps headings with their first row.

### 12. Automated Local & Google Drive Backup (`Settings → Backup & Restore`)
- Scheduled local ZIP backups (`node-cron` via `src/instrumentation.ts`) using WAL-safe SQLite `VACUUM INTO` snapshots plus recursive backup of `uploads/` (Cash Book attachments & Farmhouse property photos).
- Optional Google Drive OAuth 2.0 sync under `CatNess/<Year>/<MonthName>/<filename>.zip` with automatic retry queue.
- Safe restore validates ZIP paths (blocks Zip Slip), checks SQLite header & `PRAGMA integrity_check`, creates a pre-restore safety backup, handles WAL sidecars, and restores `uploads/`.

---

## Architecture & Security

- **Authentication (`src/lib/auth.ts`, `src/proxy.ts`):** `crypto.scryptSync` password hashing with `crypto.timingSafeEqual`, HMAC-SHA256 tokens verified live against `User` (`isActive`, `role`, `tokenVersion`), cookie + `Authorization: Bearer` support.
- **SQLite Safety (`src/lib/prisma.ts`):** `journal_mode = WAL`, `busy_timeout = 5000`, `foreign_keys = ON`. Respects `DATABASE_PATH` env var (defaults to `./dev.db`).
- **Soft Deletes & Auditing (`src/lib/auditLog.ts`):** Quotations, Bills, Bill Payments, Cash Book Entries, Catering/Farmhouse Events, Farmhouse Properties, Blocked Dates, and Security Deposits use `deletedAt` soft deletes and log actions with user attribution to `AuditLog`.
- **Uploads (`/api/uploads/[filename]`):** Runtime files saved in `uploads/` with strict basename traversal validation.

---

## Project Structure

```text
business-management-system-main/
├── prisma/
│   ├── schema.prisma                 # 36 SQLite models
│   ├── seed.ts                       # Food menu seed data
│   └── migrations/                   # 22 SQLite migrations
├── uploads/                          # Runtime Cash Book attachments & Farmhouse photos
├── oauth-site/                       # Static index.html & privacy.html for Google OAuth verification
├── src/
│   ├── proxy.ts                      # Next.js 16 authentication guard
│   ├── instrumentation.ts            # Boots BackupScheduler
│   ├── app/
│   │   ├── login/                    # Initial admin setup & sign-in
│   │   ├── setup/                    # First-time business & modules wizard
│   │   ├── calendar/                 # Unified Catering + Farmhouse calendar
│   │   ├── clients/                  # Shared customers, duplicates, unlinked bills & profiles
│   │   ├── quotations/               # Catering quotations
│   │   ├── catering-events/          # Catering events & capacity warnings
│   │   ├── bills/                    # Catering bills & part payments
│   │   ├── farmhouse/
│   │   │   ├── properties/           # Properties, photos & facilities
│   │   │   ├── availability/         # Blocked dates
│   │   │   ├── quotations/           # Farmhouse quotations
│   │   │   ├── events/               # Farmhouse events & check-in/out
│   │   │   ├── deposits/             # Refundable security deposits ledger
│   │   │   └── bills/                # Farmhouse bills (event-linked & standalone)
│   │   ├── cashbook/                 # Daily cash book per business
│   │   ├── employees/                # Employees, 4-state attendance, Upad & salary
│   │   ├── reports/                  # Financial reports (Admin & Owner only)
│   │   ├── food-items/               # Catering food catalog
│   │   ├── categories/               # Categories & sub-categories
│   │   ├── settings/                 # Company, Modules, Users & Backup/Restore
│   │   └── api/                      # REST API Route Handlers
│   ├── components/
│   │   ├── BillForm.tsx              # Catering bill form
│   │   ├── QuotationForm.tsx         # Catering quotation form
│   │   ├── CateringEventForm.tsx     # Catering event form
│   │   ├── FarmhouseQuotationForm.tsx
│   │   ├── FarmhouseEventForm.tsx
│   │   ├── FarmhouseBillForm.tsx     # Standalone & prefilled Farmhouse bill form
│   │   ├── CustomerConflictModal.tsx
│   │   ├── BusinessContext.tsx       # Active workspace state
│   │   ├── AppConfigContext.tsx      # Enabled businesses & modules
│   │   ├── AuthContext.tsx           # Current user & role helpers
│   │   ├── UnsavedChangesContext.tsx
│   │   ├── TopBar.tsx                # Top-centre Catering | Farmhouse switcher
│   │   ├── Sidebar.tsx
│   │   ├── ModuleGate.tsx
│   │   ├── BackupRestore.tsx
│   │   ├── BillPreview.tsx
│   │   ├── QuotationPreview.tsx
│   │   ├── cashbook/
│   │   ├── employees/
│   │   └── settings/                 # ModulesTab & UsersTab
│   └── lib/
│       ├── prisma.ts
│       ├── auth.ts
│       ├── rbac.ts
│       ├── modules.ts
│       ├── moduleRoutes.ts
│       ├── business.ts
│       ├── clientMatching.ts
│       ├── optionalNumber.ts
│       ├── farmhouseAvailability.ts
│       ├── attendance.ts
│       ├── reports.ts
│       ├── printAndPdf.ts            # Single Print-to-PDF entrypoint
│       ├── billCalculations.ts
│       ├── amountInWords.ts
│       ├── whatsapp.ts
│       ├── auditLog.ts
│       ├── backupService.ts
│       ├── cronService.ts
│       └── googleDriveService.ts
├── next.config.ts
├── prisma.config.ts
└── package.json
```

---

## Prerequisites

- **Node.js** (v20 or higher recommended) and **npm** *(on Windows PowerShell, use `npm.cmd` and `npx.cmd`)*
- *(Optional)* **Google Cloud Project** with Google Drive API enabled for cloud backups.

---

## Getting Started (Local Development & Production)

1. **Install dependencies** (runs `prisma generate` via `postinstall`):
   ```bash
   npm install
   ```

2. **Apply database migrations** *(back up `dev.db` first if it holds real data)*:
   ```bash
   npx prisma migrate deploy
   ```
   > **Note:** [`prisma.config.ts`](prisma.config.ts) currently points `datasource.url` to `file:./dev.db`, so `prisma migrate deploy` always targets `dev.db`. At runtime, the app respects `DATABASE_PATH` (see [`src/lib/prisma.ts`](src/lib/prisma.ts)).

3. ***(Optional)* Seed food categories and items**:
   ```bash
   npx prisma db seed
   ```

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
   Open [http://localhost:3000](http://localhost:3000). On a fresh database, create the Admin account at `/login` and complete `/setup`.

---

## Environment Variables

Create a `.env` file in the project root if using Google Drive backups (all other features work without `.env`):

```env
GOOGLE_CLIENT_ID="your-google-oauth-client-id"
GOOGLE_CLIENT_SECRET="your-google-oauth-client-secret"
# Optional — defaults to http://localhost:3000/api/backup/oauth/callback
GOOGLE_REDIRECT_URI="http://localhost:3000/api/backup/oauth/callback"
# Optional — custom SQLite database file path used at runtime
DATABASE_PATH="./dev.db"
```

---

## Database Schema Overview

36 SQLite models defined in [`prisma/schema.prisma`](prisma/schema.prisma):

- **Config & Multi-Business:** `AppConfig`, `Business`
- **Auth, Users & Auditing:** `User`, `AdminAuth`, `AuditLog`
- **Company & Menu:** `CompanySettings`, `Category`, `SubCategory`, `FoodItem`, `MenuTemplate`, `MenuTemplateItem`
- **Customers:** `Client`
- **Catering:** `Quotation` *(soft-deletable)*, `QuotationDay`, `EventSession`, `SessionItem`, `CateringEvent` *(soft-deletable)*, `CateringEventDay`, `CateringEventSession`, `CateringEventItem`
- **Farmhouse:** `FarmhouseProperty` *(soft-deletable)*, `PropertyFacility`, `PropertyBlockedDate` *(soft-deletable)*, `FarmhouseQuotation` *(soft-deletable)*, `FarmhouseEvent` *(soft-deletable)*, `SecurityDeposit` *(soft-deletable)*
- **Billing & Payments:** `Bill` *(soft-deletable)*, `BillItem`, `BillPayment` *(soft-deletable)*
- **Cash Book:** `CashBookDay` (`@@unique([businessId, date])`), `CashBookEntry` *(soft-deletable)*
- **Employees:** `Employee` (with job `role`), `Attendance` (`absentDays` + `statusJson`), `SalaryAdvance`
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
| `npx prisma migrate deploy` | Applies pending SQLite migrations to `dev.db` |
| `npx prisma db seed` | Runs `prisma/seed.ts` via `tsx` |

---

## API Endpoints Reference

| Area | Endpoints |
| --- | --- |
| **Auth & Users** | `GET /api/auth/status`, `POST /api/auth/setup`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/change-password`, `GET/POST /api/users`, `PATCH /api/users/[id]` |
| **App Config & Businesses** | `GET/POST/PUT /api/app-config`, `GET /api/businesses`, `GET /api/businesses/next-number` |
| **Dashboard, Calendar & Settings** | `GET /api/stats`, `GET /api/calendar`, `GET/PUT /api/settings` |
| **Customers** | `GET/POST /api/clients`, `GET/PUT/DELETE /api/clients/[id]`, `GET /api/clients/audit` |
| **Catering Quotations & Events** | `GET/POST /api/quotations`, `GET/PUT/DELETE /api/quotations/[id]`, `POST /api/quotations/[id]/convert-to-bill`, `GET/POST /api/catering-events`, `GET/PUT/DELETE /api/catering-events/[id]`, `POST /api/catering-events/[id]/convert-to-bill` |
| **Farmhouse** | `GET/POST /api/farmhouse/properties`, `GET/PUT/DELETE /api/farmhouse/properties/[id]`, `POST /api/farmhouse/properties/upload`, `GET/POST /api/farmhouse/blocked-dates`, `PUT/DELETE /api/farmhouse/blocked-dates/[id]`, `GET /api/farmhouse/availability-check`, `GET/POST /api/farmhouse/quotations`, `GET/PUT/DELETE /api/farmhouse/quotations/[id]`, `GET/POST /api/farmhouse/events`, `GET/PUT/DELETE /api/farmhouse/events/[id]`, `POST /api/farmhouse/events/[id]/convert-to-bill`, `GET/POST /api/farmhouse/deposits`, `PUT/DELETE /api/farmhouse/deposits/[id]` |
| **Bills & Payments** | `GET/POST /api/bills`, `GET/PUT/DELETE /api/bills/[id]`, `POST /api/bills/[id]/link-client`, `POST /api/bills/[id]/payments`, `DELETE /api/bills/[id]/payments/[paymentId]` |
| **Cash Book & Uploads** | `GET/POST /api/cashbook`, `PUT/DELETE /api/cashbook/entries/[id]`, `POST /api/cashbook/upload`, `GET /api/uploads/[filename]`, `GET /api/cashbook/export` |
| **Employees** | `GET/POST /api/employees`, `PUT/DELETE /api/employees/[id]`, `GET/POST /api/employees/attendance`, `GET/POST /api/employees/upad`, `DELETE /api/employees/upad/[id]`, `GET /api/employees/export` |
| **Reports** | `GET /api/reports`, `GET /api/reports/export` |
| **Menu & Templates** | `GET/POST /api/categories`, `PUT/DELETE /api/categories/[id]`, `GET/POST /api/sub-categories`, `PUT/DELETE /api/sub-categories/[id]`, `GET/POST /api/food-items`, `PUT/DELETE /api/food-items/[id]`, `GET/POST /api/templates`, `GET/PUT/DELETE /api/templates/[id]` |
| **Backup & Restore** | `GET/POST /api/backup`, `GET /api/backup/status`, `POST /api/backup/create`, `GET /api/backup/download`, `POST /api/backup/restore`, `DELETE /api/backup/delete`, `POST /api/backup/upload`, `POST /api/backup/connect-google`, `GET /api/backup/oauth/callback`, `POST /api/backup/disconnect` |
