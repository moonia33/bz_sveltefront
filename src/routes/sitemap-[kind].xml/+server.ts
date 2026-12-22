import { error } from '@sveltejs/kit';
import {
	catalogSitemap,
	cmsSitemap,
	localPath,
	SECTION_PREFIX,
	STATIC_PATHS,
	urlset,
	XML_HEADERS,
	type SitemapUrl
} from '#lib/server/sitemap';
import { getRentalItems } from '#lib/api/rentals';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const ctx = { fetch: event.fetch, request: event.request };
	const origin = event.url.origin;
	const kind = event.params.kind;
	const abs = (path: string) => origin + localPath(path);
	let urls: SitemapUrl[];

	const productPage = /^prekes-(\d+)$/.exec(kind);
	if (productPage) {
		const page = Number(productPage[1]);
		if (!page) throw error(404);
		const res = await catalogSitemap(ctx, 'products', page).catch(() => {
			throw error(404);
		});
		urls = res.items.map((i) => ({
			loc: abs(`/p/${encodeURIComponent(i.slug)}`),
			lastmod: i.updated_at
		}));
	} else if (kind === 'kategorijos' || kind === 'gamintojai') {
		const res = await catalogSitemap(ctx, kind === 'kategorijos' ? 'categories' : 'brands').catch(
			() => {
				throw error(503);
			}
		);
		urls = res.items.map((i) => ({
			loc: abs(SECTION_PREFIX[kind] + encodeURIComponent(i.slug))
		}));
	} else if (kind === 'info') {
		const pages = await cmsSitemap(ctx).catch(() => {
			throw error(503);
		});
		urls = pages.map((p) => ({
			loc: abs(`/info/${encodeURIComponent(p.slug)}`),
			lastmod: p.updated_at
		}));
	} else if (kind === 'puslapiai') {
		urls = STATIC_PATHS.map((p) => ({ loc: abs(p) }));
		// Nuoma – tik parduotuvėse, kuriose ji įjungta (kitur BE 404).
		const rentals = await getRentalItems(ctx).catch(() => null);
		if (rentals) {
			urls.push({ loc: abs('/nuoma') }, ...rentals.map((r) => ({ loc: abs(`/nuoma/${encodeURIComponent(r.slug)}`) })));
		}
	} else {
		throw error(404);
	}
	return new Response(urlset(urls), { headers: XML_HEADERS });
};
