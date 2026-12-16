import { instanceLocale } from '#lib/i18n/instance';
import type { MoneyOut } from './api/types';

const formatters = new Map<string, Intl.NumberFormat>();

export function formatAmount(amount: number | string, currency = 'EUR'): string {
	const cur = (currency || 'EUR').toUpperCase();
	const locale = instanceLocale();
	const key = `${locale}:${cur}`;
	let f = formatters.get(key);
	if (!f) {
		f = new Intl.NumberFormat(locale, { style: 'currency', currency: cur });
		formatters.set(key, f);
	}
	return f.format(Number(amount));
}

export function formatMoney(m: MoneyOut | null | undefined): string {
	if (!m) return '';
	return formatAmount(m.gross, m.currency || 'EUR');
}
