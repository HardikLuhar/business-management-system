"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { useAppConfig } from "./AppConfigContext";
import { useAuth } from "./AuthContext";
import { getRequiredModuleForPathClient } from "@/lib/moduleRoutes";

export function ModuleGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { config, loading, isModuleEnabled } = useAppConfig();
  const { isAdmin } = useAuth();

  if (loading || pathname === "/login" || pathname === "/setup" || pathname === "/settings") {
    return <>{children}</>;
  }

  const required = getRequiredModuleForPathClient(pathname);
  if (required && !isModuleEnabled(required)) {
    return (
      <div className="p-6 sm:p-10 max-w-lg mx-auto">
        <div className="card p-8 text-center space-y-3.5">
          <div className="w-11 h-11 rounded-full bg-warning-bg border border-warning-border flex items-center justify-center mx-auto text-warning-fg">
            <Lock size={20} />
          </div>
          <h1 className="text-lg font-semibold text-ink">Module disabled</h1>
          <p className="text-sm text-ink-secondary leading-5">
            This module is turned off in your CatNess settings. Existing records remain safely stored and were not deleted.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link href="/" className="btn-secondary btn-sm">
              Back to Dashboard
            </Link>
            {isAdmin && config.setupCompleted && (
              <Link href="/settings" className="btn-primary btn-sm">
                Open Settings
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
