import { emailStyles } from "@/lib/email-templates/email-styles";
import { Button, Text } from "@react-email/components";
import { emailMessages } from "@/i18n/email-messages";
import { fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { EmailShell } from "./email-shell";

export interface CareerMilestoneEmailProps {
  lang?: Lang;
  name?: string;
  milestone?: string;
  detail?: string;
  siteUrl?: string;
}

export function CareerMilestoneEmail({
  lang,
  name = emailMessages(lang).coach,
  milestone = emailMessages(lang).milestone.milestone,
  detail = emailMessages(lang).milestone.detail,
  siteUrl = "https://jogomanager.com",
}: CareerMilestoneEmailProps) {
  const { milestone: words } = emailMessages(lang);
  return (
    <EmailShell
      lang={lang}
      preview={fillMessage(words.preview, { milestone })}
      eyebrow={words.eyebrow}
      title={words.title}
      siteUrl={siteUrl}
    >
      <Text style={emailStyles.paragraph}>{fillMessage(words.text, { name })}</Text>
      <Text style={emailStyles.paragraph}>
        <strong>{milestone}</strong>
        <br />
        {detail}
      </Text>
      <Button href={siteUrl} style={emailStyles.button}>
        {words.button}
      </Button>
      <Text style={emailStyles.note}>{words.note}</Text>
    </EmailShell>
  );
}
export default CareerMilestoneEmail;
