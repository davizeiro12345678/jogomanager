import * as React from "react";

import { Body, Container, Head, Heading, Html, Preview, Text } from "@react-email/components";

import { emailLanguage, emailMessages } from "@/i18n/email-messages";
import type { Lang } from "@/i18n/locale-catalog";

interface ReauthenticationEmailProps {
  lang?: Lang;
  token: string;
}

export const ReauthenticationEmail = ({ lang, token }: ReauthenticationEmailProps) => {
  const { code: words } = emailMessages(lang);
  return (
    <Html lang={emailLanguage(lang)} dir="ltr">
      <Head />
      <Preview>{words.preview}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>{words.title}</Heading>
          <Text style={text}>{words.text}</Text>
          <Text style={codeStyle}>{token}</Text>
          <Text style={footer}>{words.note}</Text>
        </Container>
      </Body>
    </Html>
  );
};

export default ReauthenticationEmail;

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
const codeStyle = {
  fontFamily: "Courier, monospace",
  fontSize: "22px",
  fontWeight: "bold" as const,
  color: "#000000",
  margin: "0 0 30px",
};
const footer = { fontSize: "12px", color: "#999999", margin: "30px 0 0" };
