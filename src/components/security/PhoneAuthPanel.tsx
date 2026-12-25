import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  accountSecurityMessages,
  type AccountSecurityText,
} from "@/i18n/account-security-messages";
import { useT } from "@/i18n/context";
import { supabase } from "@/integrations/supabase/client";

import { AccountNotice } from "./AccountNotice";
import { ChannelField, CodeField, PhoneField, type PhoneChannel } from "./PhoneFields";

const PHONE_NUMBER = /^\+[1-9]\d{7,14}$/;

export function PhoneAuthPanel({
  onSignedIn,
  captchaOptions,
  captchaBlocked = false,
}: {
  onSignedIn: () => Promise<void>;
  captchaOptions?: () => { captchaToken?: string };
  captchaBlocked?: boolean;
}) {
  const text = accountSecurityMessages(useT().lang);
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState<PhoneChannel>("sms");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<keyof AccountSecurityText | "">("");
  const [lastRequest, setLastRequest] = useState(0);
  const awaitingCode = sentTo.length > 0 && sentTo === phone.trim();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!PHONE_NUMBER.test(phone.trim())) {
      setNotice("err_phone");
      return;
    }
    if (sentTo && sentTo !== phone.trim()) {
      setSentTo("");
      setCode("");
    }
    setBusy(true);
    setNotice("");
    try {
      if (awaitingCode && code.trim()) {
        if (!/^\d{4,10}$/.test(code.trim())) {
          setNotice("err_code");
          return;
        }
        const result = await supabase.auth.verifyOtp({
          phone: sentTo,
          token: code.trim(),
          type: "sms",
        });
        if (result.error) throw result.error;
        if (!result.data.session) throw new Error("No verified session");
        await onSignedIn();
        return;
      }
      if (captchaBlocked) {
        setNotice("err_captchaFirst");
        return;
      }
      if (Date.now() - lastRequest < 60_000) {
        setNotice("codeWait");
        return;
      }
      const result = await supabase.auth.signInWithOtp({
        phone: phone.trim(),
        options: { channel, shouldCreateUser: false, ...captchaOptions?.() },
      });
      if (result.error) throw result.error;
      setSentTo(phone.trim());
      setLastRequest(Date.now());
      setNotice("phoneSent");
    } catch {
      setNotice("err_phoneSignIn");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="phone-sign-in" className="grid gap-3 border-t border-border pt-6">
      <h2 id="phone-sign-in" className="font-display text-lg">
        {text.phoneSignIn}
      </h2>
      <p className="text-sm text-muted-foreground">{text.phoneSignInHint}</p>
      <form className="grid gap-4" onSubmit={(event) => void submit(event)} aria-busy={busy}>
        <PhoneField
          text={text}
          value={phone}
          invalid={notice === "err_phone"}
          onValue={setPhone}
          required
        />
        <ChannelField text={text} value={channel} onValue={setChannel} />
        {awaitingCode && (
          <CodeField text={text} value={code} invalid={notice === "err_code"} onValue={setCode} />
        )}
        <Button type="submit" variant="outline" loading={busy}>
          {awaitingCode && code ? text.confirmCode : text.askCode}
        </Button>
      </form>
      {notice !== "err_phone" && notice !== "err_code" && (
        <AccountNotice text={text} name={notice} />
      )}
    </section>
  );
}
