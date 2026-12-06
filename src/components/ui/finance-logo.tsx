import * as React from "react";
import { cn } from "@/lib/utils";

interface FinanceLogoProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly variant?: "finance" | "accountant";
  readonly size?: number;
}

export function FinanceLogo({
  className,
  variant = "finance",
  size = 40,
  style,
  ...props
}: FinanceLogoProps) {
  const isAccountant = variant === "accountant";

  return (
    <span
      style={{ width: size, height: size, ...style }}
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-[24%] border bg-[#0B0E11] shadow-md",
        isAccountant
          ? "border-[#FCD535]/70 ring-2 ring-[#FCD535]/40 shadow-amber-500/20"
          : "border-[#2B3139] shadow-black/30 dark:border-[#363D47]",
        className
      )}
      {...props}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/p2p-desk-icon.jpg"
        alt="P2P Desk"
        width={size}
        height={size}
        className="h-full w-full object-cover"
        draggable={false}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FCD535]/60 to-transparent"
      />
    </span>
  );
}
