import { catalogSitemap, sitemapIndex, XML_HEADERS } from "#lib/server/sitemap";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async (event) => {
  const ctx = { fetch: event.fetch, request: event.request };
  const first = await catalogSitemap(ctx, "products").catch(() => ({
    pages: 1,
    items: [],
  }));
  const origin = event.url.origin;
  const files = [
    "sitemap-puslapiai.xml",
    "sitemap-kategorijos.xml",
    "sitemap-gamintojai.xml",
    ...Array.from(
      { length: first.pages },
      (_, i) => `sitemap-prekes-${i + 1}.xml`,
    ),
    "sitemap-info.xml",
    "sitemap-patarimai.xml",
  ];
  return new Response(sitemapIndex(files.map((f) => `${origin}/${f}`)), {
    headers: XML_HEADERS,
  });
};
