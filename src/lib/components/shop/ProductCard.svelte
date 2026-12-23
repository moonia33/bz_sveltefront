<script lang="ts">
	import ProductBadges from './ProductBadges.svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { Heart } from '@lucide/svelte';
	import { formatMoney } from '#lib/money';
	import { shopLogoUrl } from '#lib/shop';
	import { lh } from '#lib/i18n/instance';
	import type { ProductListOut, ShopConfigOut } from '#lib/api/types';
	import { m } from '#lib/paraglide/messages';
	import { productListToGa4Item, trackAddToWishlist, trackSelectItem } from '#lib/analytics';

	let {
		product,
		priority = false,
		lcp = false,
		index,
		listName,
		listId
	}: {
		product: ProductListOut;
		priority?: boolean;
		lcp?: boolean;
		index?: number;
		listName?: string;
		listId?: string;
	} = $props();

	const img = $derived(product.images?.[0]);
	const href = $derived(lh(`/p/${product.slug}`));
	const logoUrl = $derived(
		shopLogoUrl(page.data.shopConfig as ShopConfigOut | undefined)
	);
	const srcset = (s?: { url: string; width: number }[]) =>
		s?.map((i) => `${i.url} ${i.width}w`).join(', ') ?? '';

	// Heart būsena iš layout'o (serveris nuskaito /favorites/ids).
	const isFav = $derived(
		((page.data.favorite_product_ids as number[] | undefined) ?? []).includes(product.id)
	);
	let favBusy = $state(false);

	async function toggleFav() {
		if (favBusy) return;
		favBusy = true;
		try {
			const res = await fetch(
				isFav
					? `/api/v1/checkout/favorites/product/${product.id}`
					: '/api/v1/checkout/favorites',
				{
					method: isFav ? 'DELETE' : 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: isFav ? undefined : JSON.stringify({ product_id: product.id })
				}
			);
			if (res.ok) {
				if (!isFav) {
					trackAddToWishlist(
						productListToGa4Item(product, { index, listName, listId, quantity: 1 }),
						product.price?.currency || 'EUR'
					);
				}
				await invalidateAll();
			}
		} finally {
			favBusy = false;
		}
	}
</script>

<div
	class="group relative flex h-full flex-col overflow-hidden rounded-xl border border-card-line bg-card transition-all duration-200 hover:border-line-3 hover:shadow-xs"
>
	<div
		class="relative aspect-square w-full overflow-hidden border-b border-line-1 bg-surface/70 p-3 sm:p-4 dark:bg-white/95"
	>
		{#if img}
			<picture class="block size-full">
				{#if img.avif_srcset?.length}<source srcset={srcset(img.avif_srcset)} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" type="image/avif" />{:else if img.avif_url}<source srcset={img.avif_url} type="image/avif" />{/if}
				{#if img.webp_srcset?.length}<source srcset={srcset(img.webp_srcset)} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" type="image/webp" />{:else if img.webp_url}<source srcset={img.webp_url} type="image/webp" />{/if}
				<img
					src={img.url}
					alt={img.alt_text || product.name}
					width="560"
					height="560"
					decoding="async"
					loading={priority ? 'eager' : 'lazy'}
					fetchpriority={lcp ? 'high' : 'auto'}
					class="size-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.03] dark:mix-blend-normal"
				/>
			</picture>
		{:else}
			<div class="flex size-full items-center justify-center p-4">
				<img
					src={logoUrl}
					alt={product.name}
					width="240"
					height="120"
					loading="lazy"
					decoding="async"
					class="max-h-full max-w-full object-contain opacity-75"
				/>
			</div>
		{/if}

		<!-- Mėgstamų toggle (produkto lygmuo — default variantas sprendžiamas BE) -->
		<div class="absolute top-2 inset-e-2 z-10">
			<button
				type="button"
				onclick={toggleFav}
				disabled={favBusy}
				aria-pressed={isFav}
				title={isFav ? m.fav_remove() : m.fav_add()}
				class="flex size-9 items-center justify-center rounded-full border border-layer-line/70 bg-layer/90 text-layer-foreground shadow-2xs backdrop-blur-xs transition-colors hover:bg-layer-hover disabled:pointer-events-none disabled:opacity-50"
			>
				<Heart class="shrink-0 size-4 {isFav ? 'fill-current text-destructive' : ''}" />
				<span class="sr-only">{m.nav_favorites()}</span>
			</button>
		</div>

		{#if product.has_video}
			<div class="pointer-events-none absolute bottom-2 start-2" title="Video">
				<span
					class="inline-flex size-7 items-center justify-center rounded-full bg-neutral-900/80 text-white shadow-xs backdrop-blur-xs"
				>
					<svg class="size-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
						<path d="M8 5.5v13l11-6.5z" />
					</svg>
					<span class="sr-only">Video</span>
				</span>
			</div>
		{/if}

		{#if product.discount_percent || product.labels?.length || product.badges?.length}
			<div class="pointer-events-none absolute top-2 inset-s-2">
				<div class="flex flex-col items-start gap-y-1">
					<ProductBadges badges={product.badges} />
					{#if product.labels?.includes('new') && !product.badges?.length}
						<p>
							<span
								class="inline-flex items-center gap-x-1.5 rounded-full bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-800 dark:bg-primary-600 dark:text-white"
							>
								{m.badge_new()}
							</span>
						</p>
					{/if}
					{#if product.discount_percent}
						<p>
							<span
								class="rounded-full bg-layer/95 px-2 py-0.5 text-xs font-medium text-destructive shadow-2xs backdrop-blur-xs"
							>
								-{product.discount_percent}%
							</span>
						</p>
					{/if}
				</div>
			</div>
		{/if}
	</div>

	<div class="flex flex-1 flex-col p-3 sm:p-3.5">
		{#if product.brand}
			<p class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
				{product.brand.name}
			</p>
		{/if}
		<a
			{href}
			onclick={() => trackSelectItem(product, { index, listName, listId })}
			class="mt-0.5 block text-sm font-medium leading-snug text-foreground line-clamp-2 after:absolute after:inset-0 after:z-[1] group-hover:text-primary-hover"
			>{product.name}</a
		>
		{#if product.category}
			<p class="mt-1 text-xs text-muted-foreground-1 line-clamp-1">{product.category.name}</p>
		{/if}

		<p class="mt-auto pt-2.5 text-sm">
			{#if product.compare_at_price}
				<span class="me-1.5 text-xs text-muted-foreground-1">
					<s>{formatMoney(product.compare_at_price)}</s>
				</span>
				<span class="font-semibold text-destructive">
					{product.price_to ? m.ui_price_from({ price: formatMoney(product.price) }) : formatMoney(product.price)}
				</span>
			{:else}
				<span class="font-semibold text-foreground">
					{product.price_to ? m.ui_price_from({ price: formatMoney(product.price) }) : formatMoney(product.price)}
				</span>
			{/if}
		</p>
	</div>
</div>
