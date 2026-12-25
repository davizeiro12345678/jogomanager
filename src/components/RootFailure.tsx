import { Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { useT } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import { rootFailureMessages } from "@/i18n/root-failure-messages";
import { reportLovableError } from "@/lib/lovable-error-reporting";

function PageFailure({
  title,
  message,
  home,
  children,
}: {
  title: string;
  message: string;
  home: string;
  children?: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {children}
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-lg border border-input px-4 text-sm font-medium hover:bg-accent"
          >
            {home}
          </Link>
        </div>
      </div>
    </main>
  );
}

export function NotFoundComponent() {
  const words = rootFailureMessages(useT().lang);
  return <PageFailure title={words.missing} message={words.missingText} home={words.home} />;
}

export function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  const router = useRouter();
  // It takes the place of the whole page, so of its language provider too. The
  // document still carries the language the provider wrote.
  const [lang, setLang] = useState(useT().lang);
  useEffect(() => setLang((document.documentElement.lang || "pt-BR") as Lang), []);
  const words = rootFailureMessages(lang);
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <PageFailure title={words.failed} message={words.failedText} home={words.home}>
      <button
        type="button"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
        className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
      >
        {words.retry}
      </button>
    </PageFailure>
  );
}
