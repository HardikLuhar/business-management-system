# Business Management System (Catering & Event Management)

An offline-first, local-storage **Business Management System** built for catering and event businesses, designed to run on a single Windows PC as a Next.js web app or an installable Electron desktop application.

It manages **Quotations**, **Bills / Invoices**, **Cash Book**, **Employee Attendance & Payroll**, **Menu Items & Categories**, **Company Branding**, and **Automated Local + Google Drive Backups** with SQLite WAL concurrency protection and financial audit trails.

---

## Table of Contents

- [Tech Stack](#-tech-stack)
- [Key Features](#-key-features)
- [Architecture & Data Safety](#-architecture--data-safety)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Getting Started (Local Development)](#-getting-started-local-development)
- [Environment Variables (Google Drive Backup)](#-environment-variables-google-drive-backup)
- [Desktop Mode & Windows Installer (Electron)](#-desktop-mode--windows-installer-electron)
- [Database Schema Overview](#-database-schema-overview)
- [Available Scripts](#-available-scripts)
- [API Endpoints Reference](#-api-endpoints-reference)
- [Notes & Prerequisites for Packaging](#-notes--prerequisites-for-packaging)

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 16 (App Router, Turbopack, Standalone output) |
| **UI** | React 19, TypeScript 5, Tailwind CSS 4, Lucide Icons |
| **Desktop Wrapper** | Electron 43 + `electron-builder` (Windows NSIS installer) |
| **Database & ORM** | SQLite (`better-sqlite3`) + Prisma ORM 7 (`@prisma/adapter-better-sqlite3`) |
| **Forms & Validation** | React Hook Form, Zod, `@hookform/resolvers` |
| **Document Exports** | `html2pdf.js` (PDF), `docx` (Word `.docx`), `xlsx-js-style` (Styled Excel `.xlsx`), native `window.print()` |
| **Drag & Drop** | `@hello-pangea/dnd` |
| **Backup & Cloud** | `adm-zip`, `node-cron`, `googleapis` (Google Drive API v3 + OAuth 2.0) |

---

## Key Features

### 1. Dashboard (`/`)
- Live summary counters for **Quotations**, **Bills**, **Food Items**, **Categories**, and **Clients**.
- **Overall Cash Book** overview card showing all-time Income, Expense, and Net balance.
- **Backup Status** widget displaying latest local backup, latest Google Drive upload, pending upload count, and next scheduled backup.

### 2. Quotation Management (`/quotations`, `/quotations/new`, `/quotations/[id]`)
- Create **Catering + Decoration** or **Decoration Only** quotations with auto-generated quotation numbers.
- **Multi-day & Multi-session support**: Configure multiple event dates, each with multiple meal sessions (e.g., Morning, Lunch, Dinner), guest counts, and per-person rates.
- **Bilingual Menu Selection**: Pick items from Gujarati/English food catalogs, search items, add custom items, or load reusable **Menu Templates**.
- **Itemized Pricing**: Track decoration items, live counter charges, other charges, extra notes, and terms & conditions. Toggle pricing visibility (`showPricingTotal`).
- **Export & Print**: Print directly via an isolated print iframe, download formatted **PDF** (`html2pdf.js`), or export editable **Word (`.docx`)** documents (`docx`).
- **Status Tracking**: Track quotation lifecycle (`Draft`, `Sent`, `Accepted`, `Rejected`).

### 3. Billing & Invoicing (`/bills`, `/bills/new`, `/bills/[id]`)
- Generate itemized customer bills with quantity, rate, amount, advance payment deduction (`lessAdvance`), and balance calculation.
- Optional **GST** calculation (`gstEnabled`, `gstPercent`, `gstAmount`, `finalAmount`) and amount in words.
- Automatically embeds configured company logo, bank details, UPI ID, payment QR code, payment instructions, and authorized signature from Settings.
- Print directly or download as **PDF**.

### 4. Cash Book (`/cashbook`)
- Daily income and expense ledger organized by date (`CashBookDay` & `CashBookEntry`).
- Filter and categorize entries by payment method: **Cash**, **UPI**, **Bank**, or **Cheque** with reference numbers and notes.
- **Receipt / Attachment Uploads**: Attach images (JPEG, PNG, GIF, WebP), PDF, Word, or Excel files saved locally under `public/uploads/`.
- **Styled Excel Export (`/api/cashbook/export`)**: Export Today, Selected Date, This Month, Last Month, or Custom Date Range to a formatted `.xlsx` workbook via `xlsx-js-style`.

### 5. Employee Attendance, Advances & Payroll (`/employees`)
- Maintain employee profiles (name, mobile, address, joining date, monthly salary, Active/Inactive status).
- Monthly day-by-day attendance tracking (`absentDays` and `statusJson`).
- Track salary advances (**Upad**) by date and notes.
- **Styled Excel Export (`/api/employees/export`)**: Export single or all-employee attendance sheets, salary calculations, and advance (Upad) reports as `.xlsx`.

### 6. Food Menu, Categories & Templates (`/food-items`, `/categories`)
- Hierarchical menu organization: **Category** → optional **Sub-Category** → **Food Item** (with Gujarati and English names and active/inactive toggle).
- Drag-and-drop reordering (`orderIndex`) via `@hello-pangea/dnd`.
- Pre-built comprehensive Gujarati/English catering seed data (`prisma/seed.ts`).

### 7. Company Settings (`/settings`)
- Configure company name, logo, address, dual contact numbers, GST number, footer text, and default quotation terms.
- Configure bank account details (Bank Name, Account Holder, Account Number, IFSC, Branch, UPI ID), authorized signature image, payment QR code, and payment instructions.

### 8. Automated Local & Google Drive Backup System (`/settings` → Backup & Restore)
- **Scheduled Local Backups (`src/lib/cronService.ts`)**:
  - Initialized automatically on server boot via Next.js Instrumentation (`src/instrumentation.ts`).
  - Supports **Daily**, **Weekly**, or **Manual Only** schedules at a configurable time (`HH:mm`).
  - **Missed Backup Recovery**: Checks on startup whether the last successful backup is older than 24 hours (or missing) and runs one immediately if the PC was turned off during the scheduled window.
  - **Retention Policy**: Keeps the latest *N* daily backups (default `30`) plus *M* monthly backups (default `12`) and automatically prunes older ones.
- **Google Drive Sync (`src/lib/googleDriveService.ts`)**:
  - Connects to the client's Google Account via OAuth 2.0 (stores only the `refresh_token`).
  - Organizes backups cleanly in Drive under `CatNess/<Year>/<MonthName>/<filename>.zip`.
  - Checks internet connectivity via DNS lookup before attempting uploads.
  - Never blocks local backups if offline; queues failed/offline backups as `Pending` and retries automatically on startup and scheduled runs (up to 5 attempts).
- **Safe Restore (`src/lib/backupService.ts`, `/api/backup/restore`)**:
  - Restores from local `.zip` files or automatically downloads from Google Drive if missing locally.
  - Validates the archive (`database.db` and `metadata.json`) before touching live files.
  - Creates a `.pre-restore-backup` safety copy and rolls back automatically if restoring fails.

---

## Architecture & Data Safety

1. **Production Data Isolation (`src/lib/prisma.ts`, `electron/main.js`)**
   - In **development**, SQLite runs at `./dev.db` in the project root.
   - In **production / Electron** (`NODE_ENV === "production"` or `ELECTRON === "true"`), the database is stored outside the application install folder at:
     ```text
     %APPDATA%\BusinessManager\business.db
     ```
     On first launch, if `business.db` does not exist yet, `dev.db` is copied there automatically. Future application updates or reinstalls will never overwrite business data.
   - Local `.zip` backups (containing `database.db`, `public/uploads/`, and `metadata.json`) are stored in:
     ```text
     %APPDATA%\BusinessManager\Backups\
     ```

2. **SQLite Concurrency & Snapshot Safety**
   - Prisma's `better-sqlite3` adapter configures SQLite pragmas on connection:
     - `journal_mode = WAL` (Write-Ahead Logging)
     - `busy_timeout = 5000`
     - `foreign_keys = ON`
   - Backups create a consistent point-in-time database snapshot using SQLite `VACUUM INTO` (with a direct-copy fallback) so backups remain safe even while the app is actively reading/writing.

3. **Financial Data Protection (Soft Delete & Audit Trail)**
   - Deleting a **Bill**, **Quotation**, or **Cash Book Entry** via API sets a `deletedAt` timestamp instead of permanently erasing rows, and active queries filter `deletedAt: null` (including Cash Book daily total recalculations).
   - `AuditLog` (`src/lib/auditLog.ts`) records `UPDATE` and `DELETE` actions on `Bill`, `Quotation`, and `CashBookEntry` along with field-level `old`/`new` change diffs and human-readable summaries.

---

## Project Structure

```text
business-management-system-main/
├── electron/
│   └── main.js                   # Electron main process, AppData init, Next.js server launcher
├── prisma/
│   ├── schema.prisma             # 16 SQLite models (Quotations, Bills, CashBook, Employees, Backup, AuditLog)
│   ├── seed.ts                   # Seed script for catering categories, sub-categories & food items
│   └── migrations/               # Prisma SQLite migration history
├── public/
│   └── uploads/                  # Uploaded cash book attachments
├── src/
│   ├── instrumentation.ts        # Boots BackupScheduler on Next.js Node.js runtime startup
│   ├── app/
│   │   ├── page.tsx              # Dashboard (stats, cashbook summary, backup status widget)
│   │   ├── bills/                # Bills list, create, view, edit
│   │   ├── quotations/           # Quotations list, create, view, edit
│   │   ├── cashbook/             # Daily cash book ledger UI
│   │   ├── employees/            # Employees, attendance & Upad UI
│   │   ├── food-items/           # Food item catalog management
│   │   ├── categories/           # Categories & sub-categories management
│   │   ├── settings/             # Company settings & Backup/Restore dashboard
│   │   └── api/                  # REST API Route Handlers
│   ├── components/
│   │   ├── BackupRestore.tsx     # Backup status cards, history table, settings & restore modal
│   │   ├── BillPreview.tsx       # Printable/exportable invoice template
│   │   ├── QuotationPreview.tsx  # Printable/exportable quotation template
│   │   ├── PortalDropdown.tsx
│   │   ├── Sidebar.tsx
│   │   └── Toast.tsx
│   ├── lib/
│   │   ├── prisma.ts             # Singleton PrismaClient + getDbPath() + WAL pragmas
│   │   ├── backupService.ts      # Zip snapshot creation, validation, restore, retention policy
│   │   ├── cronService.ts        # node-cron scheduler & missed-backup check
│   │   ├── googleDriveService.ts # Google OAuth 2.0 & Drive v3 upload/download/retry queue
│   │   └── auditLog.ts           # Financial change & soft-delete audit logger
│   └── types/
│       └── better-sqlite3.d.ts   # Ambient TypeScript declaration for better-sqlite3
├── next.config.ts                # Standalone output & serverExternalPackages config
├── prisma.config.ts              # Prisma CLI datasource & migrations config
└── package.json                  # Scripts & electron-builder NSIS configuration
```

---

## Prerequisites

- **Node.js** (v20 or higher recommended) and **npm**
- **Windows** (for Electron packaging and `%APPDATA%\BusinessManager` storage conventions; Next.js web dev runs cross-platform)
- *(Optional)* A **Google Cloud Project** with the **Google Drive API** enabled and OAuth 2.0 Web Client credentials if you want Google Drive cloud backups.

---

## Getting Started (Local Development)

1. **Install dependencies** (this also runs `postinstall` → `prisma generate`):
   ```bash
   npm install
   ```

2. **Apply database migrations**:
   ```bash
   npx prisma migrate deploy
   ```
   *(Or `npx prisma migrate dev` when creating new migrations during development.)*

3. ***(Optional)* Seed food categories and items**:
   ```bash
   npx prisma db seed
   ```
   > **Note:** Check whether `dev.db` already contains your client's data before seeding or resetting.

4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Environment Variables (Google Drive Backup)

Create a `.env` file in the project root if you want to enable Google Drive backups. Local backups and all other application features work without `.env`.

```env
GOOGLE_CLIENT_ID="your-google-oauth-client-id"
GOOGLE_CLIENT_SECRET="your-google-oauth-client-secret"
# Optional — defaults to http://localhost:3000/api/backup/oauth/callback
GOOGLE_REDIRECT_URI="http://localhost:3000/api/backup/oauth/callback"
```

### Google Cloud Console Setup
1. Create a project in [Google Cloud Console](https://console.cloud.google.com/).
2. Enable the **Google Drive API**.
3. Configure the **OAuth Consent Screen** (External or Internal; add your client's Gmail as a Test User if in Testing mode).
4. Create **OAuth 2.0 Client ID** (Web application) and add the Authorized Redirect URI:
   - `http://localhost:3000/api/backup/oauth/callback` (for `npm run dev`)
   - `http://localhost:3456/api/backup/oauth/callback` (if connecting from Electron mode — set `GOOGLE_REDIRECT_URI` accordingly)
5. Go to **Settings → Backup & Restore → Settings**, enable **Google Drive Cloud Backup**, and click **Connect Google Drive**.

---

## Desktop Mode & Windows Installer (Electron)

The project includes an Electron wrapper (`electron/main.js`) that runs the Next.js server on port `3456` and opens the app in a desktop window.

- **Run Electron in development mode:**
  ```bash
  npm run electron:dev
  ```

- **Build an unpacked Windows app directory (`dist-electron/`):**
  ```bash
  npm run electron:pack
  ```

- **Build a Windows NSIS installer (`dist-electron/`):**
  ```bash
  npm run electron:build
  ```

---

## Database Schema Overview

Defined in [`prisma/schema.prisma`](prisma/schema.prisma):

- **Company & Menu:** `CompanySettings`, `Category`, `SubCategory`, `FoodItem`, `MenuTemplate`, `MenuTemplateItem`
- **Quotations:** `Client`, `Quotation` *(soft-deletable)*, `QuotationDay`, `EventSession`, `SessionItem`
- **Billing:** `Bill` *(soft-deletable)*, `BillItem`
- **Cash Book:** `CashBookDay`, `CashBookEntry` *(soft-deletable)*
- **Employees:** `Employee`, `Attendance`, `SalaryAdvance`
- **Backups & Auditing:** `BackupSettings`, `BackupHistory`, `AuditLog`

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Next.js development server on port `3000` |
| `npm run build` | Builds optimized Next.js production bundle (`output: "standalone"`) |
| `npm run start` | Starts Next.js production server |
| `npm run lint` | Runs ESLint |
| `npm run electron:dev` | Launches the Electron desktop window against `next dev` on port `3456` |
| `npm run electron:pack` | Runs `next build` and packages an unpacked Windows build via `electron-builder` |
| `npm run electron:build` | Runs `next build` and generates a Windows NSIS installer via `electron-builder` |
| `npx prisma generate` | Regenerates the Prisma Client |
| `npx prisma migrate dev` | Creates/applies SQLite migrations in development |
| `npx prisma db seed` | Runs `prisma/seed.ts` via `tsx` |

---

## API Endpoints Reference

| Area | Endpoints |
| --- | --- |
| **Dashboard & Settings** | `GET /api/stats`, `GET/PUT /api/settings` |
| **Quotations & Clients** | `GET/POST /api/quotations`, `GET/PUT/DELETE /api/quotations/[id]`, `GET/POST /api/clients` |
| **Bills** | `GET/POST /api/bills`, `GET/PUT/DELETE /api/bills/[id]` |
| **Cash Book** | `GET/POST /api/cashbook`, `GET /api/cashbook/day`, `POST /api/cashbook/entries`, `PUT/DELETE /api/cashbook/entries/[id]`, `POST /api/cashbook/upload`, `GET /api/cashbook/export` |
| **Employees** | `GET/POST /api/employees`, `PUT/DELETE /api/employees/[id]`, `GET/POST /api/employees/attendance`, `GET/POST /api/employees/upad`, `DELETE /api/employees/upad/[id]`, `GET /api/employees/export` |
| **Menu & Templates** | `GET/POST /api/categories`, `PUT/DELETE /api/categories/[id]`, `GET/POST /api/sub-categories`, `PUT/DELETE /api/sub-categories/[id]`, `GET/POST /api/food-items`, `PUT/DELETE /api/food-items/[id]`, `GET/POST /api/templates`, `GET/PUT/DELETE /api/templates/[id]` |
| **Backup & Restore** | `GET/POST /api/backup`, `GET /api/backup/status`, `POST /api/backup/create`, `GET /api/backup/download`, `POST /api/backup/restore`, `DELETE /api/backup/delete`, `POST /api/backup/upload`, `POST /api/backup/connect-google`, `GET /api/backup/oauth/callback`, `POST /api/backup/disconnect` |

---

## Notes & Prerequisites for Packaging

Before running `npm run electron:build` or `npm run electron:pack`:
1. **Add an Application Icon:** `package.json` references `electron/icon.ico` for the Windows app, installer, and uninstaller icons, which is not currently present in `electron/`. Place a valid `.ico` file at `electron/icon.ico` before building the installer.
2. **Verify Production Server Startup in `electron/main.js`:** `electron/main.js` sets `PORT="3456"` and spawns `node_modules/.bin/next start --port 3456` from `process.resourcesPath/app` in packaged mode, and assumes `dev.db` exists in the project root as the `extraResources` seed database. Test packaged output (`npm run electron:pack`) on the target Windows environment before distributing the NSIS installer.
