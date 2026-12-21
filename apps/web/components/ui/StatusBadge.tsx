import React from "react";

export type BadgeVariant =
  | "verified"
  | "pending"
  | "rejected"
  | "success"
  | "warning"
  | "error"
  | "info"
  | "preview"
  | "neutral"
  | "forest"
  | "sponsored";

interface StatusBadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export default function StatusBadge({
  variant = "neutral",
  children,
  className = "",
}: StatusBadgeProps) {
  return <span className={`sd-badge sd-badge-${variant} ${className}`}>{children}</span>;
}

