"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAppConfig } from "./AppConfigContext";
import { useAuth } from "./AuthContext";
import { useUnsavedChanges } from "./UnsavedChangesContext";

export interface BusinessItem {
  id: number;
  slug: string;
  name: string;
  quotationPrefix: string;
  billPrefix: string;
  isActive: boolean;
}

interface BusinessContextValue {
  businesses: BusinessItem[];
  activeBusinessId: number;
  activeBusiness: BusinessItem | null;
  setActiveBusinessId: (id: number) => void;
  /** Switches business without prompting (used when opening a record from the other business). */
  forceSetBusinessId: (id: number) => void;
  loading: boolean;
}

const BUSINESS_COOKIE_NAME = "catness_business_id";
const STORAGE_KEY = "catness_last_business_id";

const BusinessContext = createContext<BusinessContextValue>({
  businesses: [],
  activeBusinessId: 1,
  activeBusiness: null,
  setActiveBusinessId: () => {},
  forceSetBusinessId: () => {},
  loading: true,
});

function persistBusiness(id: number) {
  if (typeof document !== "undefined") {
    document.cookie = `${BUSINESS_COOKIE_NAME}=${id}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(id));
    } catch {
      /* ignore */
    }
  }
}

export function BusinessProvider({ children }: { children: ReactNode }) {
  const { config } = useAppConfig();
  const { user, loading: authLoading } = useAuth();
  const { confirmDiscardIfDirty } = useUnsavedChanges();
  const [businesses, setBusinesses] = useState<BusinessItem[]>([]);
  const [activeBusinessId, setActiveBusinessIdState] = useState<number>(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    fetch("/api/businesses")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list: BusinessItem[] = Array.isArray(data.businesses) ? data.businesses : [];
        setBusinesses(list);

        let chosen = Number(data.activeBusinessId) || list[0]?.id || 1;
        if (typeof window !== "undefined") {
          const saved = Number(window.localStorage.getItem(STORAGE_KEY));
          if (saved && list.some((b) => b.id === saved)) {
            chosen = saved;
          }
        }
        // If only one business is enabled, always lock to it
        if (list.length === 1) {
          chosen = list[0].id;
        } else if (!list.some((b) => b.id === chosen) && list[0]) {
          chosen = list[0].id;
        }

        setActiveBusinessIdState(chosen);
        persistBusiness(chosen);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [config.cateringEnabled, config.farmhouseEnabled, authLoading, user]);

  const forceSetBusinessId = useCallback((id: number) => {
    persistBusiness(id);
    setActiveBusinessIdState(id);
  }, []);

  const setActiveBusinessId = useCallback(
    (id: number) => {
      if (id === activeBusinessId) return;
      void confirmDiscardIfDirty().then((ok) => {
        if (!ok) return;
        persistBusiness(id);
        setActiveBusinessIdState(id);
      });
    },
    [activeBusinessId, confirmDiscardIfDirty]
  );

  const activeBusiness =
    businesses.find((b) => b.id === activeBusinessId) || businesses[0] || null;

  return (
    <BusinessContext.Provider
      value={{
        businesses,
        activeBusinessId,
        activeBusiness,
        setActiveBusinessId,
        forceSetBusinessId,
        loading,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  return useContext(BusinessContext);
}
