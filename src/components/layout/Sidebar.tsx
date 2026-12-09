"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Compass,
  GraduationCap,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquare,
  PlusCircle,
  Settings,
  User as UserIcon,
  Users,
  Video,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { User } from "../../lib/types";
import { useAuth } from "../providers/AuthContext";
import { useNotifications } from "../providers/NotificationContext";
import { useToast } from "../providers/ToastContext";
import { UserAvatar } from "../ui/UserAvatar";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
}

interface SidebarProps {
  user: User;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { showToast } = useToast();

  const studentNav: NavItem[] = [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { label: "Find Mentors", href: "/mentors", icon: Compass },
    { label: "My Sessions", href: "/sessions", icon: Video },
    { label: "Join Session", href: "/sessions/join", icon: LogIn },
    { label: "Session History", href: "/sessions/history", icon: History },
    { label: "Messages", href: "/messages", icon: MessageSquare },
    {
      label: "Notifications",
      href: "/notifications",
      icon: Bell,
      badge: unreadCount,
    },
    { label: "My Profile", href: "/profile", icon: UserIcon },
    { label: "Settings", href: "/settings", icon: Settings },
  ];

  const mentorNav: NavItem[] = [
    { label: "Overview", href: "/mentor/dashboard", icon: LayoutDashboard },
    {
      label: "My Students",
      href: "/mentor/students",
      icon: Users,
      badge: user.pendingRequestsCount,
    },
    { label: "My Sessions", href: "/sessions", icon: Video },
    { label: "Create Session", href: "/sessions/create", icon: PlusCircle },
    { label: "Session History", href: "/sessions/history", icon: History },
    { label: "Messages", href: "/messages", icon: MessageSquare },
    {
      label: "Notifications",
      href: "/notifications",
      icon: Bell,
      badge: unreadCount,
    },
    { label: "My Profile", href: "/mentor/profile", icon: UserIcon },
    { label: "Availability", href: "/mentor/availability", icon: CalendarClock },
    { label: "Settings", href: "/settings", icon: Settings },
  ];

  const navItems = user.role === "MENTOR" ? mentorNav : studentNav;
  const fullName = user.profile?.fullName || "MentorHub User";

  const handleLogout = async () => {
    await logout();
    showToast({
      title: "Signed out",
      description: "You have been logged out safely.",
      variant: "info",
    });
    router.replace("/login");
  };

  const isActiveRoute = (href: string) => {
    if (href === "/sessions") {
      return pathname === "/sessions";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between overflow-y-auto">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link
            href={user.role === "MENTOR" ? "/mentor/dashboard" : "/dashboard"}
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex min-w-0 items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <GraduationCap size={20} />
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <span className="text-base font-bold tracking-tight text-foreground">
                  Mentor<span className="text-primary">Hub</span>
                </span>
                <p className="truncate text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  {user.role} Workspace
                </p>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-foreground"
            >
              <X size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-foreground lg:inline-flex"
            >
              {collapsed ? (
                <ChevronRight size={16} />
              ) : (
                <ChevronLeft size={16} />
              )}
            </button>
          )}
        </div>

        <nav className="space-y-1 p-3" aria-label="Workspace Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={isMobile ? onCloseMobile : undefined}
                title={collapsed && !isMobile ? item.label : undefined}
                className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-primary/15 text-primary ring-1 ring-primary/35"
                    : "text-muted-foreground hover:bg-primary/10 hover:text-foreground"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon
                    size={18}
                    className={`shrink-0 ${
                      active
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-foreground"
                    }`}
                  />
                  {(!collapsed || isMobile) && (
                    <span className="truncate">{item.label}</span>
                  )}
                </span>

                {(!collapsed || isMobile) &&
                  typeof item.badge === "number" &&
                  item.badge > 0 && (
                    <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                      {item.badge}
                    </span>
                  )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border p-3">
        <div
          className={`flex items-center gap-3 rounded-xl border border-border bg-[var(--card-subtle)] p-2.5 ${
            collapsed && !isMobile ? "justify-center" : ""
          }`}
        >
          <UserAvatar
            name={fullName}
            avatarUrl={user.profile?.avatarUrl}
            size="sm"
            online
          />
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">
                {fullName}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user.email}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className={`mt-2.5 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition hover:bg-red-500/10 hover:text-[var(--error-text)] ${
            collapsed && !isMobile ? "justify-center" : ""
          }`}
        >
          <LogOut size={17} className="shrink-0" />
          {(!collapsed || isMobile) && <span>Log out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-border bg-sidebar transition-all duration-200 lg:block ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-border bg-sidebar shadow-2xl">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
