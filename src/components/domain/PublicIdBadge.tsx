"use client";

import { useState } from "react";
import { Check, Copy, Lock } from "lucide-react";
import { useToast } from "../providers/ToastContext";

interface PublicIdBadgeProps {
  publicId?: string | null;
  role: "MENTOR" | "STUDENT";
  compact?: boolean;
}

export function PublicIdBadge({
  publicId,
  role,
  compact = false,
}: PublicIdBadgeProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const label = role === "MENTOR" ? "Mentor ID" : "Student ID";

  const handleCopy = async () => {
    if (!publicId) return;
    try {
      await navigator.clipboard.writeText(publicId);
      setCopied(true);
      showToast({
        title: `${label} copied`,
        description: `${publicId} copied to clipboard.`,
        variant: "success",
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast({
        title: "Copy failed",
        description: "Clipboard permission was denied.",
        variant: "error",
      });
    }
  };

  return (
    <div
      className={`saas-panel-subtle flex flex-wrap items-center justify-between gap-2.5 ${
        compact ? "px-3 py-2" : "px-4 py-3"
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Lock size={11} className="text-primary" />
          <span>{label}</span>
        </div>
        <p className="mt-0.5 select-all font-mono text-sm font-bold tracking-wider text-foreground sm:text-base">
          {publicId || "Generating..."}
        </p>
      </div>

      <button
        type="button"
        onClick={() => void handleCopy()}
        disabled={!publicId}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-foreground transition hover:border-primary/60 disabled:opacity-50"
      >
        {copied ? (
          <>
            <Check size={13} className="text-success" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy size={13} />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
}
