import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/store/store.css";

/** One answer about a payment, what to do about it, and the ways out. */
export function CheckoutNotice({
  title,
  text,
  problem = false,
  links,
  children,
}: {
  title: string;
  text: string;
  problem?: boolean;
  links: readonly (readonly ["/loja" | "/compras" | "/produtos" | "/auth", string])[];
  children?: ReactNode;
}) {
  return (
    <main className="store-notice" lang={featureMessageLanguage(useT().lang)} dir="ltr">
      <section className="store-panel">
        <div role={problem ? "alert" : "status"}>
          <h1>{title}</h1>
          <p className="store-note">{text}</p>
        </div>
        {children}
        <nav className="store-links" aria-label={title}>
          {links.map(([to, label]) => (
            <Link key={to} to={to}>
              {label}
            </Link>
          ))}
        </nav>
      </section>
    </main>
  );
}
