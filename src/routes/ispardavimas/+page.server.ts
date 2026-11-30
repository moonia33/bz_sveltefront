import { loadListing } from '#lib/server/listing';
import { m } from '#lib/paraglide/messages';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) =>
	loadListing(event, {
		fixed: { channel: 'outlet' as const },
		defaultSort: 'discounted',
		title: m.list_outlet(),
		description: m.list_outlet_desc()
	});
