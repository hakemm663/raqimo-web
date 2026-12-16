import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: "primary" | "secondary";
  loading?: boolean;
};

export function BrandButton({
  children, variant = "primary", loading = false, disabled, className = "", ...props
}: Props) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`rq-button ${variant === "secondary" ? "rq-button-secondary" : ""} ${className}`}
    >
      {loading && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
