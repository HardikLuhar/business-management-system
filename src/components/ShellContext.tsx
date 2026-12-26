"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

interface ShellContextValue {
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
}

const ShellContext = createContext<ShellContextValue>({
  mobileNavOpen: false,
  setMobileNavOpen: () => {},
  sidebarCollapsed: false,
  toggleSidebarCollapsed: () => {},
});

const COLLAPSE_KEY = "catness_sidebar_collapsed";
const COLLAPSE_EVENT = "catness-sidebar-collapse";

function subscribeCollapse(callback: () => void) {
  window.addEventListener(COLLAPSE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(COLLAPSE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getCollapseSnapshot() {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export function ShellProvider({ children }: { children: ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const sidebarCollapsed = useSyncExternalStore(subscribeCollapse, getCollapseSnapshot, () => false);

  const toggleSidebarCollapsed = useCallback(() => {
    const next = !getCollapseSnapshot();
    try {
      window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(COLLAPSE_EVENT));
  }, []);

  return (
    <ShellContext.Provider
      value={{ mobileNavOpen, setMobileNavOpen, sidebarCollapsed, toggleSidebarCollapsed }}
    >
      {children}
    </ShellContext.Provider>
  );
}

export function useShell() {
  return useContext(ShellContext);
}
