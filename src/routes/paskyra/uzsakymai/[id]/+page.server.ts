import { lh } from '#lib/i18n/instance';
import { getMeOrNull, getOrder } from '#lib/api/endpoints';
import { m } from '#lib/paraglide/messages';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const ctx = { fetch: event.fetch, request: event.request };
	const me = await getMeOrNull(ctx);
	if (!me) {
		throw redirect(
			303,
			lh(`/prisijungti?next=${encodeURIComponent(lh(`/paskyra/uzsakymai/${event.params.id}`))}`)
		);
	}
	const order = await getOrder(ctx, Number(event.params.id)).catch(() => null);
	if (!order) throw error(404, m.err_order_nf());
	return { order };
};
