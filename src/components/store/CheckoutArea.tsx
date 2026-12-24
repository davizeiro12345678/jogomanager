import { type ReactNode, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";

/** The payment takes the place of the list, and the page goes to it. */
export function CheckoutArea({
  title,
  close,
  onClose,
  children,
}: {
  title: string;
  close: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <section className="store-panel" aria-labelledby="checkout-title">
      <div className="store-row">
        <h2 id="checkout-title" ref={heading} tabIndex={-1} className="store-grow">
          {title}
        </h2>
        <Button type="button" variant="outline" onClick={onClose}>
          {close}
        </Button>
      </div>
      {children}
    </section>
  );
}
