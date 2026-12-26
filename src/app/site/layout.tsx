import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CATNESS — Catering & Farmhouse Business Management Software",
  description:
    "Manage your catering operations and farmhouse business from one offline-first application with quotations, events, billing, cash book, staff, and local backups.",
};

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
