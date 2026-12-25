import { useEffect, useState, type FormEvent } from "react";

import { SectionCard } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  accountSecurityMessages,
  type AccountSecurityText,
} from "@/i18n/account-security-messages";
import { useT } from "@/i18n/context";
import { fillMessage } from "@/i18n/feature-messages";
import { getConfiguredSupabaseClient, supabase } from "@/integrations/supabase/client";
import { needsMfaChallenge } from "@/lib/mfa-session";

import { AccountNotice } from "./AccountNotice";
import { MfaChallenge } from "./MfaChallenge";
import { SixDigitField } from "./SixDigitField";

type Factor = { id: string; friendly_name?: string; status: string };
type Enrollment = { id: string; qr: string; secret: string };

export function AuthenticatorSettings() {
  const text = accountSecurityMessages(useT().lang);
  const [factors, setFactors] = useState<Factor[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [stepUp, setStepUp] = useState(false);
  const [notice, setNotice] = useState<keyof AccountSecurityText | "">("");
  useEffect(() => {
    const client = getConfiguredSupabaseClient();
    if (!client) {
      setNotice("err_appLoad");
      return;
    }
    let active = true;
    void client.auth.mfa
      .listFactors()
      .then(({ data, error }) => {
        if (active && !error && data) setFactors(data.totp.filter((f) => f.status === "verified"));
        else if (active) setNotice("err_appLoad");
      })
      .catch(() => {
        if (active) setNotice("err_appLoad");
      });
    return () => {
      active = false;
    };
  }, []);
  const assertAssurance = async () => {
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) throw error;
    if (needsMfaChallenge(data)) {
      setStepUp(true);
      return false;
    }
    return true;
  };
  const enroll = async () => {
    if (busy || enrollment) return;
    setBusy(true);
    setNotice("");
    try {
      if (!(await assertAssurance())) return;
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        issuer: "JogoManager",
        // Stored with the account, so it is not translated.
        friendlyName: name.trim() || `Autenticador ${crypto.randomUUID().slice(0, 8)}`,
      });
      if (error || !data) throw error;
      setEnrollment({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch {
      setNotice("err_appStart");
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !enrollment || !/^\d{6}$/.test(code)) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: enrollment.id,
        code,
      });
      if (error) throw error;
      setEnrollment(null);
      setCode("");
      setName("");
      const { data, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError || !data) throw listError;
      setFactors(data.totp.filter((f) => f.status === "verified"));
      setNotice("ok_app");
    } catch {
      setNotice("err_appCode");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      if (!(await assertAssurance())) return;
      const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
      if (error) throw error;
      setFactors((list) => list.filter((f) => f.id !== id));
      if (enrollment?.id === id) {
        setEnrollment(null);
        setCode("");
      }
      setNotice("ok_appRemoved");
    } catch {
      setNotice("err_appRemove");
    } finally {
      setBusy(false);
    }
  };
  if (stepUp)
    return (
      <SectionCard>
        <MfaChallenge heading="h2" onVerified={() => setStepUp(false)} />
      </SectionCard>
    );
  return (
    <SectionCard title={text.app}>
      <div className="grid justify-items-start gap-4">
        <p className="text-sm text-muted-foreground">{text.appHint}</p>
        {factors.length > 0 && (
          <ul className="w-full divide-y divide-border">
            {factors.map((factor) => {
              const label = factor.friendly_name || text.appUnnamed;
              return (
                <li key={factor.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 break-words">{label}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    aria-label={fillMessage(text.appRemoveNamed, { name: label })}
                    onClick={() => void remove(factor.id)}
                  >
                    {text.appRemove}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        {!enrollment ? (
          <>
            <Field label={text.appDevice} hint={text.appDeviceHint} className="w-full">
              <Input
                value={name}
                maxLength={64}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Button
              type="button"
              variant="outline"
              loading={busy}
              onClick={() => void enroll()}
              className="whitespace-normal"
            >
              {factors.length ? text.appStartMore : text.appStart}
            </Button>
          </>
        ) : (
          <form
            onSubmit={(event) => void confirm(event)}
            className="grid w-full justify-items-start gap-4"
          >
            <p role="status">{text.appScan}</p>
            <img
              src={
                enrollment.qr.startsWith("data:image/svg+xml")
                  ? enrollment.qr
                  : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrollment.qr)}`
              }
              width={224}
              height={224}
              alt={text.appQr}
              className="max-w-full rounded-lg bg-white p-2"
            />
            <details className="text-sm">
              <summary className="flex min-h-11 cursor-pointer items-center">
                {text.appManual}
              </summary>
              <code className="break-all select-all">{enrollment.secret}</code>
              <p className="mt-2 text-muted-foreground">{text.appManualHint}</p>
            </details>
            <SixDigitField label={text.mfaCode} value={code} onValue={setCode} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={busy} disabled={code.length !== 6}>
                {text.appConfirm}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => void remove(enrollment.id)}
              >
                {text.appCancel}
              </Button>
            </div>
          </form>
        )}
        <AccountNotice text={text} name={notice} />
      </div>
    </SectionCard>
  );
}
