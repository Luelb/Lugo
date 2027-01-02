import { createFileRoute } from '@tanstack/react-router';
import { verifyStripeSignature } from '@/lib/stripe-signature';
import type { CheckoutSession } from '@/lib/stripe.server';

// Stripe calls this after a payment. Only messages signed with STRIPE_WEBHOOK_SECRET are acted on.
export const Route = createFileRoute('/api/public/stripe-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env['STRIPE_WEBHOOK_SECRET'];
        // Not set up yet: Stripe keeps retrying for a few days, so nothing is lost meanwhile.
        if (!secret) return new Response('Webhook not configured', { status: 503 });
        const body = await request.text();
        if (!(await verifyStripeSignature(body, request.headers.get('stripe-signature'), secret))) {
          return new Response('Invalid signature', { status: 400 });
        }
        const event = JSON.parse(body) as { type: string; data: { object: CheckoutSession } };
        const { markOrderPaid, cancelExpiredSession } = await import('@/lib/orders.server');
        if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') await markOrderPaid(event.data.object);
        else if (event.type === 'checkout.session.expired') await cancelExpiredSession(event.data.object);
        return Response.json({ received: true });
      },
    },
  },
});
