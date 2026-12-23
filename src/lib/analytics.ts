import type {
	CartItemOut,
	CartOut,
	FavoriteItemOut,
	FavoriteVariantOut,
	MoneyOut,
	OrderLineOut,
	OrderOut,
	ProductDetailOut,
	ProductListOut,
	VariantOut
} from '#lib/api/types';

export interface Ga4Item {
	item_id: string;
	item_name: string;
	item_brand?: string;
	item_category?: string;
	item_variant?: string;
	price?: number;
	discount?: number;
	quantity?: number;
	index?: number;
	item_list_name?: string;
	item_list_id?: string;
}

type AnalyticsWindow = Window & {
	dataLayer?: Record<string, unknown>[];
	fbq?: (...args: unknown[]) => void;
};

function roundMoney(v: number | string | null | undefined): number {
	const n = Number(v);
	return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function currencyOf(m: MoneyOut | null | undefined, fallback = 'EUR'): string {
	return (m?.currency || fallback || 'EUR').toUpperCase();
}

function discountAmount(price: MoneyOut | null | undefined, compareAt: MoneyOut | null | undefined): number | undefined {
	if (!price || !compareAt) return undefined;
	const diff = roundMoney(Number(compareAt.gross) - Number(price.gross));
	return diff > 0 ? diff : undefined;
}

function cleanItem(item: Ga4Item): Ga4Item {
	const out: Ga4Item = {
		item_id: item.item_id,
		item_name: item.item_name
	};
	if (item.item_brand) out.item_brand = item.item_brand;
	if (item.item_category) out.item_category = item.item_category;
	if (item.item_variant) out.item_variant = item.item_variant;
	if (item.price !== undefined) out.price = item.price;
	if (item.discount !== undefined && item.discount > 0) out.discount = item.discount;
	if (item.quantity !== undefined) out.quantity = item.quantity;
	if (item.index !== undefined) out.index = item.index;
	if (item.item_list_name) out.item_list_name = item.item_list_name;
	if (item.item_list_id) out.item_list_id = item.item_list_id;
	return out;
}

function pushDataLayer(payload: Record<string, unknown>, clearEcommerce = false): void {
	if (typeof window === 'undefined') return;
	const w = window as AnalyticsWindow;
	w.dataLayer = w.dataLayer || [];
	if (clearEcommerce) w.dataLayer.push({ ecommerce: null });
	w.dataLayer.push(payload);
}

function trackFbq(event: string, params: Record<string, unknown>): void {
	if (typeof window === 'undefined') return;
	const w = window as AnalyticsWindow;
	if (typeof w.fbq === 'function') {
		w.fbq('track', event, params);
	}
}

export function productListToGa4Item(
	p: ProductListOut,
	extra?: { index?: number; listName?: string; listId?: string; quantity?: number }
): Ga4Item {
	return cleanItem({
		item_id: p.sku || String(p.id),
		item_name: p.name,
		item_brand: p.brand?.name,
		item_category: p.category?.name,
		price: roundMoney(p.price?.gross),
		discount: discountAmount(p.price, p.compare_at_price),
		quantity: extra?.quantity,
		index: extra?.index,
		item_list_name: extra?.listName,
		item_list_id: extra?.listId
	});
}

export function productDetailToGa4Item(
	product: ProductDetailOut,
	variant: VariantOut | null | undefined,
	quantity = 1
): Ga4Item {
	const v = variant ?? product.variants?.[0] ?? null;
	const price = v?.price ?? null;
	const compareAt = v?.compare_at_price ?? null;
	const variantLabel =
		v?.options?.map((o) => o.option_value_label).filter(Boolean).join(' / ') ||
		(v?.name && v.name !== product.name ? v.name : undefined);
	return cleanItem({
		item_id: v?.sku || product.sku || String(product.id),
		item_name: product.name,
		item_brand: product.brand?.name,
		item_category: product.category?.name,
		item_variant: variantLabel,
		price: roundMoney(price?.gross),
		discount: discountAmount(price, compareAt),
		quantity
	});
}

export function cartItemToGa4Item(item: CartItemOut, quantityOverride?: number): Ga4Item {
	const variantLabel =
		item.options?.map((o) => o.option_value_label).filter(Boolean).join(' / ') ||
		(item.variant_name && item.variant_name !== item.name ? item.variant_name : undefined);
	return cleanItem({
		item_id: item.sku || String(item.variant_id),
		item_name: item.name,
		item_variant: variantLabel,
		price: roundMoney(item.unit_price?.gross),
		discount: discountAmount(item.unit_price, item.compare_at_price),
		quantity: quantityOverride ?? item.qty
	});
}

export function favoriteItemToGa4Item(
	item: FavoriteItemOut,
	quantity = 1,
	selectedVariant?: FavoriteVariantOut | null
): Ga4Item {
	const p = item.product;
	const v =
		selectedVariant ?? item.variants.find((x) => x.id === item.variant_id) ?? null;
	return cleanItem({
		item_id: v?.sku || p.sku || String(p.id),
		item_name: p.name,
		item_brand: p.brand?.name,
		item_category: p.category?.name,
		item_variant: v?.label || undefined,
		price: roundMoney(p.price?.gross),
		discount: discountAmount(p.price, p.compare_at_price),
		quantity
	});
}

function orderLineToGa4Item(line: OrderLineOut): Ga4Item {
	return cleanItem({
		item_id: line.sku || String(line.id),
		item_name: line.name,
		price: roundMoney(line.unit_price?.gross),
		quantity: line.qty
	});
}

export function trackViewItemList(
	products: ProductListOut[],
	listName: string,
	listId?: string
): void {
	if (!products.length) return;
	const currency = currencyOf(products[0].price);
	const items = products.map((p, index) =>
		productListToGa4Item(p, { index, listName, listId })
	);
	pushDataLayer(
		{
			event: 'view_item_list',
			ecommerce: {
				currency,
				item_list_name: listName,
				...(listId ? { item_list_id: listId } : {}),
				items
			}
		},
		true
	);
}

export function trackSelectItem(
	product: ProductListOut,
	extra?: { index?: number; listName?: string; listId?: string }
): void {
	const currency = currencyOf(product.price);
	const item = productListToGa4Item(product, extra);
	pushDataLayer(
		{
			event: 'select_item',
			ecommerce: {
				currency,
				...(extra?.listName ? { item_list_name: extra.listName } : {}),
				...(extra?.listId ? { item_list_id: extra.listId } : {}),
				items: [item]
			}
		},
		true
	);
}

export function trackSearch(searchTerm: string): void {
	const term = searchTerm.trim();
	if (!term) return;
	pushDataLayer({ event: 'search', search_term: term });
	trackFbq('Search', { search_string: term });
}

export function trackViewItem(
	product: ProductDetailOut,
	variant?: VariantOut | null
): void {
	const v = variant ?? product.variants?.[0] ?? null;
	const price = v?.price ?? null;
	const currency = currencyOf(price);
	const item = productDetailToGa4Item(product, v, 1);
	const value = roundMoney(price?.gross);
	pushDataLayer(
		{
			event: 'view_item',
			ecommerce: {
				currency,
				value,
				items: [item]
			}
		},
		true
	);
	trackFbq('ViewContent', {
		content_ids: [item.item_id],
		content_name: item.item_name,
		content_type: 'product',
		currency,
		value
	});
}

export function trackAddToCart(item: Ga4Item, currency: string): void {
	const cur = (currency || 'EUR').toUpperCase();
	const qty = item.quantity ?? 1;
	const value = roundMoney((item.price ?? 0) * qty);
	pushDataLayer(
		{
			event: 'add_to_cart',
			ecommerce: {
				currency: cur,
				value,
				items: [cleanItem({ ...item, quantity: qty })]
			}
		},
		true
	);
	trackFbq('AddToCart', {
		content_ids: [item.item_id],
		content_name: item.item_name,
		content_type: 'product',
		currency: cur,
		value
	});
}

export function trackRemoveFromCart(item: Ga4Item, currency: string): void {
	const cur = (currency || 'EUR').toUpperCase();
	const qty = item.quantity ?? 1;
	const value = roundMoney((item.price ?? 0) * qty);
	pushDataLayer(
		{
			event: 'remove_from_cart',
			ecommerce: {
				currency: cur,
				value,
				items: [cleanItem({ ...item, quantity: qty })]
			}
		},
		true
	);
}

export function trackAddToWishlist(item: Ga4Item, currency: string): void {
	const cur = (currency || 'EUR').toUpperCase();
	const value = roundMoney((item.price ?? 0) * (item.quantity ?? 1));
	pushDataLayer(
		{
			event: 'add_to_wishlist',
			ecommerce: {
				currency: cur,
				value,
				items: [cleanItem({ ...item, quantity: item.quantity ?? 1 })]
			}
		},
		true
	);
	trackFbq('AddToWishlist', {
		content_ids: [item.item_id],
		content_name: item.item_name,
		content_type: 'product',
		currency: cur,
		value
	});
}

export function trackViewCart(cart: CartOut | null | undefined): void {
	if (!cart?.items?.length) return;
	const currency = currencyOf(cart.items_total, cart.currency);
	const value = roundMoney(cart.items_total?.gross);
	const items = cart.items.map((i) => cartItemToGa4Item(i));
	pushDataLayer(
		{
			event: 'view_cart',
			ecommerce: {
				currency,
				value,
				items
			}
		},
		true
	);
}

export function trackBeginCheckout(
	cart: CartOut | null | undefined,
	coupon?: string | null
): void {
	if (!cart?.items?.length) return;
	const currency = currencyOf(cart.items_total, cart.currency);
	const value = roundMoney(cart.items_total?.gross);
	const items = cart.items.map((i) => cartItemToGa4Item(i));
	pushDataLayer(
		{
			event: 'begin_checkout',
			ecommerce: {
				currency,
				value,
				...(coupon ? { coupon } : {}),
				items
			}
		},
		true
	);
	trackFbq('InitiateCheckout', {
		content_ids: items.map((i) => i.item_id),
		num_items: items.reduce((s, i) => s + (i.quantity ?? 1), 0),
		currency,
		value
	});
}

export function trackAddShippingInfo(
	cart: CartOut | null | undefined,
	shippingTier: string,
	coupon?: string | null,
	totalOverride?: MoneyOut | null
): void {
	if (!cart?.items?.length || !shippingTier) return;
	const total = totalOverride ?? cart.items_total;
	const currency = currencyOf(total, cart.currency);
	const value = roundMoney(total?.gross);
	const items = cart.items.map((i) => cartItemToGa4Item(i));
	pushDataLayer(
		{
			event: 'add_shipping_info',
			ecommerce: {
				currency,
				value,
				shipping_tier: shippingTier,
				...(coupon ? { coupon } : {}),
				items
			}
		},
		true
	);
}

export function trackAddPaymentInfo(
	cart: CartOut | null | undefined,
	paymentType: string,
	coupon?: string | null,
	totalOverride?: MoneyOut | null
): void {
	if (!cart?.items?.length || !paymentType) return;
	const total = totalOverride ?? cart.items_total;
	const currency = currencyOf(total, cart.currency);
	const value = roundMoney(total?.gross);
	const items = cart.items.map((i) => cartItemToGa4Item(i));
	pushDataLayer(
		{
			event: 'add_payment_info',
			ecommerce: {
				currency,
				value,
				payment_type: paymentType,
				...(coupon ? { coupon } : {}),
				items
			}
		},
		true
	);
	trackFbq('AddPaymentInfo', {
		content_ids: items.map((i) => i.item_id),
		currency,
		value
	});
}

export function trackPurchase(order: OrderOut | null | undefined): void {
	if (!order || !order.id || typeof window === 'undefined') return;
	const key = `bz_tracked_purchase_${order.id}`;
	try {
		if (window.sessionStorage.getItem(key) === '1') return;
		window.sessionStorage.setItem(key, '1');
	} catch {
		// sessionStorage unavailable (private mode); proceed once
	}

	const currency = currencyOf(order.order_total, order.currency);
	const tax = roundMoney(order.order_total?.vat);
	const shipping = roundMoney(order.shipping_total?.gross);
	const value = Math.max(
		0,
		order.items_total?.net != null
			? roundMoney(Number(order.items_total.net) - Number(order.discount_total?.net ?? 0))
			: roundMoney(Number(order.order_total?.net ?? 0) - Number(order.shipping_total?.net ?? 0))
	);
	const items = (order.items ?? []).map(orderLineToGa4Item);

	pushDataLayer(
		{
			event: 'purchase',
			ecommerce: {
				transaction_id: String(order.id),
				currency,
				value,
				tax,
				shipping,
				items
			}
		},
		true
	);
	trackFbq('Purchase', {
		content_ids: items.map((i) => i.item_id),
		content_type: 'product',
		num_items: items.reduce((s, i) => s + (i.quantity ?? 1), 0),
		currency,
		value
	});
}
