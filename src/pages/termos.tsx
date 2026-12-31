import { LegalArticle } from "@/components/LegalArticle";
import { CONTENT_UPDATED } from "@/components/SiteFooter";
import { termsMessages } from "@/i18n/pages/terms";
import { TERMOS_PATH as PATH } from "@/lib/public-route-paths";

export function TermosPage() {
  return <LegalArticle messages={termsMessages} updated={CONTENT_UPDATED} path={PATH} />;
}
