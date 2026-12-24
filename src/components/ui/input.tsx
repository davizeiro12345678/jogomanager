import * as React from "react";

import { useFieldControl } from "@/components/ui/field-context";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const field = useFieldControl();
    return (
      <input
        type={type}
        className={cn(
          "flex min-h-11 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress aria-invalid:border-danger aria-invalid:ring-danger md:text-sm",
          className,
        )}
        ref={ref}
        {...field}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
