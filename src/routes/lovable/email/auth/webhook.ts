import { rejectNonPost } from "@/lib/post-only";
import "@tanstack/react-start/server-only";
import * as React from "react";
import { createAuthEmailHandler } from "@lovable.dev/email-js";
import { createFileRoute } from "@tanstack/react-router";
import { SignupEmail } from "@/lib/email-templates/signup";
import { InviteEmail } from "@/lib/email-templates/invite";
import { MagicLinkEmail } from "@/lib/email-templates/magic-link";
import { RecoveryEmail } from "@/lib/email-templates/recovery";
import { EmailChangeEmail } from "@/lib/email-templates/email-change";
import { ReauthenticationEmail } from "@/lib/email-templates/reauthentication";
import { validateEmailAddress, validateLovableSendUrl } from "@/lib/email-templates/send-email-url";
import { getServerEnv } from "@/lib/cloudflare-env.server";
import { emailMessages } from "@/i18n/email-messages";
import { fillMessage } from "@/i18n/feature-messages";

// Configuration
const SITE_NAME = "Pro Football Manager 3D";
const SENDER_DOMAIN = "notify.jogomanager.com";
const ROOT_DOMAIN = "jogomanager.com";
const FROM_DOMAIN = "jogomanager.com";
const SITE_URL = `https://${ROOT_DOMAIN}`;
const FROM_ADDRESS = validateEmailAddress(`conta@${FROM_DOMAIN}`, "From");
const REPLY_TO_ADDRESS = validateEmailAddress(`contato@${FROM_DOMAIN}`, "Reply-To");

// The webhook does not say the reader's language yet; see `email-messages.ts`.
const words = emailMessages();
const named = (subject: string) => fillMessage(subject, { site: SITE_NAME });

function validateAuthRecipient(data: { email: unknown }): void {
  validateEmailAddress(data.email, "Recipient");
}

// The SDK handler owns verification, dispatch, and retry semantics; this file
// owns only the email decisions: subjects, templates, and per-type props.
export const Route = createFileRoute("/lovable/email/auth/webhook")({
  server: {
    handlers: {
      GET: rejectNonPost,
      HEAD: rejectNonPost,
      POST: ({ request }) => {
        const apiKey = getServerEnv("LOVABLE_API_KEY", request);
        if (!apiKey) {
          return Response.json({ error: "Server configuration error" }, { status: 500 });
        }
        const handler = createAuthEmailHandler({
          apiKey,
          from: { name: SITE_NAME, address: FROM_ADDRESS },
          replyTo: { name: "Suporte Pro Football Manager 3D", address: REPLY_TO_ADDRESS },
          senderDomain: SENDER_DOMAIN,
          sendUrl: validateLovableSendUrl(getServerEnv("LOVABLE_SEND_URL", request)),
          emails: {
            signup: {
              subject: named(words.signup.subject),
              render: (data) => {
                const recipient = validateEmailAddress(data.email, "Recipient");
                return React.createElement(SignupEmail, {
                  siteName: SITE_NAME,
                  siteUrl: SITE_URL,
                  recipient,
                  confirmationUrl: data.url,
                });
              },
            },
            invite: {
              subject: named(words.invite.subject),
              render: (data) => {
                validateAuthRecipient(data);
                return React.createElement(InviteEmail, {
                  siteName: SITE_NAME,
                  siteUrl: SITE_URL,
                  confirmationUrl: data.url,
                });
              },
            },
            magiclink: {
              subject: named(words.magicLink.subject),
              render: (data) => {
                validateAuthRecipient(data);
                return React.createElement(MagicLinkEmail, {
                  siteName: SITE_NAME,
                  confirmationUrl: data.url,
                });
              },
            },
            recovery: {
              subject: named(words.recovery.subject),
              render: (data) => {
                validateAuthRecipient(data);
                return React.createElement(RecoveryEmail, {
                  siteName: SITE_NAME,
                  confirmationUrl: data.url,
                });
              },
            },
            email_change: {
              subject: words.emailChange.subject,
              render: (data) => {
                validateAuthRecipient(data);
                return React.createElement(EmailChangeEmail, {
                  siteName: SITE_NAME,
                  oldEmail: data.old_email ?? "",
                  email: data.email,
                  newEmail: data.new_email ?? "",
                  confirmationUrl: data.url,
                });
              },
            },
            reauthentication: {
              subject: words.code.subject,
              render: (data) => {
                validateAuthRecipient(data);
                return React.createElement(ReauthenticationEmail, { token: data.token ?? "" });
              },
            },
          },
        });
        return handler(request);
      },
    },
  },
});
