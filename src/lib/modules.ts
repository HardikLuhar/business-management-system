import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./prisma";

export const COMMON_MODULES = [
  "customers",
  "cashbook",
  "employees",
  "calendar",
  "settings",
  "reports",
] as const;

export const CATERING_MODULES = [
  "catering_quotations",
  "catering_bills",
  "catering_menu",
  "catering_events",
] as const;

export const FARMHOUSE_MODULES = [
  "farmhouse_quotations",
  "farmhouse_bills",
  "farmhouse_events",
  "farmhouse_properties",
  "farmhouse_facilities",
  "farmhouse_availability",
  "farmhouse_checkinout",
  "farmhouse_deposits",
] as const;

export type CommonModuleKey = (typeof COMMON_MODULES)[number];
export type CateringModuleKey = (typeof CATERING_MODULES)[number];
export type FarmhouseModuleKey = (typeof FARMHOUSE_MODULES)[number];
export type ModuleKey = CommonModuleKey | CateringModuleKey | FarmhouseModuleKey;

export const ALL_MODULE_KEYS: readonly ModuleKey[] = [
  ...COMMON_MODULES,
  ...CATERING_MODULES,
  ...FARMHOUSE_MODULES,
];

export const MODULE_LABELS: Record<ModuleKey, { label: string; description: string; group: "common" | "catering" | "farmhouse" }> = {
  customers: { label: "Customers", description: "Shared customer list, profiles, duplicates, and unlinked bills", group: "common" },
  cashbook: { label: "Cash Book", description: "Daily income & expense ledger per business", group: "common" },
  employees: { label: "Employees", description: "Shared staff profiles, attendance, advances, and salary", group: "common" },
  calendar: { label: "Calendar", description: "Combined schedule showing both enabled businesses", group: "common" },
  settings: { label: "Settings", description: "Company branding, modules, users, and backups", group: "common" },
  reports: { label: "Reports", description: "Catering, Farmhouse, and Combined summaries (Admin/Owner)", group: "common" },
  catering_quotations: { label: "Quotations", description: "Catering & decoration quotations", group: "catering" },
  catering_bills: { label: "Bills", description: "Catering invoices and part payments", group: "catering" },
  catering_menu: { label: "Menu", description: "Food items, categories, and menu templates", group: "catering" },
  catering_events: { label: "Catering Events", description: "Booked catering events, sessions, advances, and capacity warnings", group: "catering" },
  farmhouse_quotations: { label: "Quotations", description: "Farmhouse stay/booking quotations", group: "farmhouse" },
  farmhouse_bills: { label: "Bills", description: "Farmhouse invoices with rent, facilities, and deposit summary", group: "farmhouse" },
  farmhouse_events: { label: "Farmhouse Events", description: "Confirmed farmhouse bookings and status workflow", group: "farmhouse" },
  farmhouse_properties: { label: "Properties", description: "Farmhouse properties, photos, capacity, and pricing", group: "farmhouse" },
  farmhouse_facilities: { label: "Facilities", description: "Per-property amenities, charges, and maintenance status", group: "farmhouse" },
  farmhouse_availability: { label: "Availability", description: "Blocked dates and overlap prevention", group: "farmhouse" },
  farmhouse_checkinout: { label: "Check-in / Check-out", description: "Actual guests, timing, extra charges, and damage deductions", group: "farmhouse" },
  farmhouse_deposits: { label: "Security Deposits", description: "Refundable deposit ledger kept separate from income", group: "farmhouse" },
};

export interface AppConfigDTO {
  setupCompleted: boolean;
  cateringEnabled: boolean;
  farmhouseEnabled: boolean;
  enabledModules: ModuleKey[];
  maxCateringEventsPerDay: number;
}

const DEFAULT_EXISTING_MODULES: ModuleKey[] = [
  ...COMMON_MODULES,
  ...CATERING_MODULES,
];

export function sanitizeModules(
  rawModules: unknown,
  cateringEnabled: boolean,
  farmhouseEnabled: boolean
): ModuleKey[] {
  const allowed = new Set<string>(COMMON_MODULES);
  if (cateringEnabled) CATERING_MODULES.forEach((m) => allowed.add(m));
  if (farmhouseEnabled) FARMHOUSE_MODULES.forEach((m) => allowed.add(m));

  const list = Array.isArray(rawModules) ? rawModules : [];
  const filtered = new Set<ModuleKey>();
  // Settings is always kept enabled so Admin can never lock themselves out
  filtered.add("settings");
  for (const item of list) {
    if (typeof item === "string" && allowed.has(item)) {
      filtered.add(item as ModuleKey);
    }
  }
  return Array.from(filtered);
}

/** Loads (or safely initializes) the singleton AppConfig record. */
export async function getAppConfig(): Promise<AppConfigDTO> {
  let row = await prisma.appConfig.findUnique({ where: { id: 1 } });
  if (!row) {
    const [userCount, qCount, bCount] = await Promise.all([
      prisma.user.count(),
      prisma.quotation.count(),
      prisma.bill.count(),
    ]);
    const isExisting = userCount > 1 || qCount > 0 || bCount > 0;
    row = await prisma.appConfig.create({
      data: {
        id: 1,
        setupCompleted: isExisting,
        cateringEnabled: true,
        farmhouseEnabled: false,
        enabledModulesJson: JSON.stringify(DEFAULT_EXISTING_MODULES),
        maxCateringEventsPerDay: 3,
      },
    });
  }

  let parsed: unknown = DEFAULT_EXISTING_MODULES;
  try {
    parsed = JSON.parse(row.enabledModulesJson || "[]");
  } catch {
    parsed = DEFAULT_EXISTING_MODULES;
  }

  return {
    setupCompleted: row.setupCompleted,
    cateringEnabled: row.cateringEnabled,
    farmhouseEnabled: row.farmhouseEnabled,
    enabledModules: sanitizeModules(parsed, row.cateringEnabled, row.farmhouseEnabled),
    maxCateringEventsPerDay: row.maxCateringEventsPerDay > 0 ? row.maxCateringEventsPerDay : 3,
  };
}

export async function isModuleEnabled(moduleKey: ModuleKey): Promise<boolean> {
  const cfg = await getAppConfig();
  return cfg.enabledModules.includes(moduleKey);
}

/** Server-side module gate for API routes. Returns 403 if the module is disabled. */
export async function requireModule(
  moduleKey: ModuleKey
): Promise<{ ok: true; config: AppConfigDTO } | { ok: false; response: NextResponse }> {
  const config = await getAppConfig();
  if (!config.enabledModules.includes(moduleKey)) {
    const label = MODULE_LABELS[moduleKey]?.label || moduleKey;
    return {
      ok: false,
      response: NextResponse.json(
        { error: `The "${label}" module is currently disabled.`, code: "MODULE_DISABLED" },
        { status: 403 }
      ),
    };
  }
  return { ok: true, config };
}

/** Helper to check whether a route pathname belongs to a module (used by client gate). */
export function getRequiredModuleForPath(pathname: string): ModuleKey | null {
  if (pathname === "/clients" || pathname.startsWith("/clients/")) return "customers";
  if (pathname === "/cashbook" || pathname.startsWith("/cashbook/")) return "cashbook";
  if (pathname === "/employees" || pathname.startsWith("/employees/")) return "employees";
  if (pathname === "/calendar" || pathname.startsWith("/calendar/")) return "calendar";
  if (pathname === "/reports" || pathname.startsWith("/reports/")) return "reports";
  if (pathname === "/food-items" || pathname.startsWith("/food-items/")) return "catering_menu";
  if (pathname === "/categories" || pathname.startsWith("/categories/")) return "catering_menu";
  if (pathname === "/catering-events" || pathname.startsWith("/catering-events/")) return "catering_events";
  if (pathname === "/farmhouse/properties" || pathname.startsWith("/farmhouse/properties/")) return "farmhouse_properties";
  if (pathname === "/farmhouse/availability" || pathname.startsWith("/farmhouse/availability/")) return "farmhouse_availability";
  if (pathname === "/farmhouse/quotations" || pathname.startsWith("/farmhouse/quotations/")) return "farmhouse_quotations";
  if (pathname === "/farmhouse/events" || pathname.startsWith("/farmhouse/events/")) return "farmhouse_events";
  if (pathname === "/farmhouse/bills" || pathname.startsWith("/farmhouse/bills/")) return "farmhouse_bills";
  if (pathname === "/farmhouse/deposits" || pathname.startsWith("/farmhouse/deposits/")) return "farmhouse_deposits";
  if (pathname === "/quotations" || pathname.startsWith("/quotations/")) return "catering_quotations";
  if (pathname === "/bills" || pathname.startsWith("/bills/")) return "catering_bills";
  return null;
}

/** Helper for API routes that share Quotation/Bill tables between Catering and Farmhouse. */
export async function requireBusinessModule(
  request: NextRequest,
  businessId: number,
  kind: "quotations" | "bills"
) {
  const key: ModuleKey =
    businessId === 2
      ? kind === "quotations"
        ? "farmhouse_quotations"
        : "farmhouse_bills"
      : kind === "quotations"
      ? "catering_quotations"
      : "catering_bills";
  void request;
  return requireModule(key);
}
