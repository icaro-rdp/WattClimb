import Image from "next/image";
import { cn } from "@/lib/utils";

export interface BrandIconProps {
  size?: number;
  alt?: string;
  className?: string;
}

export function BrandIcon({
  size = 24,
  alt = "",
  className,
}: BrandIconProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-white/95 shadow-xs ring-1 ring-border/70 dark:bg-slate-100/95",
        className
      )}
    >
      <Image
        src="/wattclimb-icon.png"
        alt={alt}
        width={size}
        height={size}
        priority
        className="size-full object-contain"
      />
    </span>
  );
}
