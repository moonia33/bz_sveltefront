import { apiFetchRaw, forwardCookies } from '#lib/api/client';
import { m } from '#lib/paraglide/messages';
import { getFavorites } from '#lib/api/endpoints';
import type { CartOut } from '#lib/api/types';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const ctx = { fetch: event.fetch, request: event.request };
	const favorites = await getFavorites(ctx).catch(() => ({
		items: [],
		variant_ids: [],
		count: 0
	}));
	return { favorites };
};

export const actions: Actions = {
	// Mėgstama → tiesiai į krepšelį (pasirinktu variantu iš select'o).
	cart_add: async (event) => {
		const ctx = { fetch: event.fetch, request: event.request };
		const form = await event.request.formData();
		const variantId = Number(form.get('variant_id'));
		const qty = Math.max(1, Number(form.get('qty') ?? 1) || 1);
		if (!variantId) return fail(400, { error: m.err_pick_variant() });

		const res = await apiFetchRaw(ctx, '/checkout/cart/items', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ variant_id: variantId, qty })
		});
		forwardCookies(res, event.cookies);
		if (!res.ok) {
			const detail = await res.json().catch(() => null);
			return fail(res.status, {
				error: detail?.detail ?? m.err_add_cart()
			});
		}
		const updatedCart = (await res.json().catch(() => null)) as CartOut | null;
		const matches = (updatedCart?.items ?? []).filter((i) => i.variant_id === variantId);
		const addedItem =
			matches.sort(
				(a, b) => Number(a.unit_price?.gross ?? 0) - Number(b.unit_price?.gross ?? 0)
			)[0] ?? null;
		return { added: true, addedItem };
	},

	fav_remove: async (event) => {
		const ctx = { fetch: event.fetch, request: event.request };
		const form = await event.request.formData();
		const variantId = Number(form.get('variant_id'));
		if (!variantId) return fail(400, { error: m.err_missing_variant() });

		const res = await apiFetchRaw(
			ctx,
			`/checkout/favorites/${variantId}`,
			{ method: 'DELETE' }
		);
		forwardCookies(res, event.cookies);
		if (!res.ok) {
			return fail(res.status, { error: m.err_remove() });
		}
		return { removed: true };
	}
};
