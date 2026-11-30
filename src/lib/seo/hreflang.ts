import { deLocalizeHref, localizeHref } from '#lib/paraglide/runtime';
import type { ShopLocaleOut } from '#lib/api/types';
import type { Locale } from '#lib/i18n/instance';

// Kalba → kanoninis (LT route) kelias, pvz. { lt: '/p/meskere', pl: '/p/wedka' }.
export type AltPaths = Record<string, string>;

export const OG_LOCALES: Record<string, string> = {
	lt: 'lt_LT',
	en: 'en_GB',
	pl: 'pl_PL',
	de: 'de_DE',
	lv: 'lv_LV',
	et: 'et_EE'
};

// Asmeniniai / transakciniai puslapiai – be kalbų alternatyvų.
const PRIVATE_PREFIXES = ['/uzsakymas', '/paskyra', '/krepselis', '/checkout', '/prisijungti', '/megstamos'];

export function slugPaths(
	prefix: string,
	alternates: { language_code: string; slug: string }[] | null | undefined
): AltPaths {
	// Be BE vertimų – jokių alternatyvų (ne „tas pats kelias“).
	if (!alternates?.length) return {};
	return Object.fromEntries(
		alternates.map((a) => [a.language_code, `${prefix}/${encodeURIComponent(a.slug)}`])
	);
}

// paths=null – visomis kalbomis tas pats puslapis (statiniai route'ai).
export function alternateUrls(
	locales: ShopLocaleOut[],
	paths: AltPaths | null,
	pathname: string,
	search = ''
): { language_code: string; href: string }[] {
	const same = paths ? '' : deLocalizeHref(pathname);
	if (same && PRIVATE_PREFIXES.some((x) => same === x || same.startsWith(`${x}/`))) return [];
	return locales.flatMap((l) => {
		const p = paths ? paths[l.language_code] : same;
		if (!p) return [];
		const localized = localizeHref(p, { locale: l.language_code as Locale });
		// Statiniuose puslapiuose query (?page, ?category) – kaip canonical.
		const qs = paths ? '' : search;
		return [{ language_code: l.language_code, href: new URL(localized + qs, l.url).href }];
	});
}
