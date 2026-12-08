"use client";

export function LoadingSkeleton({
  className = "h-24 w-full",
}: {
  className?: string;
}) {
  return (
    <div
      style={{ backgroundColor: "var(--skeleton)" }}
      className={`animate-pulse rounded-xl ${className}`}
      aria-hidden="true"
    />
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <LoadingSkeleton className="h-32 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <LoadingSkeleton className="h-28 w-full rounded-2xl" />
        <LoadingSkeleton className="h-28 w-full rounded-2xl" />
        <LoadingSkeleton className="h-28 w-full rounded-2xl" />
        <LoadingSkeleton className="h-28 w-full rounded-2xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <LoadingSkeleton className="h-72 w-full rounded-2xl lg:col-span-2" />
        <LoadingSkeleton className="h-72 w-full rounded-2xl" />
      </div>
    </div>
  );
}
