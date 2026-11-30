import { loadListing } from '#lib/server/listing';
import { m } from '#lib/paraglide/messages';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) =>
	loadListing(event, {
		fixed: { collection: 'new' as const },
		defaultSort: '-created',
		title: m.list_new(),
		description: m.list_new_desc()
	});
