import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { storePageMessages } from "@/i18n/store-page-messages";
import "@/components/store/store.css";

const clientToken = import.meta.env.VITE_PAYMENTS_CLIENT_TOKEN;

/** Says when this copy of the game cannot take real money. */
export function PaymentTestModeBanner() {
  const { lang } = useT();
  if (clientToken && !clientToken.startsWith("pk_test_")) return null;
  const words = storePageMessages(lang);
  return (
    <p role="note" className="store-banner" lang={featureMessageLanguage(lang)} dir="ltr">
      {clientToken ? words.paymentsTest : words.paymentsOff}
    </p>
  );
}
