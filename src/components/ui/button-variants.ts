import { cva } from "class-variance-authority";

/*
 * One button, seven states. Rest, hover and pressed come from the variant and
 * the shared press motion in design-system.css; the focus ring, the waiting
 * look (`aria-busy`) and the disabled look are the same for every variant.
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed aria-busy:cursor-progress aria-busy:opacity-80 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
        // Dark text on the readable red: white on the deep red was 3.7:1.
        destructive: "bg-danger text-background hover:bg-danger/90 active:bg-danger/80",
        outline:
          "border border-input bg-background hover:border-primary/45 hover:bg-secondary hover:text-foreground active:bg-muted",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-muted hover:text-foreground active:bg-muted/80",
        ghost: "hover:bg-secondary hover:text-foreground active:bg-muted",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-11 px-3",
        lg: "min-h-12 px-8",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
