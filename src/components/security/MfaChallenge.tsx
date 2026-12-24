import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { SkeletonRows } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import {
  accountSecurityMessages,
  type AccountSecurityText,
} from "@/i18n/account-security-messages";
import { useT } from "@/i18n/context";
import { fillMessage } from "@/i18n/feature-messages";
import { getConfiguredSupabaseClient, supabase } from "@/integrations/supabase/client";
import { needsMfaChallenge } from "@/lib/mfa-session";
import { requestSignOut } from "@/lib/request-sign-out";

import { AccountNotice } from "./AccountNotice";
import { SixDigitField } from "./SixDigitField";

type Factor = { id: string; factor_type: string; friendly_name?: string; status: string };

/**
 * Used after password, OAuth, passkey, OTP and password-recovery sessions, and
 * inside the profile (`heading="h2"`) before a security setting changes.
 */
export function MfaChallenge({
  onVerified,
  heading: Heading = "h1",
}: {
  onVerified: () => void | Promise<void>;
  heading?: "h1" | "h2";
}) {
  const text = accountSecurityMessages(useT().lang);
  const [factors, setFactors] = useState<Factor[] | null>(null);
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<keyof AccountSecurityText | "">("");
  useEffect(() => {
    const client = getConfiguredSupabaseClient();
    let active = true;
    const show = (available: Factor[], problem: keyof AccountSecurityText) => {
      if (!active) return;
      setFactors(available);
      setFactorId(available[0]?.id ?? "");
      if (!available.length) setNotice(problem);
    };
    if (!client) {
      show([], "err_mfaLoad");
      return;
    }
    void client.auth.mfa
      .listFactors()
      .then(({ data, error }) => {
        if (error || !data) {
          show([], "err_mfaLoad");
          return;
        }
        show(
          data.all.filter(
            (f) =>
              f.status === "verified" &&
              (f.factor_type === "totp" ||
                (f.factor_type === "phone" && import.meta.env.VITE_PHONE_MFA_ENABLED === "true")),
          ),
          "err_mfaNone",
        );
      })
      .catch(() => show([], "err_mfaLoad"));
    return () => {
      active = false;
    };
  }, []);
  const selected = factors?.find((f) => f.id === factorId);
  const send = async () => {
    if (busy || !selected) return;
    if (Date.now() < cooldown) {
      setNotice("codeWait");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.mfa.challenge({ factorId, channel: "sms" });
      if (error || !data) throw error;
      setChallengeId(data.id);
      setCooldown(Date.now() + 60_000);
      setNotice("codeSent");
    } catch {
      setNotice("err_mfaSend");
    } finally {
      setBusy(false);
    }
  };
  const verify = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !selected || !/^\d{6}$/.test(code.trim())) return;
    setBusy(true);
    try {
      if (selected.factor_type === "totp") {
        const { error } = await supabase.auth.mfa.challengeAndVerify({
          factorId,
          code: code.trim(),
        });
        if (error) throw error;
      } else {
        if (!challengeId) throw Error("Missing challenge");
        const { error } = await supabase.auth.mfa.verify({
          factorId,
          challengeId,
          code: code.trim(),
        });
        if (error) throw error;
      }
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error || !data || needsMfaChallenge(data) || data.currentLevel !== "aal2")
        throw Error("MFA required");
      setCode("");
      await onVerified();
    } catch {
      setNotice("err_mfaCode");
    } finally {
      setBusy(false);
    }
  };
  const leave = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await requestSignOut();
    if (!error) {
      window.location.assign("/auth");
      return;
    }
    setNotice("err_signOut");
    setBusy(false);
  };
  return (
    <section className="grid w-full gap-4" aria-labelledby="mfa-title">
      <Heading id="mfa-title" className="font-display text-2xl">
        {text.mfaTitle}
      </Heading>
      <AccountNotice text={text} name={notice} />
      {!factors ? (
        <SkeletonRows rows={3} label={text.mfaLoading} />
      ) : factors.length ? (
        <form onSubmit={(event) => void verify(event)} className="grid gap-4" aria-busy={busy}>
          <p className="text-muted-foreground">{text.mfaAsk}</p>
          <Field label={text.mfaDevice} disabled={busy}>
            <NativeSelect
              value={factorId}
              onChange={(event) => {
                setFactorId(event.target.value);
                setCode("");
                setChallengeId("");
              }}
            >
              {factors.map((f, i) => (
                <option key={f.id} value={f.id}>
                  {f.friendly_name ||
                    fillMessage(f.factor_type === "totp" ? text.mfaApp : text.mfaPhone, {
                      n: i + 1,
                    })}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {selected?.factor_type === "phone" && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => void send()}>
              {text.mfaSend}
            </Button>
          )}
          <SixDigitField label={text.mfaCode} value={code} onValue={setCode} />
          <Button type="submit" loading={busy} disabled={!selected}>
            {text.mfaVerify}
          </Button>
          <p className="text-sm text-muted-foreground">{text.mfaNote}</p>
        </form>
      ) : null}
      <Button type="button" variant="ghost" disabled={busy} onClick={() => void leave()}>
        {text.signOut}
      </Button>
    </section>
  );
}
