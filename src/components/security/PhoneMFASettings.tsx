import { useEffect, useState } from "react";

import { SectionCard } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import {
  accountSecurityMessages,
  type AccountSecurityText,
} from "@/i18n/account-security-messages";
import { useT } from "@/i18n/context";
import { getConfiguredSupabaseClient, supabase } from "@/integrations/supabase/client";

import { AccountNotice } from "./AccountNotice";
import { ChannelField, CodeField, PhoneField, type PhoneChannel } from "./PhoneFields";

const E164 = /^\+[1-9]\d{7,14}$/;
// Intentionally disabled until Twilio Verify service, approved messaging channels,
// Supabase phone auth, fraud limits and real delivery tests are configured.
const ENABLED = import.meta.env.VITE_PHONE_MFA_ENABLED === "true";
type PhoneFactor = { id: string; status: string; phone?: string };

export function PhoneMFASettings() {
  const text = accountSecurityMessages(useT().lang);
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState<PhoneChannel>("sms");
  const [factor, setFactor] = useState<PhoneFactor | null>(null);
  const [challengeId, setChallengeId] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<keyof AccountSecurityText | "">("");
  const [cooldownUntil, setCooldownUntil] = useState(0);

  useEffect(() => {
    const client = getConfiguredSupabaseClient();
    if (!ENABLED || !client) return;
    let active = true;
    void client.auth.mfa.listFactors().then(
      ({ data }) => {
        const enrolled = data?.phone?.find((item) => item.status === "verified");
        if (active && enrolled) setFactor({ id: enrolled.id, status: enrolled.status });
      },
      () => {
        if (active) setNotice("err_twoStep");
      },
    );
    return () => {
      active = false;
    };
  }, []);

  if (!ENABLED) return null;

  const challenge = async (id: string) => {
    if (Date.now() < cooldownUntil) {
      setNotice("codeWait");
      return;
    }
    const { data, error } = await supabase.auth.mfa.challenge({ factorId: id, channel });
    if (error) throw error;
    if (!data) throw Error("Empty challenge");
    setChallengeId(data.id);
    setCooldownUntil(Date.now() + 60_000);
    setNotice("codeSent");
  };

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      if (factor) return await challenge(factor.id);
      if (!E164.test(phone.trim())) {
        setNotice("err_phone");
        return;
      }
      const result = await supabase.auth.mfa.enroll({
        factorType: "phone",
        phone: phone.trim(),
      });
      if (result.error) throw result.error;
      if (!result.data) throw Error("Missing factor");
      setFactor({ id: result.data.id, status: "unverified", phone: phone.trim() });
      await challenge(result.data.id);
    } catch {
      setNotice("err_twoStep");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (busy || !factor || !challengeId) return;
    if (!/^\d{4,10}$/.test(otp.trim())) {
      setNotice("err_code");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const result = await supabase.auth.mfa.verify({
        factorId: factor.id,
        challengeId,
        code: otp.trim(),
      });
      if (result.error) throw result.error;
      setFactor({ ...factor, status: "verified" });
      setChallengeId("");
      setOtp("");
      setNotice("ok_twoStep");
    } catch {
      setNotice("err_twoStep");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title={text.twoStep}>
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          {factor?.status === "verified" ? text.twoStepOn : text.twoStepHint}
        </p>
        {!factor && (
          <PhoneField
            text={text}
            value={phone}
            invalid={notice === "err_phone"}
            onValue={setPhone}
          />
        )}
        <ChannelField text={text} value={channel} onValue={setChannel} />
        <Button type="button" variant="outline" loading={busy} onClick={() => void send()}>
          {factor ? text.askAgain : text.twoStepStart}
        </Button>
        {challengeId && (
          <>
            <CodeField text={text} value={otp} invalid={notice === "err_code"} onValue={setOtp} />
            <Button type="button" disabled={busy} onClick={() => void verify()}>
              {text.confirmCode}
            </Button>
          </>
        )}
        {notice !== "err_phone" && notice !== "err_code" && (
          <AccountNotice text={text} name={notice} />
        )}
      </div>
    </SectionCard>
  );
}
