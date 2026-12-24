import * as React from "react";

import { Slot } from "@radix-ui/react-slot";

import { type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /**
   * The action is running. The button keeps its label, its width and the
   * keyboard focus (a `disabled` button would drop it) and ignores presses.
   */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, children, onClick, ...props },
    ref,
  ) => {
    const classes = cn(buttonVariants({ variant, size, className }));
    if (asChild) {
      return (
        <Slot className={classes} ref={ref} onClick={onClick} {...props}>
          {children}
        </Slot>
      );
    }
    return (
      <button
        ref={ref}
        {...props}
        className={classes}
        aria-busy={loading || props["aria-busy"]}
        aria-disabled={loading || props["aria-disabled"]}
        onClick={loading ? (event) => event.preventDefault() : onClick}
      >
        {loading ? (
          <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
        ) : null}
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
export { Button };
