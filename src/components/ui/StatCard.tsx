"use client";

import type { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: string;
  trendPositive?: boolean;
  icon: ReactNode;
  accent?: "violet" | "emerald" | "blue" | "amber";
}

const accentStyles = {
  violet: "badge-info",
  emerald: "badge-success",
  blue: "bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30",
  amber: "badge-warning",
};

export function StatCard({
  title,
  value,
  subtitle,
  trend,
  trendPositive = true,
  icon,
  accent = "violet",
}: StatCardProps) {
  return (
    <div className="saas-panel group relative overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:border-primary/45">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {value}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accentStyles[accent]}`}
        >
          {icon}
        </div>
      </div>

      {(subtitle || trend) && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {subtitle && (
            <span className="truncate text-muted-foreground">{subtitle}</span>
          )}
          {trend && (
            <span
              className={`rounded-full px-2 py-0.5 font-medium ${
                trendPositive ? "badge-success" : "badge-warning"
              }`}
            >
              {trend}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
