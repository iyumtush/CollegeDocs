import React, { forwardRef } from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Button as ArcButton } from "../arc/button/button";

export { ArcButton };

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function Card({ className = "", children, ...props }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-gray-200 bg-white text-gray-900 shadow-sm",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className = "", children, ...props }) {
  return (
    <div className={cn("flex flex-col space-y-1.5 p-6", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className = "", children, ...props }) {
  return (
    <h3 className={cn("font-semibold leading-none tracking-tight", className)} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ className = "", children, ...props }) {
  return (
    <p className={cn("text-sm text-gray-500", className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className = "", children, ...props }) {
  return (
    <div className={cn("p-6 pt-0", className)} {...props}>
      {children}
    </div>
  );
}

const ARC_VARIANT_MAP = {
  default: "primary",
  primary: "primary",
  outline: "secondary",
  secondary: "secondary",
  ghost: "ghost",
  destructive: "danger",
  danger: "danger",
};

const ARC_SIZE_MAP = {
  default: "md",
  md: "md",
  sm: "sm",
  lg: "lg",
};

export const Button = forwardRef(function Button(
  {
    className = "",
    variant = "default",
    size = "default",
    type = "button",
    disabled = false,
    loading = false,
    iconOnly = false,
    children,
    ...props
  },
  ref
) {
  const isNativeArcVariant =
    variant === "primary" || variant === "secondary" || variant === "danger";

  const compatVariantClasses = {
    default: "bg-gray-900 text-white border-transparent hover:bg-gray-800",
    outline: "border border-gray-300 bg-white text-gray-800 hover:bg-gray-50",
    ghost: "bg-transparent text-gray-700 border-transparent hover:bg-gray-100",
    destructive: "bg-red-600 text-white border-transparent hover:bg-red-700",
  };
  const compatSizeClasses = {
    default: "h-10 px-4 py-2 text-sm rounded-md",
    md: "h-10 px-4 py-2 text-sm rounded-md",
    sm: "h-8 px-3 text-xs rounded-md",
    lg: "h-11 px-6 text-base rounded-md",
  };

  return (
    <ArcButton
      ref={ref}
      type={type}
      variant={ARC_VARIANT_MAP[variant] || "primary"}
      size={ARC_SIZE_MAP[size] || "md"}
      disabled={disabled}
      loading={loading}
      iconOnly={iconOnly}
      data-arc-compat={isNativeArcVariant ? undefined : "true"}
      className={cn(
        "font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40",
        isNativeArcVariant ? "" : compatVariantClasses[variant] || compatVariantClasses.default,
        isNativeArcVariant ? "" : compatSizeClasses[size] || compatSizeClasses.default,
        className
      )}
      {...props}
    >
      {children}
    </ArcButton>
  );
});

export function Badge({ className = "", variant = "default", children, ...props }) {
  const variants = {
    default: "bg-gray-900 text-white border-transparent",
    outline: "border border-gray-300 text-gray-700 bg-white",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors whitespace-nowrap",
        variants[variant] || variants.default,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export function Input({ className = "", ...props }) {
  return (
    <input
      className={cn(
        "flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className = "", ...props }) {
  return (
    <textarea
      className={cn(
        "flex min-h-[80px] w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export function Label({ className = "", children, ...props }) {
  return (
    <label className={cn("block text-sm font-medium leading-none text-gray-800", className)} {...props}>
      {children}
    </label>
  );
}

export function Dialog({ open, onClose, children, maxWidth = "max-w-[500px]" }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] animate-backdrop-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={cn(
          "relative w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 shadow-2xl border border-gray-200 animate-dialog-in",
          maxWidth
        )}
      >
        {children}
      </div>
    </div>
  );
}
