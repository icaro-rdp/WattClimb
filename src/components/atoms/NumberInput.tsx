import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface NumberInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  value: number | "";
  onValueChange: (value: number | "") => void;
  unit?: string;
}

export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  ({ value, onValueChange, unit, className, ...props }, ref) => {
    return (
      <div className="relative flex items-center">
        <Input
          ref={ref}
          type="number"
          value={value}
          onChange={(event) => {
            const raw = event.target.value;
            if (raw === "") {
              onValueChange("");
              return;
            }
            const parsed = Number(raw);
            if (Number.isFinite(parsed)) {
              onValueChange(parsed);
            }
          }}
          className={cn("tabular-nums", unit ? "pr-12" : undefined, className)}
          {...props}
        />
        {unit ? (
          <span className="pointer-events-none absolute right-3 text-xs font-medium text-muted-foreground">
            {unit}
          </span>
        ) : null}
      </div>
    );
  }
);
NumberInput.displayName = "NumberInput";
