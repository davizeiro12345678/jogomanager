import { useEffect, useState, type FormEvent } from "react";

import { SectionCard } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import {
  accountSecurityMessages,
  type AccountSecurityText,
} from "@/i18n/account-security-messages";
import { useT } from "@/i18n/context";
import { getConfiguredSupabaseClient, supabase } from "@/integrations/supabase/client";

import { AccountNotice } from "./AccountNotice";
import { CodeField, PhoneField } from "./PhoneFields";

const E164 = /^\+[1-9]\d{7,14}$/;

export function VerifiedPhoneSettings() {
  const text = accountSecurityMessages(useT().lang);
  const [phone, setPhone] = useState("");
  const [hasPhone, setHasPhone] = useState(false);
  const [challengePhone, setChallengePhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastRequest, setLastRequest] = useState(0);
  const [notice, setNotice] = useState<keyof AccountSecurityText | "">("");

  useEffect(() => {
    const client = getConfiguredSupabaseClient();
    if (!client) return;
    let active = true;
    void client.auth.getUser().then(
      ({ data }) => {
        if (active) setHasPhone(Boolean(data.user?.phone));
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const normalized = phone.trim();
    if (!E164.test(normalized)) {
      setNotice("err_phone");
      return;
    }
    if (challengePhone && challengePhone !== normalized) {
      setNotice("err_phoneChanged");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance.error) throw assurance.error;
      if (assurance.data?.nextLevel === "aal2" && assurance.data.currentLevel !== "aal2") {
        setNotice("err_secondStep");
        return;
      }
      if (challengePhone) {
        if (!/^\d{4,10}$/.test(code.trim())) {
          setNotice("err_code");
          return;
        }
        const result = await supabase.auth.verifyOtp({
          phone: normalized,
          token: code.trim(),
          type: "phone_change",
        });
        if (result.error) throw result.error;
        setHasPhone(true);
        setChallengePhone("");
        setCode("");
        setPhone("");
        setNotice("ok_phone");
        return;
      }
      if (Date.now() - lastRequest < 60_000) {
        setNotice("codeWait");
        return;
      }
      const result = await supabase.auth.updateUser({ phone: normalized });
      if (result.error) throw result.error;
      setLastRequest(Date.now());
      setChallengePhone(normalized);
      setNotice("phoneChangeSent");
    } catch {
      setNotice("err_phoneChange");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard title={text.accountPhone}>
      <form className="grid gap-4" onSubmit={(event) => void onSubmit(event)} aria-busy={busy}>
        <p className="text-sm text-muted-foreground">
          {hasPhone ? text.accountPhoneSet : text.accountPhoneNone}
        </p>
        <PhoneField
          text={text}
          value={phone}
          invalid={notice === "err_phone"}
          onValue={setPhone}
          required
        />
        {challengePhone && (
          <CodeField text={text} value={code} invalid={notice === "err_code"} onValue={setCode} />
        )}
        <Button type="submit" variant="outline" loading={busy}>
          {challengePhone ? text.confirmCode : text.askCode}
        </Button>
        {challengePhone && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setChallengePhone("");
              setCode("");
              setNotice("");
            }}
          >
            {text.otherNumber}
          </Button>
        )}
        {notice !== "err_phone" && notice !== "err_code" && (
          <AccountNotice text={text} name={notice} />
        )}
      </form>
    </SectionCard>
  );
}
