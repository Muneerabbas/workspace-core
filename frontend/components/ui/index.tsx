"use client";

import { cn } from "@/lib/utils";
import { useEffect } from "react";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { CloseIcon } from "./icons";

/** Small, dependency-free UI kit shared across every feature page. */

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "accent";
  size?: "sm" | "md";
}) {
  const variants = {
    primary:
      "bg-ink text-ink-fg hover:bg-ink-hover active:translate-y-px shadow-[var(--shadow)]",
    accent:
      "bg-accent text-accent-fg hover:bg-accent-hover active:translate-y-px shadow-[var(--shadow)]",
    secondary:
      "border border-line-strong bg-surface text-fg hover:bg-surface-2 active:translate-y-px",
    ghost: "text-muted hover:bg-surface-2 hover:text-fg",
    danger: "bg-danger text-white hover:brightness-105 active:translate-y-px",
  };
  const sizes = { sm: "h-8 px-3 text-[13px]", md: "h-9.5 px-4 text-sm" };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-[var(--radius)] font-medium transition-[background-color,transform,box-shadow] duration-100 disabled:pointer-events-none disabled:opacity-55",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

const fieldBase =
  "w-full rounded-[var(--radius)] border border-line-strong bg-surface px-3 py-2 text-sm text-fg outline-none transition-colors placeholder:text-subtle hover:border-muted/60 focus:border-accent focus:ring-4 focus:ring-[var(--ring)]";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "h-9.5 py-0", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-20 leading-relaxed", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cn(
          fieldBase,
          "h-9.5 cursor-pointer appearance-none py-0 pr-9",
          className
        )}
        {...props}
      />
      <svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-1.5 block text-[13px] font-medium text-fg">{children}</label>
  );
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow)]",
        className
      )}
    >
      {children}
    </div>
  );
}

const badgeColors = {
  neutral: "bg-surface-2 text-muted ring-line-strong",
  accent: "bg-accent-wash text-accent-text ring-accent/20",
  success: "bg-success-wash text-success ring-success/20",
  warning: "bg-warning-wash text-warning ring-warning/25",
  danger: "bg-danger-wash text-danger ring-danger/20",
  info: "bg-info-wash text-info ring-info/20",
} as const;

export type BadgeColor = keyof typeof badgeColors;

export function Badge({
  children,
  color = "neutral",
  dot = false,
}: {
  children: React.ReactNode;
  color?: BadgeColor;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        badgeColors[color]
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "h-5 w-5 animate-spin rounded-full border-2 border-line-strong border-t-accent",
        className
      )}
    />
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface-2/40 py-12 text-center">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-line-strong text-subtle">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.6}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4M12 16h.01" strokeLinecap="round" />
        </svg>
      </div>
      <p className="text-sm font-medium text-fg">{title}</p>
      {hint && <p className="mt-1 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 animate-fade-in bg-black/45 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="animate-pop-in relative z-10 w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-lg)]">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-fg">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mr-1.5 -mt-1.5 rounded-md p-1.5 text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <CloseIcon className="h-4.5 w-4.5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
