import React from "react";
import { cn } from "@/lib/utils";

const controlBase =
  "w-full rounded-[2px] border border-[var(--rule-2)] bg-[var(--sheet)] px-3 py-2 text-[13px] text-[var(--ink)] " +
  "placeholder:text-[var(--ink-3)] transition-colors duration-150 " +
  "hover:border-[var(--rule-ink)] focus-visible:border-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--press)] " +
  "disabled:cursor-not-allowed disabled:opacity-55";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return <input ref={ref} className={cn(controlBase, "min-h-10", className)} {...props} />;
  }
);
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => {
  return (
    <select ref={ref} className={cn(controlBase, "min-h-10 cursor-pointer pr-8", className)} {...props}>
      {children}
    </select>
  );
});
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea ref={ref} className={cn(controlBase, "min-h-24 leading-relaxed", className)} {...props} />
  );
});
Textarea.displayName = "Textarea";

interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FormField({ id, label, hint, error, required, children, className }: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={id}
        className="flex items-baseline justify-between gap-2 text-[12px] font-semibold text-[var(--ink)]"
      >
        <span>
          {label}
          {required && (
            <span className="ml-1 text-[var(--press)]" aria-hidden="true">
              *
            </span>
          )}
        </span>
      </label>
      {children}
      {hint && !error && <p className="text-[12px] leading-relaxed text-[var(--ink-3)]">{hint}</p>}
      {error && (
        <p role="alert" className="text-[12px] font-semibold text-[var(--alert)]">
          {error}
        </p>
      )}
    </div>
  );
}
