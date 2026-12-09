import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "border border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)] hover:border-[var(--press)] hover:bg-[var(--press)] hover:text-white",
  secondary:
    "border border-[var(--rule-2)] bg-[var(--sheet)] text-[var(--ink)] hover:border-[var(--ink)] hover:bg-[var(--sheet-deep)]",
  outline:
    "border border-[var(--ink)] bg-transparent text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--paper)]",
  ghost:
    "border border-transparent bg-transparent text-[var(--ink-2)] hover:bg-[var(--sheet-deep)] hover:text-[var(--ink)]",
  danger:
    "border border-[var(--press)] bg-[var(--press)] text-white hover:bg-[var(--press-deep)] hover:border-[var(--press-deep)]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-2.5 py-1.5 text-xs gap-1.5",
  md: "min-h-10 px-3.5 py-2 text-[13px] gap-2",
  lg: "min-h-12 px-5 py-2.5 text-sm gap-2.5",
};

const BASE =
  "inline-flex items-center justify-center rounded-[2px] font-semibold tracking-[0.005em] " +
  "transition-[background-color,border-color,color,transform] duration-150 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--press)] " +
  "disabled:cursor-not-allowed disabled:opacity-45 active:translate-y-px";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(BASE, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}
        {...props}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  extra?: string
): string {
  return cn(BASE, VARIANT_CLASSES[variant], SIZE_CLASSES[size], extra);
}
