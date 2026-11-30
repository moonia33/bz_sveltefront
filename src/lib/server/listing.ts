import { EMPTY_FACETS, getProductFacets, getProducts, loadFacets } from '#lib/api/endpoints';

type Filters = Parameters<typeof getProducts>[1];
type ListingEvent = {
	fetch: typeof fetch;
	request: Request;
	url: URL;
	isDataRequest: boolean;
};

const FILTER_KEYS = ['category_slug', 'brand_slug', 'group_code', 'feature', 'option', 'range', 'in_stock_only'];

// Bendras prekių sąrašų (akcijos, išpardavimas, naujos prekės) load'as:
// `fixed` – path'o filtras (collection/channel), likę – iš query.
export async function loadListing(
	event: ListingEvent,
	opts: { fixed: Partial<Filters>; defaultSort?: string; title: string; description: string }
) {
	const ctx = { fetch: event.fetch, request: event.request };
	const sp = event.url.searchParams;
	const filters = {
		q: sp.get('q') ?? undefined,
		category_slug: sp.get('category_slug') ?? undefined,
		brand_slug: sp.get('brand_slug') ?? undefined,
		group_code: sp.get('group_code') ?? undefined,
		feature: sp.get('feature') ?? undefined,
		option: sp.get('option') ?? undefined,
		range: sp.get('range') ?? undefined,
		sort: sp.get('sort') ?? opts.defaultSort,
		in_stock_only: sp.get('in_stock_only') === '1',
		...opts.fixed,
		page: Number(sp.get('page') ?? 1) || 1
	} as Filters;

	const [products, { facets }] = await Promise.all([
		getProducts(ctx, filters),
		loadFacets(event, getProductFacets(ctx, filters))
	]);

	const nofollow = FILTER_KEYS.some((k) => sp.has(k)) || !!sp.get('q');
	return {
		products,
		facets: facets ?? EMPTY_FACETS,
		params: Object.fromEntries(sp),
		title: opts.title,
		description: opts.description,
		noindex: nofollow || (filters.page ?? 1) > 1,
		nofollow,
		origin: event.url.origin,
		pathname: event.url.pathname
	};
}
