"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { notificationsApi } from "../../lib/api";
import type { NotificationItem } from "../../lib/types";
import { useAuth } from "./AuthContext";

interface NotificationContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined
);

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await notificationsApi.getAll();
      setNotifications(res.notifications || []);
    } catch {
      // Keep current notifications if transient network failure occurs
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const syncNotifications = async () => {
      try {
        const res = await notificationsApi.getAll();
        if (active) setNotifications(res.notifications || []);
      } catch {
        // Retain current notifications during brief offline periods
      } finally {
        if (active) setLoading(false);
      }
    };

    void syncNotifications();

    const interval = window.setInterval(() => {
      void syncNotifications();
    }, 15000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncNotifications();
      }
    };
    const onForeground = () => {
      void syncNotifications();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onForeground);
    window.addEventListener("online", onForeground);
    window.addEventListener("popstate", onForeground);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onForeground);
      window.removeEventListener("online", onForeground);
      window.removeEventListener("popstate", onForeground);
    };
  }, [user]);

  const activeNotifications = useMemo(
    () => (user ? notifications : []),
    [user, notifications]
  );

  const unreadCount = useMemo(
    () => activeNotifications.filter((n) => !n.isRead).length,
    [activeNotifications]
  );

  const markAsRead = useCallback(async (id: string) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
      );
    } catch {
      // Leave state unchanged on error
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) =>
        prev.map((item) => ({ ...item, isRead: true }))
      );
    } catch {
      // Leave state unchanged on error
    }
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications: activeNotifications,
        unreadCount,
        loading,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      "useNotifications must be used within a NotificationProvider"
    );
  }
  return ctx;
}
