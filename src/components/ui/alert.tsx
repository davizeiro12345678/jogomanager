import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/*
 * A notice inside the page. The tone colours the edge and the icon only; the
 * sentence stays in the normal text colour, so meaning never depends on colour.
 */
const alertVariants = cva(
  "relative flex w-full flex-wrap items-start gap-3 rounded-lg border border-s-4 bg-card p-4 text-sm text-foreground animate-in fade-in-0 slide-in-from-top-1 [&>svg]:mt-1 [&>svg]:size-4 [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-border border-s-muted-foreground [&>svg]:text-muted-foreground",
        info: "border-border border-s-info [&>svg]:text-info",
        success: "border-border border-s-success [&>svg]:text-success",
        warning: "border-border border-s-warning [&>svg]:text-warning",
        destructive: "border-border border-s-danger [&>svg]:text-danger",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

/** Only an error interrupts the screen reader; the others wait their turn. */
const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    role={variant === "destructive" ? "alert" : "status"}
    className={cn(alertVariants({ variant }), className)}
    {...props}
  />
));
Alert.displayName = "Alert";

/** Title and text share a column; the action wraps below them on a phone. */
const AlertContent = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("min-w-0 flex-1 basis-56 space-y-1", className)} {...props} />
);
AlertContent.displayName = "AlertContent";

const AlertTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("font-semibold", className)} {...props} />
));
AlertTitle.displayName = "AlertTitle";

const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
AlertDescription.displayName = "AlertDescription";

export { Alert, AlertContent, AlertTitle, AlertDescription };
