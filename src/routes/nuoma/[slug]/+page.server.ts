import { getRentalItem, getRentalSettings } from '#lib/api/rentals';
import { ApiError } from '#lib/api/client';
import { getMeOrNull } from '#lib/api/endpoints';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const ctx = { fetch: event.fetch, request: event.request };
	try {
		const [item, settings, me] = await Promise.all([
			getRentalItem(ctx, event.params.slug),
			getRentalSettings(ctx),
			getMeOrNull(ctx)
		]);
		return { item, settings, me, origin: event.url.origin };
	} catch (e) {
		if (e instanceof ApiError && e.status === 404) error(404, 'Not found');
		throw e;
	}
};
