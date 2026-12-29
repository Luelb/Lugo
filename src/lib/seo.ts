/** Search and link-preview tags for content routes. Every content route builds its head() from pageHead(). */
export const SITE_URL = 'https://lugocoffee.com';
export const SITE_NAME = 'Lugo Coffee';

const absolute = (path: string) => new URL(path, SITE_URL).href;

type ShareImage = { url: string; width: number; height: number; alt: string };

export function pageHead({ title, description, path, type = 'website', image, jsonLd = [] }: {
  title: string;
  description: string;
  path: string;
  type?: 'website' | 'article';
  image?: ShareImage;
  jsonLd?: Record<string, unknown>[];
}) {
  const url = absolute(path);
  const imageUrl = image ? absolute(image.url) : undefined;
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:type', content: type },
      { property: 'og:url', content: url },
      ...(image && imageUrl ? [
        { property: 'og:image', content: imageUrl },
        { property: 'og:image:width', content: String(image.width) },
        { property: 'og:image:height', content: String(image.height) },
        { property: 'og:image:alt', content: image.alt },
        { name: 'twitter:image', content: imageUrl },
        { name: 'twitter:image:alt', content: image.alt },
      ] : []),
      { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
    ],
    links: [{ rel: 'canonical', href: url }],
    scripts: jsonLd.map(data => ({ type: 'application/ld+json', children: JSON.stringify(data) })),
  };
}

/** Who publishes the site, for search engines. */
export const organizationLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: absolute('/favicon.svg'),
  email: 'support@lugocoffee.com',
  description: 'Ethiopian coffee named after Lugo, a place near the historic city of Harar.',
};

export const websiteLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  publisher: { '@id': `${SITE_URL}/#organization` },
  inLanguage: 'en',
};
