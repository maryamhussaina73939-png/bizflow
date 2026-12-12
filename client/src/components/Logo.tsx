import { useId } from "react";
import { cn } from "../lib/utils";

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="BizFlow logo">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id})`} />
      <rect x="15" y="34" width="9" height="15" rx="3" fill="#fff" opacity=".65" />
      <rect x="28" y="25" width="9" height="24" rx="3" fill="#fff" opacity=".85" />
      <rect x="41" y="14" width="9" height="35" rx="3" fill="#fff" />
    </svg>
  );
}

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className={cn("text-xl font-bold tracking-tight", light ? "text-white" : "text-slate-900")}>Biz<span className={light ? "text-indigo-300" : "text-indigo-600"}>Flow</span></span>
    </span>
  );
}
