import * as React from "react";

import { useFieldControl } from "@/components/ui/field-context";
import { cn } from "@/lib/utils";

/** The system's own list: opens natively on a phone and adds no script. */
const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, ...props }, ref) => {
    const field = useFieldControl();
    return (
      <select
        className={cn(
          "min-h-11 w-full min-w-0 cursor-pointer rounded-lg border border-input bg-transparent px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress aria-invalid:border-danger aria-invalid:ring-danger md:text-sm",
          className,
        )}
        ref={ref}
        {...field}
        {...props}
      />
    );
  },
);
NativeSelect.displayName = "NativeSelect";

export { NativeSelect };
