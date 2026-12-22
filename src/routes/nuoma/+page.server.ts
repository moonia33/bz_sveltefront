import { getRentalItems, getRentalSettings } from '#lib/api/rentals';
import { ApiError } from '#lib/api/client';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const ctx = { fetch: event.fetch, request: event.request };
	try {
		const [items, settings] = await Promise.all([getRentalItems(ctx), getRentalSettings(ctx)]);
		return { items, settings, origin: event.url.origin };
	} catch (e) {
		if (e instanceof ApiError && e.status === 404) error(404, 'Not found');
		throw e;
	}
};
