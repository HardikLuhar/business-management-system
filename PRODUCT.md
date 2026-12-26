# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Small business owners and operators** running Catering and/or Farmhouse businesses on a local computer (single-PC or LAN web app, with future Windows desktop packaging via Electron).
- **Three access roles:**
  - **Admin:** Full operational control including users, business/module configuration, backup/restore, settings, and deletion.
  - **Owner:** Cross-business visibility across Catering and Farmhouse, plus financial reports and exports; no user management or restore.
  - **Normal User:** Daily operational entry (quotations, events, bills, payments, customers, cash book, attendance); no reports, settings, backup/restore, or record deletion.

## Product Purpose
CatNess is an offline-first dual-business management system for **Catering** and **Farmhouse** operations. It keeps quotations, events, billing, part payments, security deposits, availability blocking, shared customers, daily cash book, employee attendance/salary, and financial reports unified in one local SQLite database with full backup and Google Drive sync support.

## Positioning
Designed specifically for combined or standalone **Catering + Farmhouse** operations in India (INR formatting, optional Gujarati transliteration, WhatsApp sharing, print-ready A4 bills/quotations, phone-normalised customer matching, and refundable farmhouse security deposits kept strictly separate from income).

## Operating Context
- Daily desk operations on laptops/desktops and quick checks on tablets/phones.
- Frequent creation of quotations, events, bills, payment entries, and attendance updates.
- Printing and saving A4 PDFs via browser Print-to-PDF, exporting Word (`.docx`) and Excel (`.xlsx`) reports, and sharing summaries via WhatsApp.
- Multi-user login backed by local SQLite (WAL mode) with soft delete and audit logging.

## Capabilities and Constraints
- **Dual-business workspace:** Catering and Farmhouse share Customers, Cash Book concepts, Employees, Calendar, Settings, and Reports (with separate `businessId` scoping on Quotations, Bills, Cash Book entries/days, and number series).
- **Configurable modules:** Admin selects active business types and modules during first-run setup or in Settings; disabling a module hides/blocks it without deleting data.
- **Confirmed modules only:** Dashboard, Calendar, Customers (with duplicate review and unlinked bill linking), Quotations (Catering & Farmhouse), Catering Events, Bills (Catering & Farmhouse, including standalone Farmhouse bills), Food Items, Categories, Farmhouse Properties & Facilities, Availability (blocked dates), Security Deposits, Cash Book, Employees (job role, 4-state attendance, advances, salary), Reports, Settings (Company, Users, Modules, Backup/Restore).
- **No unrequested modules:** Do not add Meals, Food Inventory, or Guests modules.
- **Document numbering:** Optional user-entered numbers on quotations, events, and bills (no forced required validation or popup prompts).
- **Accounting integrity:** Bill payments are not automatically posted to the Cash Book; Reports display them separately with an explicit notice. Refundable security deposits are excluded from income. Employee salary is shared and shown only in Combined reports.
- **Preservation constraints:** Preserve all existing APIs, Prisma schema/migrations, RBAC checks, soft deletes, audit logs, WhatsApp share, Word/Excel exports, and crisp white A4 printable documents. Do not modify `electron/` files during web redesign work.

## Brand Commitments
- **Name:** CatNess
- **Visual identity direction (approved):** Clean, minimal, calm enterprise SaaS aesthetic anchored on Deep Forest Green (`#203F30`), Sage Green (`#789477`), Warm Off-White (`#F6F7F3`), White cards (`#FFFFFF`), Soft Hairline Borders (`#E5E8E1`), and dark charcoal-green typography.
- **Localization:** English UI with optional Gujarati transliteration assistant on text inputs.

## Evidence on Hand
- Live application codebase with 40 Next.js App Router pages, 36 Prisma models, and 76 API/page routes.
- Isolated seeded test database (`test.db`) containing realistic Catering and Farmhouse records, sample logos/signatures/QR SVGs, and property photos (`uploads/fh_sample_*.png`).
- No fabricated marketing claims, testimonials, or mock data.

## Product Principles
1. **Operational clarity over decoration:** High-contrast, scanable tables, clear status indicators, and calm spacing for everyday business entry.
2. **One workspace, clean boundaries:** Switch smoothly between Catering and Farmhouse when both are enabled, while keeping the Calendar unified and accounting rules explicit.
3. **Never silently lose or corrupt data:** Confirmation dialogs for destructive or unsaved-switch actions, phone-based customer matching with conflict resolution, soft deletes, and audit attribution.
4. **Print and export reliability:** On-screen elegance must never degrade crisp white A4 printable documents, Word files, or Excel exports.

## Accessibility & Inclusion
- WCAG AA contrast (≥ 4.5:1 body/secondary text, ≥ 3:1 large text and UI controls).
- Keyboard-navigable dialogs, drawers, tabs, and visible focus rings.
- Respect `prefers-reduced-motion: reduce`.
- Responsive navigation and scrollable tables across desktop, tablet, and mobile viewports.
