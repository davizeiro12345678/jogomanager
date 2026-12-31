import { useServerFn } from "@tanstack/react-start";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { fillMessage } from "@/i18n/feature-messages";
import { paymentAnswer, paymentMessages } from "@/i18n/payment-messages";
import { useT } from "@/i18n/provider";
import { walletMessages } from "@/i18n/wallet-messages";
import { redeemCoupon } from "@/lib/coupons.functions";

/** Coupons have no accents, but the words they come from do: "CLÁSSICO" is typed as it is spoken. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim();

/** The server checks the coupon and credits it, once per account. */
export function CouponRedeem({ onRedeemed }: { onRedeemed: () => void }) {
  const { lang } = useT();
  const words = walletMessages(lang);
  const redeem = useServerFn(redeemCoupon);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = plain(code).length >= 3;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    try {
      const result = await redeem({ data: { code: plain(code) } });
      if (!result.ok) {
        toast.error(paymentAnswer(result.message, paymentMessages(lang)));
        return;
      }
      const gains = [
        [words.gotCoins, result.coins],
        [words.gotReports, result.scoutReports],
        [words.gotBoosts, result.trainingBoosts],
      ] as const;
      const list = gains
        .filter(([, n]) => n)
        .map(([text, n]) => fillMessage(text, { n }))
        .join(", ");
      toast.success(fillMessage(words.got, { list }));
      setCode("");
      onRedeemed();
    } catch {
      toast.error(words.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="store-row">
      <Field label={words.coupon} className="store-grow">
        <Input
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          maxLength={24}
          autoComplete="off"
        />
      </Field>
      <Button type="submit" variant="outline" loading={busy} disabled={!ready}>
        {words.redeem}
      </Button>
    </form>
  );
}
