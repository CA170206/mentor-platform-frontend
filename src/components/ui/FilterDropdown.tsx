"use client";

import { SlidersHorizontal } from "lucide-react";

interface FilterOption {
  label: string;
  value: string;
}

interface FilterDropdownProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  className?: string;
}

export function FilterDropdown({
  label,
  value,
  onChange,
  options,
  className = "",
}: FilterDropdownProps) {
  return (
    <div className={`relative flex min-w-0 items-center gap-2 ${className}`}>
      {label && (
        <span className="hidden shrink-0 text-xs font-medium text-muted-foreground sm:inline">
          {label}
        </span>
      )}
      <div className="relative min-w-0 flex-1">
        <SlidersHorizontal
          size={14}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label || "Filter"}
          style={{ paddingLeft: "2.2rem", paddingRight: "1.75rem" }}
          className="input-field text-sm"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
