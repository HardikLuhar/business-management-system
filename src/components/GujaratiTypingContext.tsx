"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

interface GujaratiTypingContextType {
  gujaratiTypingEnabled: boolean;
  setGujaratiTypingEnabled: (enabled: boolean) => void;
}

const GujaratiTypingContext = createContext<GujaratiTypingContextType>({
  gujaratiTypingEnabled: false,
  setGujaratiTypingEnabled: () => {},
});

export function GujaratiTypingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [gujaratiTypingEnabled, setGujaratiTypingEnabled] = useState(false);

  useEffect(() => {
    if (pathname === "/login") {
      return;
    }

    let active = true;
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setGujaratiTypingEnabled(Boolean(data.gujaratiTyping));
      })
      .catch(() => {
        // Keep current state if settings cannot be fetched (e.g., offline or unauthenticated)
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  return (
    <GujaratiTypingContext.Provider
      value={{ gujaratiTypingEnabled, setGujaratiTypingEnabled }}
    >
      {children}
    </GujaratiTypingContext.Provider>
  );
}

export function useGujaratiTyping() {
  return useContext(GujaratiTypingContext);
}
