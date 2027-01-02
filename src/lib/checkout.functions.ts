import { createServerFn } from '@tanstack/react-start';
import { quoteInputSchema } from './checkout';

/** Prices the visitor's bag on the server. The browser only sends option ids and quantities. */
export const getCartQuote = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => quoteInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { buildQuote } = await import('./checkout.server');
    const quote = await buildQuote(data.items, data.discount_code);
    // The code's database id stays on the server.
    return { ...quote, discount: quote.discount && { code: quote.discount.code, cents: quote.discount.cents } };
  });
