import { Link } from "@tanstack/react-router";
import { LogIn } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { storeAccountMessages } from "@/i18n/store-account-messages";
import "@/components/store/store.css";

/** Shown to signed-out visitors: purchases and account features need a login. */
export function GuestSignInNotice({ pending = false, next }: { pending?: boolean; next?: string }) {
  const { lang } = useT();
  const copy = storeAccountMessages(lang);
  return (
    <div role="status" className="store-panel" lang={featureMessageLanguage(lang)} dir="ltr">
      <div className="store-row">
        <div className="store-grow">
          <p>
            <strong>{pending ? copy.checking : copy.signInToBuy}</strong>
          </p>
          <p className="store-note">{copy.guestDetails}</p>
        </div>
        {pending ? null : <GuestSignInButton label={copy.signInOrRegister} next={next} />}
      </div>
    </div>
  );
}

export function GuestSignInButton({
  className = "",
  label,
  next,
}: {
  className?: string;
  label?: string;
  next?: string | undefined;
}) {
  const { lang } = useT();
  return (
    <Button asChild className={className} data-testid="guest-signin-to-buy">
      <Link to="/auth" search={next ? { next } : {}}>
        <LogIn size={16} aria-hidden="true" /> {label ?? storeAccountMessages(lang).purchaseButton}
      </Link>
    </Button>
  );
}
