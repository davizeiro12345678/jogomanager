import { LegalArticle } from "@/components/LegalArticle";
import { ConsentCenter, TrustBadges } from "@/components/privacy/ConsentCenter";
import { privacyMessages } from "@/i18n/pages/privacy";
import { PRIVACIDADE_PATH as PATH } from "@/lib/public-route-paths";

export function PrivacidadePage() {
  return (
    <LegalArticle messages={privacyMessages} updated="2026-11-08" path={PATH}>
      <TrustBadges />
      <ConsentCenter />
    </LegalArticle>
  );
}
