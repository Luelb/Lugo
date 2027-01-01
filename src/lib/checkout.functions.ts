import { createServerFn } from '@tanstack/react-start';
import { quoteInputSchema } from './checkout';

/** Prices the visitor's bag on the server. The browser only sends option ids and quantities. */
export const getCartQuote = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => quoteInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { buildQuote } = await import('./checkout.server');
    return buildQuote(data.items, data.discount_code);
  });
