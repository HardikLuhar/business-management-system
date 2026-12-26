/** Client-safe mapping from route pathname to module key (no Prisma imports). */
export function getRequiredModuleForPathClient(pathname: string): string | null {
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
