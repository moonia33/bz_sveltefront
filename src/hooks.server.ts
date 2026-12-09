import * as Sentry from '@sentry/sveltekit';
import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { instanceLocale } from '#lib/i18n/instance';
import { ensureFreshAccessToken } from '#lib/server/auth-refresh';
import { legacyRedirect } from '#lib/server/legacy-redirect';
import { paraglideMiddleware } from '#lib/paraglide/server';
import { getTextDirection } from '#lib/paraglide/runtime';

const appHandle: Handle = async ({ event, resolve }) => {
	const theme = event.cookies.get('theme') === 'dark' ? 'dark' : '';
	// Middleware locale param ateina iš strategy grandinės — mums svarbiau
	// yra instance env (viena kalba per deploy), tiek %lang% tiek m.*()
	// resolve'inami per overwriteGetLocale → instanceLocale().
	const locale = instanceLocale();
	const refreshed = await ensureFreshAccessToken(event);
	const response = await paraglideMiddleware(refreshed.request, ({ request }) =>
		resolve(
			{ ...event, request },
			{
				transformPageChunk: ({ html }) =>
					html
						.replace('%theme%', theme)
						.replace('%lang%', locale)
						.replace('%dir%', getTextDirection(locale))
			}
		)
	);
	if (response.status === 404) {
		const location = await legacyRedirect(event);
		if (location) {
			const redirectHeaders = new Headers({ location, 'cache-control': 'public, max-age=86400' });
			for (const sc of refreshed.setCookies) redirectHeaders.append('set-cookie', sc);
			return new Response(null, {
				status: 301,
				headers: redirectHeaders
			});
		}
	}
	for (const sc of refreshed.setCookies) {
		response.headers.append('set-cookie', sc);
	}
	if (process.env.ROBOTS_DISALLOW_ALL === '1') {
		response.headers.set('x-robots-tag', 'noindex, nofollow');
	}
	return response;
};

export const handle = sequence(Sentry.sentryHandle(), appHandle);
export const handleError = Sentry.handleErrorWithSentry();
