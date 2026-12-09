import {
  fulfillOneTimePurchase,
  recordPendingPurchase,
  syncSubscriptionForUser,
} from "@/lib/fulfillment.server";
import { type StripeEnv, createStripeClient } from "@/lib/stripe.server";
import {
  getStoreServiceSupabase,
  parseNonNegativeStoreInteger,
  parseStoreProductContents,
} from "@/lib/store-products.server";

interface ClaimedIntentRow {
  id: string;
  product_key: string;
  environment: string;
  state: string;
  amount_cents: number;
  currency: string;
  contents_snapshot: unknown;
  stripe_price_id: string | null;
  stripe_session_id: string | null;
  claimed_by_user_id: string | null;
}

/**
 * Entrega de compra visitante seguindo o fluxo verificado de evento de
 * pagamento: só executa para intenções já vinculadas a uma conta (claimed) e
 * reconfirma a sessão diretamente na Stripe antes de creditar qualquer item.
 * Chamada pelo webhook assinado e, após o vínculo da conta, pelo fluxo de
 * retorno — nunca credita nada sem a confirmação de pagamento da Stripe.
 */
export async function deliverClaimedGuestPurchase(
  intentId: string,
  sessionId: string,
  environment: StripeEnv,
): Promise<"delivered" | "pending"> {
  const db = getStoreServiceSupabase();
  const { data, error } = await db
    .from("guest_checkout_intents")
    .select(
      "id, product_key, environment, state, amount_cents, currency, contents_snapshot, stripe_price_id, stripe_session_id, claimed_by_user_id",
    )
    .eq("id", intentId)
    .maybeSingle();
  if (error) throw new Error(`Não foi possível consultar a compra: ${error.message}`);
  const intent = (data as ClaimedIntentRow | null) ?? null;
  if (!intent || intent.environment !== environment || intent.stripe_session_id !== sessionId) {
    throw new Error("A sessão não corresponde à compra visitante.");
  }
  // Sem conta vinculada ainda não há carteira para creditar; o webhook tenta
  // de novo quando o vínculo acontecer.
  if (intent.state !== "claimed" || !intent.claimed_by_user_id) return "pending";
  const userId = intent.claimed_by_user_id;

  const stripe = createStripeClient(environment);
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["line_items.data.price", "subscription"],
  });
  if (
    session.id !== sessionId ||
    session.livemode !== (environment === "live") ||
    session.metadata?.["guestCheckoutIntentId"] !== intent.id ||
    session.metadata?.["productKey"] !== intent.product_key
  ) {
    throw new Error("A sessão não corresponde à compra visitante.");
  }
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
    return "pending";
  }

  const lineItems = session.line_items;
  const lineItem = lineItems?.data[0];
  const listAmount = lineItem?.amount_subtotal;
  const snapshotContents = parseStoreProductContents(intent.contents_snapshot);
  if (
    !intent.stripe_price_id ||
    !snapshotContents ||
    lineItems?.data.length !== 1 ||
    lineItems.has_more ||
    lineItem?.quantity !== 1 ||
    lineItem?.price?.id !== intent.stripe_price_id ||
    listAmount !== intent.amount_cents ||
    session.currency?.toUpperCase() !== intent.currency ||
    lineItem.price.currency.toUpperCase() !== intent.currency
  ) {
    throw new Error("O valor do pagamento não confere com a compra registrada.");
  }

  if (session.mode === "payment") {
    // Use the subtotal to validate the offer and the settled total for the receipt.
    const paidAmount = parseNonNegativeStoreInteger(session.amount_total);
    if (paidAmount === null) throw new Error("O total do pagamento é inválido.");
    await recordPendingPurchase(userId, intent.product_key, session.id, paidAmount);
    await fulfillOneTimePurchase(
      userId,
      intent.product_key,
      session.id,
      listAmount,
      { priceCents: intent.amount_cents, contents: snapshotContents },
      paidAmount,
    );
    return "delivered";
  }

  const subscriptionId =
    typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  if (!subscriptionId) return "pending";
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  await stripe.subscriptions.update(subscription.id, {
    metadata: {
      ...subscription.metadata,
      userId,
      guestCheckoutIntentId: intent.id,
    },
  });
  await syncSubscriptionForUser(subscription, userId, environment);
  return "delivered";
}
