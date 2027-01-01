import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/** The library's own colours are too pale to read on its grounds; text needs 4.5. */
const INK = {
  "--success-text": "var(--notice-success)",
  "--warning-text": "var(--notice-warning)",
  "--info-text": "var(--notice-info)",
} as React.CSSProperties;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      style={INK}
      toastOptions={{
        classNames: {
          toast:
            // The library moves a notice in 400 ms and animates its height. While
            // a finger drags it, `data-swiping` hands the movement over.
            "group toast data-[swiping=false]:transition-[transform,opacity]! data-[swiping=false]:duration-(--motion-enter)! data-[swiping=false]:ease-(--motion-ease)! data-[swiping=false]:data-[removed=true]:duration-(--motion-exit)! group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
