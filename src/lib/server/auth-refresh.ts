import type { RequestEvent } from '@sveltejs/kit';
import { forwardHost } from '#lib/api/client';

const API_BASE = (process.env.API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
const SKIP_PATHS = new Set(['/api/v1/auth/refresh', '/api/v1/auth/logout']);

function isJwtExpiredOrSoon(token: string | undefined, skewSec = 60): boolean {
	if (!token) return true;
	const parts = token.split('.');
	if (parts.length !== 3) return true;
	try {
		const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
		if (typeof payload?.exp !== 'number') return true;
		return payload.exp <= Math.floor(Date.now() / 1000) + skewSec;
	} catch {
		return true;
	}
}

function extractCookieValue(setCookies: string[], name: string): string | null {
	for (const header of setCookies) {
		const [pair] = header.split(';');
		const eq = pair.indexOf('=');
		if (eq > 0 && pair.slice(0, eq).trim() === name) {
			return pair.slice(eq + 1).trim();
		}
	}
	return null;
}

function replaceCookie(cookieHeader: string, name: string, value: string): string {
	const pairs = cookieHeader
		.split(';')
		.map((part) => part.trim())
		.filter(Boolean);
	let replaced = false;
	const out = pairs.map((part) => {
		const eq = part.indexOf('=');
		if (eq > 0 && part.slice(0, eq).trim() === name) {
			replaced = true;
			return `${name}=${value}`;
		}
		return part;
	});
	if (!replaced) out.push(`${name}=${value}`);
	return out.join('; ');
}

function stripCookies(cookieHeader: string, names: Set<string>): string {
	return cookieHeader
		.split(';')
		.map((part) => part.trim())
		.filter((part) => {
			if (!part) return false;
			const eq = part.indexOf('=');
			return eq <= 0 || !names.has(part.slice(0, eq).trim());
		})
		.join('; ');
}

export async function ensureFreshAccessToken(
	event: RequestEvent
): Promise<{ request: Request; setCookies: string[] }> {
	if (SKIP_PATHS.has(event.url.pathname)) {
		return { request: event.request, setCookies: [] };
	}

	const refreshToken = event.cookies.get('refresh_token');
	const accessToken = event.cookies.get('access_token');
	if (!refreshToken || !isJwtExpiredOrSoon(accessToken)) {
		return { request: event.request, setCookies: [] };
	}

	const headers = new Headers({
		Accept: 'application/json',
		Cookie: `refresh_token=${refreshToken}`
	});
	forwardHost(event.request, headers);
	const proto =
		event.request.headers.get('x-forwarded-proto') ??
		new URL(event.request.url).protocol.replace(':', '');
	if (proto) headers.set('X-Forwarded-Proto', proto);

	try {
		const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
			method: 'POST',
			headers,
			signal: AbortSignal.timeout(4000)
		});

		if (res.status === 401) {
			const cleaned = stripCookies(
				event.request.headers.get('cookie') ?? '',
				new Set(['access_token', 'refresh_token'])
			);
			const nextHeaders = new Headers(event.request.headers);
			if (cleaned) nextHeaders.set('cookie', cleaned);
			else nextHeaders.delete('cookie');
			const secure = proto === 'https' ? '; Secure' : '';
			return {
				request: new Request(event.request, { headers: nextHeaders }),
				setCookies: [
					`access_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
					`refresh_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`
				]
			};
		}

		if (!res.ok) {
			return { request: event.request, setCookies: [] };
		}

		const setCookies = res.headers.getSetCookie?.() ?? [];
		const freshAccess = extractCookieValue(setCookies, 'access_token');
		if (!freshAccess) {
			return { request: event.request, setCookies };
		}

		const nextHeaders = new Headers(event.request.headers);
		nextHeaders.set(
			'cookie',
			replaceCookie(event.request.headers.get('cookie') ?? '', 'access_token', freshAccess)
		);
		return {
			request: new Request(event.request, { headers: nextHeaders }),
			setCookies
		};
	} catch {
		return { request: event.request, setCookies: [] };
	}
}
