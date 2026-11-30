import { apiFetch } from '#lib/api/client';
import { instanceLocale } from '#lib/i18n/instance';
import { localizeHref } from '#lib/paraglide/runtime';

type Ctx = Parameters<typeof apiFetch>[0];

export type SitemapUrl = { loc: string; lastmod?: string | null };

type CatalogPage = {
	pages: number;
	items: { slug: string; updated_at?: string | null }[];
};

const esc = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const lastmod = (v?: string | null) => (v ? `<lastmod>${esc(v)}</lastmod>` : '');

export const XML_HEADERS = {
	'content-type': 'application/xml; charset=utf-8',
	'cache-control': 'public, max-age=3600'
};

export function urlset(urls: SitemapUrl[]): string {
	return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${esc(u.loc)}</loc>${lastmod(u.lastmod)}</url>`).join('\n')}
</urlset>`;
}

export function sitemapIndex(locs: string[]): string {
	return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${locs.map((l) => `<sitemap><loc>${esc(l)}</loc></sitemap>`).join('\n')}
</sitemapindex>`;
}

// Indeksuojami statiniai sąrašų puslapiai (LT keliai; ne-LT instance – per alias).
export const STATIC_PATHS = [
	'/',
	'/katalogas',
	'/kategorijos',
	'/gamintojai',
	'/naujienos',
	'/akcijos',
	'/ispardavimas',
	'/kolekcijos',
	'/veiklos',
	'/parduotuves',
	'/patarimai'
];

export const SECTION_PREFIX = {
	kategorijos: '/k/',
	gamintojai: '/g/'
} as const;

export const localPath = (path: string) => localizeHref(path);

export function catalogSitemap(
	ctx: Ctx,
	kind: 'products' | 'categories' | 'brands',
	page = 1
): Promise<CatalogPage> {
	return apiFetch<CatalogPage>(
		ctx,
		`/catalog/sitemap/${kind}?page=${page}&language_code=${instanceLocale()}`
	);
}

export function cmsSitemap(ctx: Ctx) {
	return apiFetch<{ slug: string; updated_at: string }[]>(
		ctx,
		`/cms/sitemap/pages?language_code=${instanceLocale()}`
	);
}
