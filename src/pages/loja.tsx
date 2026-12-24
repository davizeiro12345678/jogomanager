import { Link } from "@tanstack/react-router";

import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { StorePanel } from "@/components/game/StorePanel";
import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { storePageMessages } from "@/i18n/store-page-messages";
import "@/components/store/store.css";

export function LojaPage() {
  const { lang } = useT();
  const copy = storePageMessages(lang);
  return (
    <main className="store-stage min-h-dvh px-4 py-6">
      <PaymentTestModeBanner />
      <div className="store-page">
        <div lang={featureMessageLanguage(lang)} dir="ltr">
          <Link to="/dashboard" className="store-back">
            <span aria-hidden="true">←</span> {copy.backToPanel}
          </Link>
          <h1>{copy.title}</h1>
          <p className="store-note store-lead">{copy.subtitle}</p>
        </div>
        <StorePanel next="/loja" columns={2} />
      </div>
    </main>
  );
}
