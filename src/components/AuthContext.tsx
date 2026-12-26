"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

export type UserRole = "Admin" | "Owner" | "NormalUser";

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  role: UserRole;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  isAdmin: boolean;
  isOwner: boolean;
  isNormalUser: boolean;
  canWrite: boolean;
  canDelete: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  canManageBackup: boolean;
  canManageUsers: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshAuth: async () => {},
  isAdmin: false,
  isOwner: false,
  isNormalUser: false,
  canWrite: false,
  canDelete: false,
  canViewReports: false,
  canManageSettings: false,
  canManageBackup: false,
  canManageUsers: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/status");
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.authenticated && data.user ? data.user : null);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname === "/login") {
      return;
    }
    let active = true;
    fetch("/api/auth/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setUser(data.authenticated && data.user ? data.user : null);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const role = user?.role;
  const isAdmin = role === "Admin";
  const isOwner = role === "Owner";
  const isNormalUser = role === "NormalUser";

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshAuth,
        isAdmin,
        isOwner,
        isNormalUser,
        canWrite: isAdmin || isNormalUser,
        canDelete: isAdmin,
        canViewReports: isAdmin || isOwner,
        canManageSettings: isAdmin,
        canManageBackup: isAdmin,
        canManageUsers: isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
