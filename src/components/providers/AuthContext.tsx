"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { AUTH_EXPIRED_EVENT, authApi } from "../../lib/api";
import type { User, UserRole } from "../../lib/types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  error: string | null;
  refreshUser: () => Promise<User | null>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getHomeRouteForRole(role: UserRole): string {
  return role === "MENTOR" ? "/mentor/dashboard" : "/dashboard";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const response = await authApi.getMe();
      setError(null);
      setUser(response.user);
      return response.user;
    } catch (err) {
      setUser(null);
      setError(err instanceof Error ? err.message : "Not authenticated.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    authApi
      .getMe()
      .then((response) => {
        if (!active) return;
        setError(null);
        setUser(response.user);
      })
      .catch((err) => {
        if (!active) return;
        setUser(null);
        setError(err instanceof Error ? err.message : "Not authenticated.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const onAuthExpired = () => {
      if (!active) return;
      setUser(null);
      setLoading(false);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onAuthExpired);

    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, onAuthExpired);
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, error, refreshUser, setUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

export function useRequireAuth(options?: {
  allowedRoles?: UserRole[];
  redirectUnauthenticatedTo?: string;
}) {
  const { user, loading, refreshUser, logout, setUser } = useAuth();
  const router = useRouter();
  const allowedKey = options?.allowedRoles?.join(",") || "";

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace(options?.redirectUnauthenticatedTo || "/login");
      return;
    }

    if (
      options?.allowedRoles &&
      options.allowedRoles.length > 0 &&
      !options.allowedRoles.includes(user.role)
    ) {
      router.replace(getHomeRouteForRole(user.role));
    }
  }, [
    loading,
    user,
    router,
    allowedKey,
    options?.redirectUnauthenticatedTo,
    options?.allowedRoles,
  ]);

  const authorized =
    Boolean(user) &&
    (!options?.allowedRoles ||
      options.allowedRoles.length === 0 ||
      (user ? options.allowedRoles.includes(user.role) : false));

  return { user, loading, authorized, refreshUser, logout, setUser };
}
