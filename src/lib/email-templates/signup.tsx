import { emailStyles } from "@/lib/email-templates/email-styles";
import { Button, Link, Text } from "@react-email/components";
import { emailMessages } from "@/i18n/email-messages";
import { fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { richText } from "@/i18n/rich-text";
import { EmailShell } from "./email-shell";

interface SignupEmailProps {
  lang?: Lang;
  siteName: string;
  siteUrl: string;
  recipient: string;
  confirmationUrl: string;
}

export function SignupEmail({
  lang,
  siteName = "Jogo Manager",
  siteUrl = "https://jogomanager.com",
  recipient = "treinador@example.com",
  confirmationUrl = "https://jogomanager.com/confirm",
}: SignupEmailProps) {
  const { signup: words } = emailMessages(lang);
  return (
    <EmailShell
      lang={lang}
      preview={fillMessage(words.preview, { site: siteName })}
      eyebrow={words.eyebrow}
      title={words.title}
      siteUrl={siteUrl}
      footer={words.footer}
    >
      <Text style={emailStyles.paragraph}>
        {richText(fillMessage(words.text, { site: siteName }), {
          b: (text) => <strong>{text}</strong>,
        })}
      </Text>
      <Text style={emailStyles.paragraph}>
        <Link href={`mailto:${recipient}`} style={{ color: "#087443" }}>
          {recipient}
        </Link>
      </Text>
      <Button href={confirmationUrl} style={emailStyles.button}>
        {words.button}
      </Button>
      <Text style={emailStyles.note}>{words.note}</Text>
    </EmailShell>
  );
}

export default SignupEmail;
