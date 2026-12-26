import * as React from "react";

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from "@react-email/components";

import { emailLanguage, emailMessages } from "@/i18n/email-messages";
import { fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { richText } from "@/i18n/rich-text";

interface EmailChangeEmailProps {
  lang?: Lang;
  siteName: string;
  // oldEmail is the user's current address (HookData.OldEmail). For the
  // NEW-recipient half of a secure email_change fanout, `email` equals the
  // recipient (NEW), so the "from" line must render oldEmail to read
  // "from OLD to NEW" instead of "from NEW to NEW".
  oldEmail: string;
  email: string;
  newEmail: string;
  confirmationUrl: string;
}

export const EmailChangeEmail = ({
  lang,
  siteName,
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => {
  const { emailChange: words } = emailMessages(lang);
  const address = (email: string) => (
    <Link href={`mailto:${email}`} style={link}>
      {email}
    </Link>
  );
  return (
    <Html lang={emailLanguage(lang)} dir="ltr">
      <Head>
        <style>{darkModeCss}</style>
      </Head>
      <Preview>{fillMessage(words.preview, { site: siteName })}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>{words.title}</Heading>
          <Text style={text}>
            {richText(fillMessage(words.text, { site: siteName, old: oldEmail, new: newEmail }), {
              old: address,
              new: address,
            })}
          </Text>
          <Text style={text}>{words.confirm}</Text>
          <Button className="dm-btn" style={button} href={confirmationUrl}>
            {words.button}
          </Button>
          <Text style={footer}>{words.note}</Text>
        </Container>
      </Body>
    </Html>
  );
};

export default EmailChangeEmail;

const main = { backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif" };
const container = { padding: "20px 25px" };
const h1 = {
  fontSize: "22px",
  fontWeight: "bold" as const,
  color: "#0b3d2c",
  margin: "0 0 20px",
};
const text = {
  fontSize: "14px",
  color: "#55575d",
  lineHeight: "1.5",
  margin: "0 0 25px",
};
const link = { color: "#0f7a4d", textDecoration: "underline" };
const button = {
  backgroundColor: "#0f7a4d",
  color: "#ffffff",
  fontSize: "14px",
  border: "1px solid #0f7a4d",
  borderRadius: "8px",
  padding: "12px 20px",
  textDecoration: "none",
};
const footer = { fontSize: "12px", color: "#999999", margin: "30px 0 0" };
// Rendered as a text child, which React may HTML-escape: keep this CSS free of >, &, and quotes.
const darkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #1ea86a !important; color: #06231a !important; }
  }
  [data-ogsc] .dm-btn { background-color: #1ea86a !important; color: #06231a !important; }
  [data-ogsb] .dm-btn { background-color: #1ea86a !important; color: #06231a !important; }
`;
