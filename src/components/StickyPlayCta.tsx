import { Link } from "@tanstack/react-router";

import { buttonVariants } from "@/components/ui/button-variants";

/**
 * A ação principal da página ao alcance do polegar. Use depois do `main`: ela
 * gruda no pé da tela e, no fim da página, ocupa o próprio lugar em vez de
 * cobrir a última linha.
 */
export function StickyPlayCta({ label = "Jogar grátis" }: { label?: string }) {
  return (
    <div className="sticky bottom-0 z-40 grid border-t border-border bg-background px-4 pt-3 after:block after:h-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
      <Link to="/new" className={buttonVariants({ size: "lg" })}>
        {label}
      </Link>
    </div>
  );
}
