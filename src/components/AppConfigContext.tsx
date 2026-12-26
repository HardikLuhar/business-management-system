"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthContext";

export interface AppConfigClient {
  setupCompleted: boolean;
  cateringEnabled: boolean;
  farmhouseEnabled: boolean;
  enabledModules: string[];
  maxCateringEventsPerDay: number;
}

interface AppConfigContextValue {
  config: AppConfigClient;
  loading: boolean;
  isModuleEnabled: (key: string) => boolean;
  refreshConfig: () => Promise<void>;
}

const DEFAULT_CONFIG: AppConfigClient = {
  setupCompleted: true,
  cateringEnabled: true,
  farmhouseEnabled: false,
  enabledModules: [
    "customers",
    "cashbook",
    "employees",
    "calendar",
    "settings",
    "reports",
    "catering_quotations",
    "catering_bills",
    "catering_menu",
    "catering_events",
  ],
  maxCateringEventsPerDay: 3,
};

const AppConfigContext = createContext<AppConfigContextValue>({
  config: DEFAULT_CONFIG,
  loading: true,
  isModuleEnabled: () => true,
  refreshConfig: async () => {},
});

export function AppConfigProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAdmin } = useAuth();
  const [config, setConfig] = useState<AppConfigClient>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);

  const refreshConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/app-config");
      if (!res.ok) return;
      const data = await res.json();
      setConfig({
        setupCompleted: Boolean(data.setupCompleted),
        cateringEnabled: Boolean(data.cateringEnabled),
        farmhouseEnabled: Boolean(data.farmhouseEnabled),
        enabledModules: Array.isArray(data.enabledModules) ? data.enabledModules : DEFAULT_CONFIG.enabledModules,
        maxCateringEventsPerDay: Number(data.maxCateringEventsPerDay) || 3,
      });
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/site" || pathname.startsWith("/site/")) return;
    let active = true;
    fetch("/api/app-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setConfig({
          setupCompleted: Boolean(data.setupCompleted),
          cateringEnabled: Boolean(data.cateringEnabled),
          farmhouseEnabled: Boolean(data.farmhouseEnabled),
          enabledModules: Array.isArray(data.enabledModules)
            ? data.enabledModules
            : DEFAULT_CONFIG.enabledModules,
          maxCateringEventsPerDay: Number(data.maxCateringEventsPerDay) || 3,
        });
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pathname, user?.id]);

  // First-time fresh install redirect to /setup for Admin only
  useEffect(() => {
    if (loading || pathname === "/login" || pathname === "/setup" || pathname === "/site" || pathname.startsWith("/site/")) return;
    if (user && isAdmin && !config.setupCompleted) {
      router.replace("/setup");
    }
  }, [loading, pathname, user, isAdmin, config.setupCompleted, router]);

  const isModuleEnabled = useCallback(
    (key: string) => {
      if (key === "settings") return true;
      return config.enabledModules.includes(key);
    },
    [config.enabledModules]
  );

  return (
    <AppConfigContext.Provider value={{ config, loading, isModuleEnabled, refreshConfig }}>
      {children}
    </AppConfigContext.Provider>
  );
}

export function useAppConfig() {
  return useContext(AppConfigContext);
}
