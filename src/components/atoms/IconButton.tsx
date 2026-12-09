import * as React from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface IconButtonProps extends Omit<ButtonProps, "size"> {
  active?: boolean;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES: Record<NonNullable<IconButtonProps["size"]>, string> = {
  sm: "size-8",
  md: "size-10",
  lg: "size-11",
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ active = false, size = "md", className, variant = "glass", ...props }, ref) => {
    return (
      <Button
        ref={ref}
        type={props.type ?? "button"}
        variant={variant}
        size="icon"
        aria-pressed={active || undefined}
        className={cn(
          "rounded-full transition-colors duration-150",
          SIZE_CLASSES[size],
          active &&
            "border-primary/50 bg-primary/15 text-primary ring-1 ring-primary/30",
          className
        )}
        {...props}
      />
    );
  }
);
IconButton.displayName = "IconButton";
