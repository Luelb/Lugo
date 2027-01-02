import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { sessionIdSchema, startCheckoutSchema } from './orders';

/** Saves the order and returns the Stripe payment page to send the customer to. Prices come from the database. */
export const startCheckout = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => startCheckoutSchema.parse(input))
  .handler(async ({ data }) => {
    const { startCheckout: start, requestIsAdmin } = await import('./orders.server');
    const headers = getRequest()?.headers;
    return start(data, headers?.get('origin') ?? null, () => requestIsAdmin(headers?.get('authorization') ?? null));
  });

/** Used by the thank-you page: checks the payment with Stripe and returns the order summary. */
export const confirmOrder = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => sessionIdSchema.parse(input))
  .handler(async ({ data }) => {
    const { confirmFromReturn } = await import('./orders.server');
    return confirmFromReturn(data.session_id);
  });
