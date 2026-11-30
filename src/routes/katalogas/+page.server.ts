import { EMPTY_FACETS, getProductFacets, getProducts, loadFacets } from '#lib/api/endpoints';
import { m } from '#lib/paraglide/messages';
import type { CatalogFacetsOut } from '#lib/api/types';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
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
		sort: sp.get('sort') ?? undefined,
		in_stock_only: sp.get('in_stock_only') === '1',
		page: Number(sp.get('page') ?? 1) || 1
	};

	// Facet'ų puslapyje nėra (sidebar'e — kategorijų medis): brangi
	// /catalog/products/facets užklausa čia visai nekviečiama.
	const facets: CatalogFacetsOut = {
		categories: [],
		brands: [],
		product_groups: [],
		features: [],
		option_types: []
	};
	const q = sp.get('q') ?? '';
	const filterParams = [
		'brand_slug',
		'group_code',
		'feature',
		'option',
		'range',
		'in_stock_only',
		'category_slug'
	];
	const nofollow = filterParams.some((k) => sp.has(k)) || !!q;
	const noindex = nofollow || filters.page > 1;
	// Paieška arba aktyvus filtras → filtrų sidebar'as (kitaip pasirinktas
	// filtras liktų nematomas ir jo nebūtų kaip nuimti).
	const filterMode = nofollow;
	// Filtrų režime — filtrai (gamintojas, kaina, kategorija), ne kategorijų medis.
	const [products, parent, searchFacets] = await Promise.all([
		getProducts(ctx, filters),
		event.parent(),
		filterMode ? loadFacets(event, getProductFacets(ctx, filters)) : null
	]);

	return {
		products,
		facets: filterMode ? (searchFacets?.facets ?? EMPTY_FACETS) : facets,
		params: Object.fromEntries(sp),
		// Paieškos puslapyje kategorijų kortelės nedaro prasmės — rodoma
		// tik prekės (chips'ai tik gryname katalogo vaizde).
		categoryChips: filterMode
			? []
			: (parent.categories ?? []).filter((c) => !c.parent_id),
		navTree: filterMode ? undefined : (parent.categories ?? []),
		allCategories: parent.categories ?? [],
		isSearch: filterMode,
		title: q ? m.list_search({ q }) : m.list_all(),
		noindex,
		nofollow,
		origin: event.url.origin,
		pathname: event.url.pathname
	};
};
