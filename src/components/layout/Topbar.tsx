"use client";

import Link from "next/link";
import { Compass, Menu, Moon, PlusCircle, Sun } from "lucide-react";
import type { User } from "../../lib/types";
import { useTheme } from "../providers/ThemeContext";
import { NotificationDropdown } from "../domain/NotificationDropdown";
import { UserAvatar } from "../ui/UserAvatar";

interface TopbarProps {
  user: User;
  title: string;
  subtitle?: string;
  onOpenMobileMenu: () => void;
}

export function Topbar({
  user,
  title,
  subtitle,
  onOpenMobileMenu,
}: TopbarProps) {
  const { theme, toggleTheme } = useTheme();
  const fullName = user.profile?.fullName || "User";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground lg:hidden"
        >
          <Menu size={18} />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-foreground sm:text-lg">
            {title}
          </h1>
          {subtitle && (
            <p className="hidden truncate text-xs text-muted-foreground sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        {user.role === "MENTOR" ? (
          <Link
            href="/sessions/create"
            className="hidden h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover sm:inline-flex"
          >
            <PlusCircle size={14} />
            Create session
          </Link>
        ) : (
          <Link
            href="/mentors"
            className="hidden h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover sm:inline-flex"
          >
            <Compass size={14} />
            Find mentors
          </Link>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <NotificationDropdown />

        <Link
          href={user.role === "MENTOR" ? "/mentor/profile" : "/profile"}
          className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-1.5 transition hover:border-primary/60 md:pr-3"
        >
          <UserAvatar
            name={fullName}
            avatarUrl={user.profile?.avatarUrl}
            size="sm"
          />
          <span className="hidden max-w-28 truncate text-xs font-semibold text-foreground md:inline">
            {fullName}
          </span>
        </Link>
      </div>
    </header>
  );
}
