import type { ShopConfigOut } from '#lib/api/types';

export const FALLBACK_LOGO_URL = 'https://baltijoszvynas.lt/img/logo-1715070576.jpg';
export const FALLBACK_SHOP_NAME = 'Baltijos Žvynas';

export function shopLogoUrl(config: ShopConfigOut | null | undefined): string {
	return config?.logo_url || FALLBACK_LOGO_URL;
}

export function shopName(config: ShopConfigOut | null | undefined): string {
	return config?.name || config?.site_name || FALLBACK_SHOP_NAME;
}
