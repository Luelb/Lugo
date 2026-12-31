import { createServerFn } from '@tanstack/react-start';
import { wholesaleSchema } from './wholesale';

export const submitWholesale = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => wholesaleSchema.parse(input))
  .handler(async ({ data }) => {
    const { saveWholesale } = await import('./wholesale.server');
    return saveWholesale(data);
  });
