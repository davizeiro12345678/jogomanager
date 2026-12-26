import { emailStyles } from "@/lib/email-templates/email-styles";
import { Button, Text } from "@react-email/components";
import { emailMessages } from "@/i18n/email-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { EmailShell } from "./email-shell";

export interface AccountSecurityEmailProps {
  lang?: Lang;
  event?: string;
  eventTime?: string;
  siteUrl?: string;
}

export function AccountSecurityEmail({
  lang,
  event = emailMessages(lang).security.event,
  eventTime = emailMessages(lang).security.when,
  siteUrl = "https://jogomanager.com",
}: AccountSecurityEmailProps) {
  const { security: words } = emailMessages(lang);
  return (
    <EmailShell
      lang={lang}
      preview={words.preview}
      eyebrow={words.eyebrow}
      title={words.title}
      siteUrl={siteUrl}
      footer={words.footer}
    >
      <Text style={emailStyles.paragraph}>{words.text}</Text>
      <Text style={emailStyles.paragraph}>
        <strong>{event}</strong>
        <br />
        {eventTime}
      </Text>
      <Button href={`${siteUrl}/conta`} style={emailStyles.button}>
        {words.button}
      </Button>
      <Text style={emailStyles.note}>{words.note}</Text>
    </EmailShell>
  );
}
export default AccountSecurityEmail;
