import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { walletMessages } from "@/i18n/wallet-messages";
import { claimSeasonPassCoins, exchangeCoinsForItem } from "@/lib/wallet-items.functions";
import { COIN_EXCHANGE, type ExchangeItem, SEASON_PASS_WEEKLY_COINS } from "@/lib/wallet-rules";

/** Turns coins into items and collects the pass's weekly coins. One at a time. */
export function WalletActions({
  coins,
  passActive,
  onChanged,
}: {
  coins: number;
  passActive: boolean;
  onChanged: () => void;
}) {
  const { lang } = useT();
  const words = walletMessages(lang);
  const exchange = useServerFn(exchangeCoinsForItem);
  const claim = useServerFn(claimSeasonPassCoins);
  const running = useRef(false);
  const [busy, setBusy] = useState<string | null>(null);

  /** Two quick presses must not spend coins twice. */
  async function once(name: string, work: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(name);
    try {
      await work();
    } catch {
      toast.error(words.failed);
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  const trade = (item: ExchangeItem) =>
    once(item, async () => {
      const result = await exchange({ data: { item } });
      if (!result.ok) {
        toast.error(result.reason === "not_enough_coins" ? words.short : words.failed);
        return;
      }
      toast.success(words.traded);
      onChanged();
    });

  const collect = () =>
    once("pass", async () => {
      const result = await claim();
      if (!result.ok) toast.error(words.failed);
      else if (result.claimed) {
        toast.success(fillMessage(words.claimed, { n: SEASON_PASS_WEEKLY_COINS }));
        onChanged();
      } else if (result.nextClaimAt) {
        const date = new Date(result.nextClaimAt).toLocaleDateString(featureMessageLanguage(lang));
        toast.info(fillMessage(words.next, { date }));
      }
    });

  return (
    <div className="store-row" role="group" aria-label={words.trade}>
      {(Object.keys(COIN_EXCHANGE) as ExchangeItem[]).map((item) => (
        <Button
          key={item}
          type="button"
          variant="outline"
          loading={busy === item}
          disabled={(busy !== null && busy !== item) || coins < COIN_EXCHANGE[item]}
          onClick={() => void trade(item)}
        >
          {fillMessage(words[item], { n: COIN_EXCHANGE[item] })}
        </Button>
      ))}
      {passActive ? (
        <Button
          type="button"
          loading={busy === "pass"}
          disabled={busy !== null && busy !== "pass"}
          onClick={() => void collect()}
        >
          {fillMessage(words.claim, { n: SEASON_PASS_WEEKLY_COINS })}
        </Button>
      ) : null}
    </div>
  );
}
