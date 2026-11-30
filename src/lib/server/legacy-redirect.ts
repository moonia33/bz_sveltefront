import type { RequestEvent } from '@sveltejs/kit';
import { apiFetch } from '#lib/api/client';
import { lh } from '#lib/i18n/instance';

interface LegacyRedirectOut {
	location: string;
	external: boolean;
	target_type: string;
}

// Seni PrestaShop URL: tik GET/HEAD, ne API/asset keliai, ribotas ilgis.
const SKIP = /^\/(?:api|_app|assets|favicon|robots\.txt|sitemap)/;

export async function legacyRedirect(event: RequestEvent): Promise<string | null> {
	const { request, url } = event;
	if (request.method !== 'GET' && request.method !== 'HEAD') return null;
	if (SKIP.test(url.pathname) || url.pathname.length > 500 || url.search.length > 500) return null;
	const params = new URLSearchParams({ path: url.pathname, query: url.search.replace(/^\?/, '') });
	try {
		const target = await apiFetch<LegacyRedirectOut>(
			{ fetch, request },
			`/catalog/legacy-redirect?${params}`
		);
		if (target.external) return /^https:\/\/[^/]+\//.test(target.location) ? target.location : null;
		if (!target.location.startsWith('/') || target.location.startsWith('//')) return null;
		return lh(target.location);
	} catch {
		return null;
	}
}
