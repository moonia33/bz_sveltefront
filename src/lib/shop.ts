import type { ShopConfigOut } from '#lib/api/types';

export const FALLBACK_LOGO_URL = 'https://baltijoszvynas.lt/img/logo-1715070576.jpg';
export const FALLBACK_SHOP_NAME = 'Baltijos Žvynas';

export function shopLogoUrl(config: ShopConfigOut | null | undefined): string {
	return config?.logo_url || FALLBACK_LOGO_URL;
}

export function shopLogoDarkUrl(config: ShopConfigOut | null | undefined): string | null {
	return config?.logo_dark_url || null;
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

export function shopCountryLabel(code: string, locale = 'lt'): string {
	const cc = (code || '').trim().toUpperCase();
	if (!cc) return '';
	try {
		const name = new Intl.DisplayNames([locale], { type: 'region' }).of(cc);
		if (name && name !== cc) return `${name} (${cc})`;
	} catch {
		// fallback to ISO code
	}
	return cc;
}

export function postalCodePlaceholder(countryCode: string): string {
	const cc = (countryCode || '').trim().toUpperCase();
	if (cc === 'PL') return '00-001';
	if (cc === 'LV') return 'LV-1001';
	if (cc === 'LT') return 'LT-01100';
	return '';
}

export function validatePostalCode(countryCode: string, postalCode: string): string | null {
	const cc = (countryCode || '').trim().toUpperCase();
	const pc = (postalCode || '').trim();
	if (!pc) return null;
	if (cc === 'PL' && !/^(?:\d{2}-\d{3}|\d{5})$/.test(pc)) {
		return 'PL: 00-001';
	}
	if (cc === 'LT' && !/^(?:LT[-\s]?)?\d{5}$/i.test(pc)) {
		return 'LT: LT-01100';
	}
	if (cc === 'LV' && !/^(?:LV[-\s]?)?\d{4}$/i.test(pc)) {
		return 'LV: LV-1001';
	}
	return null;
}
