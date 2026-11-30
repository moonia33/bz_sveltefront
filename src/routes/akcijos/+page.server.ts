import { loadListing } from '#lib/server/listing';
import { m } from '#lib/paraglide/messages';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) =>
	loadListing(event, {
		fixed: { collection: 'sale' as const },
		defaultSort: 'discounted',
		title: m.list_sale(),
		description: m.list_sale_desc()
	});
