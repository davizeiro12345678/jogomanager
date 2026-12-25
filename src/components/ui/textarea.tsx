import * as React from "react";

import { useFieldControl } from "@/components/ui/field-context";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => {
    const field = useFieldControl();
    return (
      <textarea
        className={cn(
          "flex min-h-16 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress aria-invalid:border-danger aria-invalid:ring-danger md:text-sm",
          className,
        )}
        ref={ref}
        {...field}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
