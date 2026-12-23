import { getActivity, getProductFacets, getProducts, loadFacets } from '#lib/api/endpoints';
import { lh } from '#lib/i18n/instance';
import { m } from '#lib/paraglide/messages';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const ctx = { fetch: event.fetch, request: event.request };
	const code = event.params.code;
	const sp = event.url.searchParams;

	const activity = await getActivity(ctx, code).catch(() => null);
	if (!activity || !activity.visible) throw error(404, 'Veikla nerasta');
	if (activity.redirect_to_slug) {
		throw redirect(301, lh(`/veiklos/${encodeURIComponent(activity.redirect_to_slug)}`) + event.url.search);
	}

	const filters = {
		q: sp.get('q') ?? undefined,
		activity: activity.code,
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

	const [products, { facets }, parent] = await Promise.all([
		getProducts(ctx, filters).catch(() => null),
		loadFacets(event, getProductFacets(ctx, filters)),
		event.parent()
	]);
	if (!products || !facets) throw error(502, m.err_catalog());

	const nofollow = ['q', 'category_slug', 'brand_slug', 'group_code', 'feature', 'option', 'range', 'in_stock_only'].some(
		(k) => sp.has(k)
	);
	return {
		activity,
		products,
		facets,
		params: Object.fromEntries(sp),
		allCategories: parent.categories ?? [],
		noindex: nofollow || filters.page > 1,
		nofollow,
		origin: event.url.origin,
		pathname: event.url.pathname
	};
};
