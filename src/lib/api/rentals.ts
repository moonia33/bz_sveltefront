// Nuoma (tik parduotuvėse, kuriose BE įjungta nuoma; kitur BE grąžina 404).
import { apiFetch } from '#lib/api/client';

type Ctx = { fetch: typeof fetch; request?: Request };

export interface RentalImage {
	url: string;
	alt: string;
}
export interface RentalSettings {
	open_time: string;
	close_time: string;
	working_weekdays: number[];
	slot_minutes: number;
	min_lead_minutes: number;
	max_advance_days: number;
	pickup_address: string;
	timezone: string;
}
export interface RentalItemCard {
	id: number;
	slug: string;
	name: string;
	short_description: string;
	image: RentalImage | null;
	from_price_gross: string | null;
	deposit_gross: string;
	currency: string;
}
export interface RentalItem extends RentalItemCard {
	description: string;
	specs: { name: string; value: string }[];
	images: RentalImage[];
	prices: { days: number; price_gross: string }[];
	extra_day_gross: string | null;
	min_days: number;
	max_days: number;
	seo_title: string;
	seo_description: string;
	product_slug: string | null;
}
export interface RentalAvailability {
	date_from: string;
	date_to: string;
	units: number;
	closed_dates: string[];
	busy: { start: string; end: string }[];
}
export interface RentalQuote {
	available: boolean;
	days: number;
	price_gross: string;
	min_prepay_gross: string;
	deposit_gross: string;
	pickup_at: string;
	return_at: string;
}
export interface RentalConsent {
	kind: string;
	name: string;
	document_version: string;
	url: string;
}

export const getRentalSettings = (ctx: Ctx) => apiFetch<RentalSettings>(ctx, '/rentals/settings');
export const getRentalItems = (ctx: Ctx) => apiFetch<RentalItemCard[]>(ctx, '/rentals/items');
export const getRentalItem = (ctx: Ctx, slug: string) =>
	apiFetch<RentalItem>(ctx, `/rentals/items/${encodeURIComponent(slug)}`);

/** Naršyklės pusės užklausa per /api/v1 proxy (HttpOnly cookies). */
export async function rentalApi<T>(path: string, body?: unknown): Promise<T> {
	const res = await fetch(`/api/v1/rentals${path}`, {
		method: body === undefined ? 'GET' : 'POST',
		credentials: 'include',
		headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const d = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(typeof d?.detail === 'string' ? d.detail : `Klaida (${res.status})`);
	return d as T;
}

export function money(value: string | number | null | undefined): string {
	return `${Number(value || 0).toFixed(2).replace('.', ',')} €`;
}
