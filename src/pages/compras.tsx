import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { EmptyState, SectionCard } from "@/components/game/screen-kit";
import { ManageSubscription } from "@/components/store/ManageSubscription";
import { Button } from "@/components/ui/button";
import { ChangingNumber } from "@/components/ui/changing-number";
import { StatePanel } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { type Tone, toneClass } from "@/components/ui/hud-tone";
import { NativeSelect } from "@/components/ui/native-select";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { productName } from "@/i18n/product-messages";
import { useT } from "@/i18n/provider";
import { purchasesMessages } from "@/i18n/purchases-messages";
import { track } from "@/lib/analytics";
import { withPaymentTimeout } from "@/lib/embedded-checkout";
import { getPurchases, type PurchaseRow } from "@/lib/purchases.functions";
import "@/components/game/career-file.css";

type Filter = "all" | "pending" | "completed" | "failed" | "review";
const matches = (purchase: PurchaseRow, filter: Filter) =>
  filter === "all" ||
  (filter === "review" ? purchase.paymentReview === "refund_review" : purchase.status === filter);

/** A payment that has just been made is looked at again by itself; an old one is not. */
const watched = (purchases: readonly PurchaseRow[] | undefined) =>
  purchases?.some(
    (row) => row.status === "pending" && Date.now() - Date.parse(row.createdAt) < 5 * 60_000,
  ) ?? false;

/** What was paid, whether it arrived, and what to do when it did not. */
export function ComprasPage() {
  const { lang } = useT();
  const words = purchasesMessages(lang);
  const locale = featureMessageLanguage(lang);
  const userId = useAuthUserId();
  const signedIn = userId === undefined ? null : userId !== null;
  const { career } = useCareer();
  const fetchPurchases = useServerFn(getPurchases);
  const [filter, setFilter] = useState<Filter>("all");

  const query = useQuery({
    queryKey: ["purchases", userId],
    enabled: signedIn === true,
    queryFn: () => withPaymentTimeout(fetchPurchases()),
    staleTime: 20_000,
    refetchInterval: ({ state }) => (watched(state.data?.purchases) ? 15_000 : false),
  });

  useEffect(() => {
    if (signedIn) track("painel_compras_visto");
  }, [signedIn]);

  const money = (cents: number) =>
    (cents / 100).toLocaleString(locale, { style: "currency", currency: "BRL" });
  const when = (iso: string) =>
    new Date(iso).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
  const status: Record<string, [string, Tone]> = {
    completed: [words.statusCompleted, "good"],
    pending: [words.statusPending, "neutral"],
  };
  const data = query.data;
  const visible = data?.purchases.filter((purchase) => matches(purchase, filter)) ?? [];

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>{words.lead}</p>
        </header>

        {signedIn === false ? (
          <EmptyState
            title={words.signIn}
            hint={words.signInHint}
            action={
              <Button asChild>
                <Link to="/auth" search={{ next: "/compras" }}>
                  {words.signInGo}
                </Link>
              </Button>
            }
          />
        ) : !data ? (
          <StatePanel
            state={
              query.isError
                ? {
                    kind: "error",
                    title: words.failed,
                    onRetry: () => void query.refetch(),
                    retryLabel: words.retry,
                  }
                : { kind: "loading", label: words.loading }
            }
          />
        ) : (
          <>
            <div className="file-ledger">
              <LedgerEntry
                label={words.total}
                value={money(data.totalSpentCents)}
                hint={words.totalHint}
              />
              <LedgerEntry
                label={words.delivered}
                value={data.completedCount}
                hint={words.deliveredHint}
              />
              <LedgerEntry
                label={words.waiting}
                value={data.pendingCount}
                hint={watched(data.purchases) ? words.waitingHint : words.waitingIdle}
              />
              <LedgerEntry
                label={words.coins}
                value={
                  <ChangingNumber
                    value={data.coins}
                    format={(value) => value.toLocaleString(locale)}
                  />
                }
                hint={words.coinsHint}
              />
            </div>
            {data.seasonPass ? (
              <p className="mb-4 font-semibold">
                {data.seasonPassUntil
                  ? fillMessage(words.passUntil, { date: when(data.seasonPassUntil) })
                  : words.pass}
              </p>
            ) : null}
            <div className="mb-6 empty:hidden">
              <ManageSubscription />
            </div>

            <SectionCard
              title={words.history}
              action={
                <Button
                  type="button"
                  variant="outline"
                  loading={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  {words.refresh}
                </Button>
              }
            >
              {data.purchases.length ? (
                <>
                  <Field label={words.show} hint={words.historyHint} className="mb-3 max-w-xs">
                    <NativeSelect
                      value={filter}
                      onChange={(event) => setFilter(event.target.value as Filter)}
                    >
                      <option value="all">{words.all}</option>
                      <option value="pending">{words.pending}</option>
                      <option value="completed">{words.completed}</option>
                      <option value="failed">{words.failedOnes}</option>
                      <option value="review">{words.review}</option>
                    </NativeSelect>
                  </Field>
                  <p role="status" className="file-note">
                    {visible.length
                      ? fillMessage(words.shown, { n: visible.length })
                      : words.noneHere}
                  </p>
                </>
              ) : (
                <EmptyState
                  title={words.none}
                  hint={words.noneHint}
                  action={
                    <Button asChild>
                      <Link to="/loja">{words.store}</Link>
                    </Button>
                  }
                />
              )}
              {query.isRefetchError ? <p role="alert">{words.stale}</p> : null}
              <ul className="file-rows">
                {visible.map((purchase) => {
                  const [state, tone] = status[purchase.status] ?? [words.statusFailed, "bad"];
                  return (
                    <li key={purchase.id}>
                      <span className="min-w-0 flex-1">
                        <strong>{productName(purchase.productKey, locale)}</strong>
                        <small>{when(purchase.createdAt)}</small>
                        {purchase.error ? <small>{words.problem}</small> : null}
                        {purchase.paymentReview === "refund_review" ? (
                          <small>
                            {purchase.refundedAmountCents
                              ? fillMessage(words.refundOf, {
                                  fee: money(purchase.refundedAmountCents),
                                })
                              : words.refund}
                          </small>
                        ) : null}
                      </span>
                      <span className={`file-score ${toneClass[tone]}`}>
                        <strong>{money(purchase.amountCents)}</strong>
                        <small>{state}</small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          </>
        )}
      </div>
    </GameShell>
  );
}
