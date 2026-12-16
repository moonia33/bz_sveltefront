import { lh } from '#lib/i18n/instance';
import { getMeOrNull, getReturn } from '#lib/api/endpoints';
import { m } from '#lib/paraglide/messages';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const ctx = { fetch: event.fetch, request: event.request };
	const me = await getMeOrNull(ctx);
	if (!me) {
		throw redirect(
			303,
			lh(`/prisijungti?next=${encodeURIComponent(lh(`/paskyra/grazinimai/${event.params.id}`))}`)
		);
	}
	const ret = await getReturn(ctx, Number(event.params.id)).catch(() => null);
	if (!ret) throw error(404, m.err_return_nf());
	return { ret };
};
