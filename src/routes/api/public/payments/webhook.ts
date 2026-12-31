import { createFileRoute } from "@tanstack/react-router";
import {
  type StripeEnv,
  createStripeClient,
  getConfiguredStripeEnvironment,
  verifyWebhook,
} from "@/lib/stripe.server";
import {
  fulfillOneTimePurchase,
  beginPaymentEvent,
  finishPaymentEvent,
  reconcilePaymentReview,
  getAuthenticatedCheckoutOffer,
  isGameCheckoutSession,
  isGameSubscription,
  isPurchaseDelivered,
  markPurchaseFailed,
  recordPendingPurchase,
  syncSubscription,
} from "@/lib/fulfillment.server";
import type Stripe from "stripe";
import { markGuestCheckoutFailed, markGuestCheckoutPaid } from "@/lib/guest-checkout.functions";
import { deliverClaimedGuestPurchase } from "@/lib/guest-checkout-delivery.server";
import { parseNonNegativeStoreInteger } from "@/lib/store-products.server";

type StripeSessionEvent = {
  id: string;
  payment_status?: string | null;
  metadata?: Record<string, string> | null;
};

type StripeSubscriptionEvent = {
  metadata?: Record<string, string> | null;
};

function guestCheckoutIntentId(session: StripeSessionEvent): string | null {
  const intentId = session.metadata?.["guestCheckoutIntentId"];
  return typeof intentId === "string" && intentId.length > 0 ? intentId : null;
}

/**
 * Guest sessions have no `userId` until the matching email authenticates on
 * the claim page. They must therefore be consumed before the account-based
 * webhook path, while delayed payments remain pending until Stripe marks them
 * paid in a later event.
 */
async function handleGuestCheckoutSession(
  session: StripeSessionEvent,
  env: StripeEnv,
): Promise<boolean> {
  const intentId = guestCheckoutIntentId(session);
  if (!intentId) return false;
  if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
    await markGuestCheckoutPaid(intentId, session.id, env);
    // Se a compra já foi vinculada a uma conta, entrega aqui pelo fluxo
    // verificado do webhook; sem vínculo, a entrega aguarda o claim.
    await deliverClaimedGuestPurchase(intentId, session.id, env);
  }
  return true;
}

/** A guest subscription is linked to a user only after the email claim. */
function isUnclaimedGuestSubscription(subscription: StripeSubscriptionEvent): boolean {
  return (
    Boolean(subscription.metadata?.["guestCheckoutIntentId"]) && !subscription.metadata?.["userId"]
  );
}

/**
 * A Stripe NÃO envia os itens comprados no corpo do evento: é preciso buscar a
 * sessão com `line_items` expandido. Sem isso o jogo não descobre qual pacote
 * foi pago e a entrega falha em silêncio.
 */
async function resolvePurchase(
  sessionId: string,
  expectedUserId: string,
  env: StripeEnv,
  request?: Request,
) {
  const stripe = createStripeClient(env, request);
  const full = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["line_items.data.price"],
  });
  if (full.livemode !== (env === "live") || full.metadata?.["userId"] !== expectedUserId) {
    throw new Error("Checkout session does not match the expected account or environment");
  }
  const lineItem = full.line_items?.data?.[0];
  if (
    full.mode !== "payment" ||
    full.currency !== "brl" ||
    full.line_items?.data.length !== 1 ||
    full.line_items.has_more ||
    lineItem?.quantity !== 1
  ) {
    throw new Error("Unexpected checkout commercial offer");
  }
  const price = lineItem?.price;
  const userId = full.metadata?.["userId"];
  if (!userId) throw new Error("Checkout has no account owner");
  const offer = await getAuthenticatedCheckoutOffer(userId, sessionId, env);
  if (
    price?.id !== offer.stripePriceId ||
    full.currency?.toUpperCase() !== offer.currency.toUpperCase() ||
    lineItem.amount_subtotal !== offer.snapshot.priceCents
  )
    throw new Error("Checkout does not match its registered offer");
  const productKey = offer.productKey;
  // Validate against the list price before Stripe discounts (sales/promo codes);
  // Stripe already verified the customer paid the discounted total.
  const amount =
    lineItem?.amount_subtotal ??
    full.amount_subtotal ??
    lineItem?.amount_total ??
    full.amount_total ??
    0;
  const paidAmount = parseNonNegativeStoreInteger(full.amount_total);
  if (paidAmount === null) {
    throw new Error("Checkout has no valid settled amount");
  }
  return { productKey, amount, paidAmount, snapshot: offer.snapshot, session: full };
}

async function fulfillSession(
  sessionId: string,
  userId: string,
  env: StripeEnv,
  request?: Request,
) {
  // Already delivered legacy sessions need no catalog reconstruction.
  if (await isPurchaseDelivered(userId, sessionId)) return;
  const { productKey, amount, paidAmount, session, snapshot } = await resolvePurchase(
    sessionId,
    userId,
    env,
    request,
  );
  if (
    session.metadata?.["userId"] !== userId ||
    !["paid", "no_payment_required"].includes(session.payment_status)
  )
    throw new Error("Checkout payment is not settled for this account");
  if (!productKey) {
    await markPurchaseFailed(sessionId, "Item da compra não identificado");
    throw new Error(`No product key on session ${sessionId}`);
  }
  await recordPendingPurchase(userId, productKey, sessionId, paidAmount);
  await fulfillOneTimePurchase(userId, productKey, sessionId, amount, snapshot, paidAmount);
}

/** Stripe event destinations may still use pre-Basil invoice snapshots. */
function getInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const legacy = invoice as Stripe.Invoice & { subscription?: string | { id: string } | null };
  const reference =
    invoice.parent?.type === "subscription_details"
      ? invoice.parent.subscription_details?.subscription
      : invoice.parent
        ? null
        : legacy.subscription;
  const id = typeof reference === "string" ? reference : reference?.id;
  if (!id && invoice.parent?.type === "subscription_details") {
    throw new Error("Subscription invoice has no subscription reference");
  }
  return id || null;
}

/**
 * The Stripe account also takes payments that are not the game's. Those are logged and
 * acknowledged, or Stripe repeats them for days. A payment the game did open but that
 * lost its owner still fails, so it is retried and noticed instead of dropped.
 */
async function acknowledgeForeignPayment(
  kind: "checkout session" | "subscription",
  id: string,
  belongsToGame: Promise<boolean>,
): Promise<void> {
  if (await belongsToGame) throw new Error(`No userId in ${kind} metadata`);
  console.warn(`Ignored a ${kind} that is not from the game:`, id);
}

function gameCheckout(session: StripeSessionEvent): Promise<boolean> {
  return session.metadata?.["productKey"]
    ? Promise.resolve(true)
    : isGameCheckoutSession(session.id);
}

async function reconcileSubscription(
  subscriptionId: string,
  env: StripeEnv,
  request?: Request,
): Promise<void> {
  const subscription = await createStripeClient(env, request).subscriptions.retrieve(
    subscriptionId,
  );
  // Until a guest claims the purchase there is no account wallet to update.
  if (isUnclaimedGuestSubscription(subscription)) return;
  if (!subscription.metadata["userId"]) {
    await acknowledgeForeignPayment(
      "subscription",
      subscription.id,
      isGameSubscription(subscription),
    );
    return;
  }
  await syncSubscription(subscription, env);
}

async function handleWebhook(event: Stripe.Event, env: StripeEnv, request?: Request) {
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      await reconcileSubscription(event.data.object.id, env, request);
      break;
    }
    case "checkout.session.completed": {
      const session = event.data.object;
      if (await handleGuestCheckoutSession(session, env)) {
        break;
      }
      const userId = session.metadata?.["userId"];
      if (!userId) {
        await acknowledgeForeignPayment("checkout session", session.id, gameCheckout(session));
        break;
      }
      if (session.mode !== "payment") {
        // Assinaturas são tratadas pelos eventos customer.subscription.*.
        break;
      }
      if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
        // Boleto/PIX com confirmação lenta: registra pendente e espera.
        const { productKey, paidAmount } = await resolvePurchase(session.id, userId, env, request);
        if (productKey) {
          await recordPendingPurchase(userId, productKey, session.id, paidAmount);
        }
        return;
      }
      await fulfillSession(session.id, userId, env, request);
      break;
    }
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      if (await handleGuestCheckoutSession(session, env)) {
        break;
      }
      const userId = session.metadata?.["userId"];
      if (!userId) {
        await acknowledgeForeignPayment("checkout session", session.id, gameCheckout(session));
        break;
      }
      if (session.mode === "payment") {
        await fulfillSession(session.id, userId, env, request);
      }
      break;
    }

    case "charge.refunded":
    case "payment_intent.payment_failed": {
      const object = event.data.object;
      const charge = event.type === "charge.refunded" ? (object as Stripe.Charge) : null;
      const paymentIntent = charge
        ? typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : charge.payment_intent?.id
        : object.id;
      if (!paymentIntent) throw new Error("Payment review has no payment intent");
      const sessions = await createStripeClient(env, request).checkout.sessions.list({
        payment_intent: paymentIntent,
        limit: 100,
      });
      // A checkout-bound intent must resolve from Stripe, never event metadata.
      // No sessions means a payment created outside this application's checkout.
      for (const session of sessions.data) {
        const intentId = guestCheckoutIntentId(session);
        if (event.type === "payment_intent.payment_failed" && intentId) {
          await markGuestCheckoutFailed(intentId, session.id, env);
        }
        await reconcilePaymentReview({
          eventId: event.id,
          reference: session.id,
          type: event.type,
          created: event.created,
          refundedAmountCents: charge?.amount_refunded ?? 0,
        });
      }
      if (sessions.has_more)
        throw new Error("Payment review needs additional checkout reconciliation");
      break;
    }
    case "checkout.session.async_payment_failed": {
      const session = event.data.object;
      const intentId = guestCheckoutIntentId(session);
      if (intentId) {
        await markGuestCheckoutFailed(intentId, session.id, env);
        break;
      }
      await markPurchaseFailed(session.id, "Pagamento não foi concluído");
      break;
    }

    case "invoice.paid": {
      // Recover missed or out-of-order subscription updates from the current
      // Stripe state; standalone invoices do not grant any game entitlement.
      const subscriptionId = getInvoiceSubscriptionId(event.data.object);
      if (subscriptionId) await reconcileSubscription(subscriptionId, env, request);
      break;
    }
    default:
      console.log("Unhandled webhook event:", event.type);
  }
}

/** Canonical raw-body Stripe signature handler; the alias delegates here. */
export async function handleStripeWebhookPost({
  request,
}: {
  request: Request;
}): Promise<Response> {
  const rawEnv = new URL(request.url).searchParams.get("env");
  let event: Stripe.Event;
  let env: StripeEnv;
  try {
    env = getConfiguredStripeEnvironment(request);
    // Lovable configures Stripe endpoints with ?env=sandbox or ?env=live.
    // Keep that URL contract, but bind it to the trusted deployment
    // setting before choosing a Stripe key or webhook secret.
    if (rawEnv !== env) {
      console.error("Webhook environment does not match this deployment:", rawEnv);
      return new Response("Webhook environment mismatch", { status: 400 });
    }
    event = await verifyWebhook(request, env);
  } catch (e) {
    console.error("Webhook verification failed:", e);
    return new Response("Webhook error", { status: 400 });
  }
  try {
    if (await beginPaymentEvent(event.id, event.type)) {
      await handleWebhook(event, env, request);
      await finishPaymentEvent(event.id, true);
    }
    return Response.json({ received: true });
  } catch (e) {
    console.error("Verified webhook processing failed:", e);
    try {
      await finishPaymentEvent(event.id, false);
    } catch (journalError) {
      console.error("Webhook retry journal failed:", journalError);
    }
    return new Response("Payment processing will be retried", {
      status: 503,
      headers: { "Retry-After": "30" },
    });
  }
}

/** Stable alias entry point; both URLs share raw body signature validation. */
export async function processStripeWebhook(request: Request): Promise<Response> {
  return handleStripeWebhookPost({ request });
}

/** A webhook is an authenticated POST endpoint, never a public HTML page. */
export function rejectNonPostStripeWebhook(): Response {
  return new Response(null, {
    status: 405,
    headers: { Allow: "POST", "Cache-Control": "no-store" },
  });
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: ({ request }) => processStripeWebhook(request),
      GET: rejectNonPostStripeWebhook,
      HEAD: rejectNonPostStripeWebhook,
    },
  },
});
