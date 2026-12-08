"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionNode?: ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionNode,
}: EmptyStateProps) {
  return (
    <div className="saas-panel flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="badge-info mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        {description}
      </p>
      {actionNode ? (
        <div className="mt-6">{actionNode}</div>
      ) : (
        actionLabel &&
        onAction && (
          <div className="mt-6">
            <Button onClick={onAction}>{actionLabel}</Button>
          </div>
        )
      )}
    </div>
  );
}
