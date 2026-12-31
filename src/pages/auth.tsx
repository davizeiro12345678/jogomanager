import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CircleAlert, Eye, EyeOff, Fingerprint, Mail } from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";

import { DiscordLink } from "@/components/DiscordLink";
import { AccountNotice } from "@/components/security/AccountNotice";
import { AuthCaptcha } from "@/components/security/AuthCaptcha";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { SkeletonRows } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuthMethods } from "@/hooks/useAuthMethods";
import { authMessages, type AuthText } from "@/i18n/auth-messages";
import { authRecoveryMessages } from "@/i18n/auth-recovery-messages";
import { useT } from "@/i18n/context";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { passkeyMessages, type PasskeyText } from "@/i18n/passkey-messages";
import { needsAuthCaptcha, takeCaptchaOptions } from "@/integrations/supabase/auth-captcha";
import { getConfiguredSupabaseClient, supabase } from "@/integrations/supabase/client";
import { passkeyErrorKey, supportsPasskeys } from "@/integrations/supabase/passkey-auth";
import {
  socialOAuthOptions,
  socialProviderLabel,
  type SocialProvider,
} from "@/integrations/supabase/social-auth";
import { authCallbackErrorKey, authErrorKey, type AuthMode } from "@/lib/auth-policy";
import { needsMfaChallenge } from "@/lib/mfa-session";
import { requestSignOut } from "@/lib/request-sign-out";
import { cn } from "@/lib/utils";

const Route = getRouteApi("/auth");

const PhoneAuthPanel = lazy(() =>
  import("@/components/security/PhoneAuthPanel").then((module) => ({
    default: module.PhoneAuthPanel,
  })),
);

const MfaChallenge = lazy(() =>
  import("@/components/security/MfaChallenge").then((m) => ({ default: m.MfaChallenge })),
);

type NoticeName = keyof AuthText | keyof PasskeyText;

const LINK =
  "inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline";

/* `auth-stage`, `auth-email` and `auth-social` carry no style: the browser check
   in .github/scripts finds the page, the field and the buttons by these names. */
function Stage({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <main
      className={cn(
        "auth-stage mx-auto grid min-h-dvh w-full content-start gap-6 px-4 py-8",
        // Centred, the wide page would jump when the ways to sign in arrive.
        wide ? "max-w-5xl lg:grid-cols-2 lg:gap-16 lg:py-16" : "max-w-md lg:content-center",
      )}
      lang={featureMessageLanguage(useT().lang)}
      dir="ltr"
    >
      {children}
    </main>
  );
}

export function AuthPage() {
  const copy = authRecoveryMessages(useT().lang);
  const search = Route.useSearch();
  if (!getConfiguredSupabaseClient())
    return (
      <Stage>
        <h1 id="auth-unavailable-title" className="font-display text-3xl">
          {copy.unavailableTitle}
        </h1>
        <p className="text-muted-foreground">{copy.unavailableHint}</p>
        <div className="grid gap-2">
          <Link to="/new" className={buttonVariants()}>
            {copy.playAsGuest}
          </Link>
          <a href={search.next ?? "/"} className={buttonVariants({ variant: "ghost" })}>
            {copy.backToGame}
          </a>
        </div>
      </Stage>
    );
  return <ConfiguredAuthPage search={search} />;
}

function ConfiguredAuthPage({ search }: { search: ReturnType<typeof Route.useSearch> }) {
  const { lang } = useT();
  const copy = authRecoveryMessages(lang);
  const text = { ...authMessages(lang), ...passkeyMessages(lang) };
  const heading = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();
  const destination = search.next ?? "/club";
  // Only the path: query strings could carry codes or personal values.
  const entryRoute = destination.split(/[?#]/)[0] || "/club";
  const [mode, setMode] = useState<AuthMode>(search.mode === "up" ? "up" : "in");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<NoticeName | "">("");
  const [notice, setNotice] = useState<NoticeName | "">("");
  const [confirmationSent, setConfirmationSent] = useState(false);
  const {
    methods,
    loading: methodsLoading,
    error: methodsError,
    retry: retryMethods,
  } = useAuthMethods();
  const [emailOtp, setEmailOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [magicEmail, setMagicEmail] = useState("");
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const passkeysSupported = supportsPasskeys();
  const captchaSiteKey = import.meta.env.VITE_AUTH_TURNSTILE_SITE_KEY?.trim() ?? "";
  const captchaToken = useRef<string | null>(null);
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaGeneration, setCaptchaGeneration] = useState(0);
  const receiveCaptcha = useCallback((token: string | null) => {
    captchaToken.current = token;
    setCaptchaReady(Boolean(token?.trim()));
  }, []);
  const resetCaptcha = useCallback(() => {
    receiveCaptcha(null);
    setCaptchaGeneration((value) => value + 1);
  }, [receiveCaptcha]);
  const takeCaptcha = () => {
    const options = takeCaptchaOptions(Boolean(captchaSiteKey), captchaToken);
    if (captchaSiteKey) resetCaptcha();
    return options;
  };
  const captchaBlocked = Boolean(captchaSiteKey) && !captchaReady;

  const checkMfa = useCallback(async () => {
    const { data, error: assuranceError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError || !data) throw new Error("Session assurance unavailable");
    const required = needsMfaChallenge(data);
    setMfaRequired(required);
    return required;
  }, []);
  const continueSession = async () => {
    if (!(await checkMfa())) await navigate({ href: destination });
  };

  useEffect(() => {
    let alive = true;
    const recovery =
      search.recovery ||
      new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const searchParams = new URLSearchParams(window.location.search);
    const authErrorCode = hashParams.get("error_code") || searchParams.get("error_code");
    const authErrorDescription =
      hashParams.get("error_description") || searchParams.get("error_description");
    const authError = hashParams.get("error") || searchParams.get("error");
    if (authError || authErrorCode || authErrorDescription) {
      setError(authCallbackErrorKey(authErrorCode, authErrorDescription));
      return;
    }
    if (recovery) setMode("update");
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      if (event === "PASSWORD_RECOVERY") {
        setMode("update");
        setRecoveryReady(Boolean(session));
      }
    });
    void supabase.auth
      .getSession()
      .then(async ({ data, error: sessionError }) => {
        if (!alive) return;
        if (sessionError) {
          setError("err_link");
          return;
        }
        if (data.session) {
          const requiresMfa = await checkMfa();
          if (!alive) return;
          if (requiresMfa) {
            if (recovery) setRecoveryReady(true);
            return;
          }
        }
        if (recovery) {
          setRecoveryReady(Boolean(data.session));
          if (!data.session) setError("err_recovery");
        } else if (data.session) {
          // Create missing profiles; preserve names and avatars customized by players.
          void supabase
            .from("profiles")
            .upsert(
              {
                user_id: data.session.user.id,
                display_name:
                  data.session.user.user_metadata["display_name"] ??
                  data.session.user.user_metadata["full_name"] ??
                  null,
              },
              { onConflict: "user_id", ignoreDuplicates: true },
            )
            .then(
              () => undefined,
              () => undefined,
            );
          // Só redireciona sozinho ao voltar de um login (next na URL);
          // abrir /auth direto mostra a conta atual e permite trocar.
          if (search.next) void navigate({ href: destination });
          else setSignedInAs(data.session.user.email ?? "");
        }
      })
      .catch(() => {
        if (alive) setError("err_session");
      });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, [destination, navigate, search.recovery, search.next, checkMfa]);

  const callback = (recovery = false) =>
    `${window.location.origin}/auth?next=${encodeURIComponent(destination)}${recovery ? "&recovery=1" : ""}`;
  function switchMode(nextMode: AuthMode) {
    resetCaptcha();
    setMode(nextMode);
    setError("");
    setNotice("");
    setConfirmationSent(false);
    setPassword("");
    setConfirmPassword("");
    setOtpSent(false);
    setEmailOtp("");
    setMagicEmail("");
    // The pressed button may be gone in the new form; the title says what changed.
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    if ((mode === "up" || mode === "update") && password !== confirmPassword) {
      setError("err_mismatch");
      return;
    }
    setBusy(true);
    try {
      if (mode === "magic") {
        if (otpSent) {
          const result = await supabase.auth.verifyOtp({
            email: magicEmail,
            token: emailOtp.trim(),
            type: "email",
          });
          if (result.error) throw result.error;
          if (!result.data.session) throw new Error("No verified session");
          window.__lovableEvents?.track?.("project.account_signed_in", {
            method: "email_code",
            entry_route: entryRoute,
          });
          await continueSession();
        } else {
          const submittedEmail = email.trim();
          const result = await supabase.auth.signInWithOtp({
            email: submittedEmail,
            options: {
              emailRedirectTo: callback(),
              shouldCreateUser: false,
              ...takeCaptcha(),
            },
          });
          if (result.error) throw result.error;
          setMagicEmail(submittedEmail);
          setOtpSent(true);
          setNotice("linkSent");
        }
      } else if (mode === "reset") {
        const result = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: callback(true),
          ...takeCaptcha(),
        });
        if (result.error) throw result.error;
        setNotice("resetSent");
      } else if (mode === "update") {
        if (!recoveryReady) throw new Error("No recovery session");
        if (await checkMfa()) return;
        const result = await supabase.auth.updateUser({ password });
        if (result.error) throw result.error;
        setNotice("ok_password");
        setPassword("");
        setConfirmPassword("");
      } else {
        const result =
          mode === "in"
            ? await supabase.auth.signInWithPassword({
                email: email.trim(),
                password,
                options: takeCaptcha(),
              })
            : await supabase.auth.signUp({
                email: email.trim(),
                password,
                options: {
                  emailRedirectTo: callback(),
                  data: { display_name: name.trim() },
                  ...takeCaptcha(),
                },
              });
        if (result.error) throw result.error;
        if (mode === "in") {
          window.__lovableEvents?.track?.("project.account_signed_in", {
            method: "password",
            entry_route: entryRoute,
          });
        } else if (result.data.user) {
          window.__lovableEvents?.track?.("project.account_created", {
            method: "password",
            entry_route: entryRoute,
            confirmation_pending: !result.data.session,
          });
        }
        if (result.data.session) await continueSession();
        else {
          setConfirmationSent(true);
          setNotice("confirmSent");
        }
      }
    } catch (cause) {
      setError(authErrorKey(cause, mode));
    } finally {
      setBusy(false);
    }
  }

  async function signInWith(provider: SocialProvider) {
    if (busy || !methods?.socialProviders.includes(provider)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await supabase.auth.signInWithOAuth({
        provider,
        options: socialOAuthOptions(provider, callback()),
      });
      if (result.error) throw result.error;
    } catch (cause) {
      setError(authErrorKey(cause, mode));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithPasskey() {
    if (busy || !methods?.passkeys || !passkeysSupported) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await supabase.auth.signInWithPasskey({ options: takeCaptcha() });
      if (result.error) throw result.error;
      if (!result.data?.session) throw new Error("No passkey session");
      window.__lovableEvents?.track?.("project.account_signed_in", {
        method: "passkey",
        entry_route: entryRoute,
      });
      await continueSession();
    } catch (cause) {
      setError(passkeyErrorKey(cause));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: callback(),
          ...takeCaptcha(),
        },
      });
      if (result.error) throw result.error;
      setNotice("resent");
    } catch (cause) {
      setError(authErrorKey(cause, mode));
    } finally {
      setBusy(false);
    }
  }

  async function resume() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await continueSession();
    } catch {
      setError("err_continue");
    } finally {
      setBusy(false);
    }
  }

  async function switchAccount() {
    if (busy) return;
    setBusy(true);
    setError("");
    const { error: signOutError } = await requestSignOut();
    if (signOutError) setError("err_signOut");
    else setSignedInAs(null);
    setBusy(false);
  }

  if (mfaRequired)
    return (
      <Stage>
        <Suspense fallback={<SkeletonRows label={text.checking} />}>
          <MfaChallenge
            onVerified={async () => {
              if (await checkMfa()) return;
              if (mode !== "update") await navigate({ href: destination });
            }}
          />
        </Suspense>
      </Stage>
    );
  if (signedInAs !== null && mode !== "update")
    return (
      <Stage>
        <h1 className="font-display text-3xl">{text.signedIn}</h1>
        {signedInAs ? <p className="break-words text-muted-foreground">{signedInAs}</p> : null}
        <div className="grid gap-2">
          <Button loading={busy} onClick={resume}>
            {text.continueGame}
          </Button>
          <Button variant="outline" disabled={busy} onClick={switchAccount}>
            {text.switchAccount}
          </Button>
        </div>
        <AccountNotice text={text} name={error} />
      </Stage>
    );

  const entering = mode === "in" || mode === "up";
  const creating = mode === "up" || mode === "update";
  const passwordSaved = mode === "update" && notice === "ok_password";
  const showForm =
    !confirmationSent &&
    !passwordSaved &&
    (mode === "update" || (methods?.email && (mode !== "up" || methods.signup)));
  // A failed answer describes the fields that may have caused it.
  const described = error ? { "aria-describedby": "auth-error" } : {};
  // Google leads the list; without the form, the first way in is the main action.
  const providers = [...(methods?.socialProviders ?? [])].sort(
    (a, b) => Number(b === "google") - Number(a === "google"),
  );
  const mainWay: "default" | "outline" = showForm ? "outline" : "default";
  // The quickest way in stays above the form; the others wait below it.
  const quickest = showForm && providers[0] === "google" ? providers[0] : undefined;
  const otherProviders = quickest ? providers.slice(1) : providers;
  // Only the list below the form has two columns; above it, a span would add one.
  const providerButton = (provider: SocialProvider, lead: boolean, className = "") => {
    const label = fillMessage(text.withProvider, { provider: socialProviderLabel(provider) });
    return (
      <Button
        key={provider}
        type="button"
        variant={lead ? mainWay : "outline"}
        disabled={busy}
        aria-label={label}
        className={cn("auth-social", className)}
        onClick={() => signInWith(provider)}
      >
        {lead ? label : socialProviderLabel(provider)}
      </Button>
    );
  };
  return (
    <Stage wide>
      <section className="grid w-full max-w-md content-start gap-6 justify-self-center">
        <header className="grid gap-2">
          <Link to="/" className={LINK}>
            <ArrowLeft size={16} aria-hidden="true" />
            {copy.backToGame}
          </Link>
          <h1 ref={heading} tabIndex={-1} className="font-display text-3xl outline-none">
            {text[`title_${mode}`]}
          </h1>
          <p className="text-muted-foreground">{text[`hint_${mode}`]}</p>
        </header>
        {methodsError && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertContent>{text.err_methods}</AlertContent>
            <Button
              type="button"
              variant="outline"
              disabled={busy || methodsLoading}
              onClick={retryMethods}
            >
              {copy.captchaRetry}
            </Button>
          </Alert>
        )}
        <AccountNotice text={text} name={notice} />
        <AccountNotice text={text} name={error} id="auth-error" />
        {mode === "up" && methods && !methods.signup && (
          <Alert variant="info">
            <AlertContent>{text.signupOff}</AlertContent>
          </Alert>
        )}
        {methodsLoading && mode !== "update" && (
          <div className="min-h-128">
            <SkeletonRows rows={6} label={text.loading} />
          </div>
        )}
        {captchaSiteKey && (confirmationSent || needsAuthCaptcha(mode, otpSent)) && (
          <AuthCaptcha
            key={captchaGeneration}
            siteKey={captchaSiteKey}
            onToken={receiveCaptcha}
            onRetry={resetCaptcha}
          />
        )}
        {confirmationSent && (
          <Button type="button" loading={busy} disabled={captchaBlocked} onClick={resend}>
            {text.resend}
          </Button>
        )}
        {entering && quickest && providerButton(quickest, true)}
        {showForm && (
          <form onSubmit={submit} className="grid gap-4" aria-busy={busy}>
            {mode === "up" && (
              <Field label={text.name}>
                <Input
                  required
                  minLength={2}
                  maxLength={60}
                  autoComplete="nickname"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
            )}
            {mode !== "update" && (
              <div className="grid gap-1">
                <label htmlFor="auth-email" className="text-sm font-medium">
                  {text.email}
                </label>
                <Input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  disabled={busy || (mode === "magic" && otpSent)}
                  onChange={(event) => setEmail(event.target.value)}
                  {...described}
                />
              </div>
            )}
            {mode === "magic" && otpSent && (
              <Field label={text.code}>
                <Input
                  type="text"
                  required
                  minLength={6}
                  maxLength={64}
                  autoComplete="one-time-code"
                  value={emailOtp}
                  onChange={(event) => setEmailOtp(event.target.value)}
                  {...described}
                />
              </Field>
            )}
            {mode !== "reset" && mode !== "magic" && (
              <Field
                label={mode === "update" ? text.newPassword : text.password}
                {...(creating ? { hint: text.passwordHint } : {})}
              >
                <PasswordInput
                  visible={showPassword}
                  toggleLabel={text.showPassword}
                  onToggle={() => setShowPassword((value) => !value)}
                  minLength={mode === "in" ? 1 : 8}
                  autoComplete={mode === "in" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  {...described}
                />
              </Field>
            )}
            {creating && (
              <Field label={text.confirmPassword}>
                <Input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </Field>
            )}
            <Button
              type="submit"
              loading={busy}
              disabled={
                (mode === "update" && !recoveryReady) ||
                (needsAuthCaptcha(mode, otpSent) && captchaBlocked)
              }
            >
              {mode === "magic" && otpSent ? text.submit_code : text[`submit_${mode}`]}
            </Button>
            {mode === "in" && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => switchMode("reset")}
              >
                {text.forgot}
              </Button>
            )}
            {mode === "magic" && otpSent && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => switchMode("magic")}
              >
                {text.codeAgain}
              </Button>
            )}
          </form>
        )}
        {entering &&
          !confirmationSent &&
          methods &&
          (otherProviders.length > 0 || methods.passkeys || (mode === "in" && methods.email)) && (
            <section aria-labelledby="auth-other-ways" className="grid grid-cols-2 gap-2">
              <h2
                id="auth-other-ways"
                className={
                  showForm ? "col-span-2 text-sm font-medium text-muted-foreground" : "sr-only"
                }
              >
                {text.otherWays}
              </h2>
              {otherProviders.map((provider, index) =>
                !quickest && index === 0
                  ? providerButton(provider, true, "col-span-2")
                  : providerButton(provider, false),
              )}
              {methods.passkeys && (
                <>
                  <Button
                    type="button"
                    variant={providers.length ? "outline" : mainWay}
                    className="col-span-2"
                    disabled={busy || !passkeysSupported || captchaBlocked}
                    aria-describedby="auth-passkey-hint"
                    onClick={signInWithPasskey}
                  >
                    <Fingerprint aria-hidden="true" /> {text.passkey}
                  </Button>
                  <p id="auth-passkey-hint" className="col-span-2 text-sm text-muted-foreground">
                    {passkeysSupported ? text.passkeyHint : text.passkeyUnsupported}
                  </p>
                </>
              )}
              {mode === "in" && methods.email && (
                <Button
                  type="button"
                  variant="outline"
                  className="col-span-2 whitespace-normal"
                  disabled={busy}
                  onClick={() => switchMode("magic")}
                >
                  <Mail aria-hidden="true" /> {text.magicLink}
                </Button>
              )}
            </section>
          )}
        {mode === "in" && methods?.phone && import.meta.env.VITE_PHONE_AUTH_ENABLED === "true" && (
          <Suspense fallback={null}>
            <PhoneAuthPanel
              captchaOptions={takeCaptcha}
              captchaBlocked={captchaBlocked}
              onSignedIn={async () => {
                window.__lovableEvents?.track?.("project.account_signed_in", {
                  method: "phone",
                  entry_route: entryRoute,
                });
                await continueSession();
              }}
            />
          </Suspense>
        )}
        {passwordSaved ? (
          <a href={destination} className={buttonVariants()}>
            {text.continueCareer}
          </a>
        ) : (
          (mode !== "in" || (methods?.email && methods.signup)) && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => switchMode(mode === "in" ? "up" : "in")}
            >
              {mode === "in" ? text.noAccount : text.backToSignIn}
            </Button>
          )
        )}
        <footer className="border-t border-border pt-4 text-sm text-muted-foreground">
          <p>{text.legal}</p>
          <div className="flex flex-wrap gap-x-4">
            <Link to="/termos" className={LINK}>
              {text.terms}
            </Link>
            <Link to="/privacidade" className={LINK}>
              {text.privacy}
            </Link>
            <Link to="/new" className={LINK}>
              {copy.playAsGuest}
            </Link>
          </div>
        </footer>
      </section>
      <aside className="hidden content-start justify-items-start gap-4 border-s border-border ps-16 lg:grid">
        <h2 className="font-display text-2xl">{text.asideTitle}</h2>
        <ul className="grid gap-3 text-muted-foreground">
          <li>{text.asideSave}</li>
          <li>{text.asideStore}</li>
          <li>{text.asideDevice}</li>
          <li>{text.asideGuest}</li>
        </ul>
        <DiscordLink className={buttonVariants({ variant: "outline" })}>
          {text.community}
        </DiscordLink>
      </aside>
    </Stage>
  );
}

/** Password with the eye button inside; one name plus the pressed state says it all. */
function PasswordInput({
  visible,
  toggleLabel,
  onToggle,
  ...props
}: { visible: boolean; toggleLabel: string; onToggle: () => void } & ComponentProps<"input">) {
  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        required
        maxLength={128}
        className="pe-12"
        {...props}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={toggleLabel}
        aria-pressed={visible}
        onClick={onToggle}
        className="absolute inset-y-0 end-0 text-muted-foreground"
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  );
}
