"use client";

import { useState, type ReactNode } from "react";
import type { UserRole } from "../../lib/types";
import { useRequireAuth } from "../providers/AuthContext";
import { DashboardSkeleton } from "../ui/LoadingSkeleton";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  allowedRoles?: UserRole[];
  redirectUnauthenticatedTo?: string;
  children: ReactNode;
}

export function DashboardLayout({
  title,
  subtitle,
  allowedRoles,
  redirectUnauthenticatedTo = "/login",
  children,
}: DashboardLayoutProps) {
  const { user, loading, authorized } = useRequireAuth({
    allowedRoles,
    redirectUnauthenticatedTo,
  });

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading || !authorized || !user) {
    return (
      <div className="min-h-screen bg-background p-4 sm:p-8">
        <div className="mx-auto max-w-7xl">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar
        user={user}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={user}
          title={title}
          subtitle={subtitle}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
