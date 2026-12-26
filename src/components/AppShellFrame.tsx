"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { ModuleGate } from "@/components/ModuleGate";
import { GujaratiTyping } from "@/components/GujaratiTyping";

/**
 * Separates public marketing pages (/site) from the authenticated application shell
 * so the landing page renders with normal document scrolling and zero app chrome.
 */
export function AppShellFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPublicSite = pathname === "/site" || pathname.startsWith("/site/");

  if (isPublicSite) {
    return <div className="min-h-screen bg-app text-ink">{children}</div>;
  }

  return (
    <>
      <div className="flex h-screen overflow-hidden bg-app">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <TopBar />
          <main className="flex-1 overflow-y-auto pb-16">
            <ModuleGate>{children}</ModuleGate>
          </main>
        </div>
      </div>
      <GujaratiTyping />
    </>
  );
}
