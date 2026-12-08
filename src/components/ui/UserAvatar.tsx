"use client";

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  online?: boolean;
  className?: string;
}

const sizeMap = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-base",
  xl: "h-20 w-20 text-xl",
};

const gradients = [
  "from-violet-600 to-indigo-600",
  "from-purple-600 to-blue-600",
  "from-indigo-600 to-cyan-600",
  "from-fuchsia-600 to-violet-600",
  "from-violet-600 to-emerald-600",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getGradientIndex(name: string): number {
  let sum = 0;
  for (let i = 0; i < name.length; i++) {
    sum += name.charCodeAt(i);
  }
  return sum % gradients.length;
}

export function UserAvatar({
  name,
  avatarUrl,
  size = "md",
  online,
  className = "",
}: UserAvatarProps) {
  const initials = getInitials(name);
  const gradient = gradients[getGradientIndex(name)];

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={name}
          className={`${sizeMap[size]} rounded-full border border-[var(--border)] object-cover`}
        />
      ) : (
        <div
          aria-label={name}
          className={`${sizeMap[size]} flex items-center justify-center rounded-full bg-gradient-to-br ${gradient} font-bold text-white shadow-inner`}
        >
          {initials}
        </div>
      )}

      {typeof online === "boolean" && (
        <span
          className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] ${
            online ? "bg-emerald-400" : "bg-slate-500"
          }`}
          title={online ? "Online" : "Offline"}
        />
      )}
    </div>
  );
}
