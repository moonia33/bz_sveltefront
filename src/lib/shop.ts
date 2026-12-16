import type { ShopConfigOut } from '#lib/api/types';

export const FALLBACK_LOGO_URL = 'https://baltijoszvynas.lt/img/logo-1715070576.jpg';
export const FALLBACK_SHOP_NAME = 'Baltijos Žvynas';

export function shopLogoUrl(config: ShopConfigOut | null | undefined): string {
	return config?.logo_url || FALLBACK_LOGO_URL;
}

export function shopName(config: ShopConfigOut | null | undefined): string {
	return config?.name || config?.site_name || FALLBACK_SHOP_NAME;
}

const LOCALE_DEFAULT_COUNTRY: Record<string, string> = {
	lt: 'LT',
	lv: 'LV',
	pl: 'PL',
	en: 'LT'
};

export function shopDefaultCountry(
	config: ShopConfigOut | null | undefined,
	locale?: string
): string {
	const cc = config?.default_country_code?.trim().toUpperCase();
	if (cc && cc.length === 2) return cc;
	const loc = (locale || config?.default_language_code || 'lt').toLowerCase();
	return LOCALE_DEFAULT_COUNTRY[loc] ?? 'LT';
}

export function shopAllowsCountrySelection(
	config: ShopConfigOut | null | undefined,
	locale?: string
): boolean {
	if (typeof config?.allow_country_selection === 'boolean') return config.allow_country_selection;
	const loc = (locale || config?.default_language_code || 'lt').toLowerCase();
	return !['lt', 'lv', 'pl'].includes(loc);
}
