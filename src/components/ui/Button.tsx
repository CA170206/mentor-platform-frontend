"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary-hover shadow-sm border border-primary/80",
  secondary:
    "bg-[var(--card-subtle)] text-foreground border border-border hover:border-primary/60",
  outline:
    "bg-transparent text-foreground border border-border hover:border-primary/60 hover:bg-primary/10",
  ghost:
    "bg-transparent text-muted-foreground hover:text-foreground hover:bg-primary/10 border border-transparent",
  danger:
    "bg-red-600 text-white hover:bg-red-500 border border-red-600/80",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3 py-1.5 text-xs rounded-lg gap-1.5",
  md: "min-h-10 px-4 py-2 text-sm rounded-xl gap-2",
  lg: "min-h-11 px-5 py-2.5 text-sm rounded-xl gap-2",
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
        variantClasses[variant]
      } ${sizeClasses[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2
          className="shrink-0 animate-spin"
          size={size === "sm" ? 14 : 16}
        />
      ) : (
        leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
      )}
      <span className="truncate">{children}</span>
      {!loading && rightIcon && (
        <span className="inline-flex shrink-0">{rightIcon}</span>
      )}
    </button>
  );
}
