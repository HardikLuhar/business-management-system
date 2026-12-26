/**
 * Release and landing-page configuration for the standalone CATNESS download website.
 * Update `downloadUrl`, `fileSize`, and `releaseDate` whenever a new Windows installer is published.
 */
export interface DownloadConfig {
  appName: string;
  version: string;
  /** Verified HTTPS release URL (e.g. GitHub Releases asset URL). */
  downloadUrl: string | null;
  /** Exact built installer file size (e.g. "137.4 MB"). */
  fileSize: string | null;
  supportedOs: string;
  releaseDate: string | null;
  installerFilename: string;
}

export const DOWNLOAD_CONFIG: DownloadConfig = {
  appName: "CATNESS",
  version: "1.0.0",
  downloadUrl:
    "https://github.com/HardikLuhar/business-management-system/releases/download/v1.0.0/CatNess-Setup-1.0.0.exe",
  fileSize: "137.4 MB",
  supportedOs: "Windows 10 / 11 (64-bit)",
  releaseDate: "2026-12-27",
  installerFilename: "CatNess-Setup-1.0.0.exe",
};

export interface ScreenshotItem {
  id: string;
  label: string;
  title: string;
  description: string;
  src: string;
  alt: string;
}

export const APP_SCREENSHOTS: ScreenshotItem[] = [
  {
    id: "dashboard-catering",
    label: "Dashboard",
    title: "Catering workspace overview",
    description:
      "Track quotations, bills, food catalog counts, pending dues, cash book totals, and backup health from one calm workspace.",
    src: "/images/landing/screen-dashboard-catering.png",
    alt: "CATNESS Catering dashboard displaying summary metrics, pending bill dues, cash book overview, module shortcuts, and backup status",
  },
  {
    id: "dashboard-farmhouse",
    label: "Farmhouse",
    title: "Dedicated Farmhouse workspace",
    description:
      "Switch between Catering and Farmhouse using the top switcher while keeping navigation, totals, and records cleanly separated.",
    src: "/images/landing/screen-dashboard-farmhouse.png",
    alt: "CATNESS Farmhouse workspace dashboard with property counts, events, bills, and farmhouse module shortcuts",
  },
  {
    id: "quotations",
    label: "Quotations",
    title: "Quotation management",
    description:
      "Search, filter by status, print A4 PDFs, export Word files, duplicate past quotes, or open a prefilled bill in one click.",
    src: "/images/landing/screen-quotations.png",
    alt: "CATNESS Quotations table showing status badges, event dates, session counts, guest totals, and row actions",
  },
  {
    id: "bills",
    label: "Billing",
    title: "Invoices & part payments",
    description:
      "Monitor billed totals, received amounts, pending balances, and unlinked legacy bills with clear payment status badges.",
    src: "/images/landing/screen-bills.png",
    alt: "CATNESS Bills list displaying invoice numbers, customers, totals, paid amounts, pending balances, and payment statuses",
  },
  {
    id: "calendar",
    label: "Calendar",
    title: "Unified event calendar",
    description:
      "See confirmed and tentative Catering events, Farmhouse bookings, and blocked maintenance dates side by side in one month grid.",
    src: "/images/landing/screen-calendar.png",
    alt: "CATNESS Calendar showing Catering bookings, Farmhouse stays, and blocked dates across a month grid with an agenda panel",
  },
  {
    id: "properties",
    label: "Properties",
    title: "Farmhouse properties & facilities",
    description:
      "Manage property photos, guest capacity, daily pricing, extra-charge facilities, maintenance flags, and upcoming blocked dates.",
    src: "/images/landing/screen-farmhouse-properties.png",
    alt: "CATNESS Farmhouse Properties grid showing property cards, daily rates, guest capacity, and facility badges",
  },
  {
    id: "reports",
    label: "Reports",
    title: "Financial reports & exports",
    description:
      "Filter by Catering, Farmhouse, or Combined scope with an explicit separation between Bill Payments and Cash Book income.",
    src: "/images/landing/screen-reports.png",
    alt: "CATNESS Financial Reports page showing billing summary, separate cash book totals, and accounting separation note",
  },
];
