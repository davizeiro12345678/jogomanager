import { emailStyles } from "@/lib/email-templates/email-styles";
import { Button, Text } from "@react-email/components";
import { emailMessages } from "@/i18n/email-messages";
import { fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { EmailShell } from "./email-shell";

export interface SeasonStartEmailProps {
  lang?: Lang;
  name?: string;
  season?: string;
  siteUrl?: string;
}

export function SeasonStartEmail({
  lang,
  name = emailMessages(lang).coach,
  season = emailMessages(lang).season.season,
  siteUrl = "https://jogomanager.com",
}: SeasonStartEmailProps) {
  const { season: words } = emailMessages(lang);
  return (
    <EmailShell
      lang={lang}
      preview={fillMessage(words.preview, { season })}
      eyebrow={words.eyebrow}
      title={words.title}
      siteUrl={siteUrl}
    >
      {words.text.map((text) => (
        <Text key={text} style={emailStyles.paragraph}>
          {fillMessage(text, { name })}
        </Text>
      ))}
      <Button href={siteUrl} style={emailStyles.button}>
        {words.button}
      </Button>
      <Text style={emailStyles.note}>{fillMessage(words.note, { season })}</Text>
    </EmailShell>
  );
}
export default SeasonStartEmail;
