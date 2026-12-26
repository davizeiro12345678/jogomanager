import { emailStyles } from "@/lib/email-templates/email-styles";
import { Button, Text } from "@react-email/components";
import { emailMessages } from "@/i18n/email-messages";
import { fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { EmailShell } from "./email-shell";

export interface WelcomeEmailProps {
  lang?: Lang;
  name?: string;
  siteUrl?: string;
}

export function WelcomeEmail({
  lang,
  name = emailMessages(lang).coach,
  siteUrl = "https://jogomanager.com",
}: WelcomeEmailProps) {
  const { welcome: words } = emailMessages(lang);
  return (
    <EmailShell
      lang={lang}
      preview={fillMessage(words.preview, { name })}
      eyebrow={words.eyebrow}
      title={fillMessage(words.title, { name })}
      siteUrl={siteUrl}
      footer={words.footer}
    >
      {words.text.map((text) => (
        <Text key={text} style={emailStyles.paragraph}>
          {text}
        </Text>
      ))}
      <Button href={siteUrl} style={emailStyles.button}>
        {words.button}
      </Button>
      <Text style={emailStyles.note}>{words.note}</Text>
    </EmailShell>
  );
}
export default WelcomeEmail;
