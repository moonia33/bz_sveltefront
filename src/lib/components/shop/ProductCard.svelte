<script lang="ts">
	import ProductBadges from './ProductBadges.svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { Heart } from '@lucide/svelte';
	import { formatMoney } from '#lib/money';
	import { shopLogoUrl } from '#lib/shop';
	import type { ProductListOut, ShopConfigOut } from '#lib/api/types';
	import { m } from '#lib/paraglide/messages';

	let {
		product,
		priority = false,
		lcp = false
	}: { product: ProductListOut; priority?: boolean; lcp?: boolean } = $props();

	const img = $derived(product.images?.[0]);
	const href = $derived(`/p/${product.slug}`);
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
			if (res.ok) await invalidateAll();
		} finally {
			favBusy = false;
		}
	}
</script>

<div class="group relative">
	<div class="relative">
		<a class="block rounded-xl focus:outline-hidden" {href} tabindex="-1" aria-hidden="true">
			{#if img}
				<picture>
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
						class="aspect-square w-full rounded-xl bg-surface object-cover"
					/>
				</picture>
			{:else}
				<div
					class="flex aspect-square w-full items-center justify-center rounded-xl bg-surface p-8"
				>
					<img
						src={logoUrl}
						alt={product.name}
						width="240"
						height="120"
						loading="lazy"
						decoding="async"
						class="max-h-full max-w-full object-contain opacity-80"
					/>
				</div>
			{/if}
		</a>

		<!-- Mėgstamų toggle (produkto lygmuo — default variantas sprendžiamas BE) -->
		<div class="absolute top-0 inset-e-0 z-10 pt-2 pe-2">
			<button
				type="button"
				onclick={toggleFav}
				disabled={favBusy}
				aria-pressed={isFav}
				title={isFav ? m.fav_remove() : m.fav_add()}
				class="size-6 flex justify-center items-center gap-x-1 rounded-full text-xs bg-layer text-layer-foreground hover:bg-layer-hover disabled:opacity-50 disabled:pointer-events-none"
			>
				<Heart class="shrink-0 size-3.5 {isFav ? 'fill-current text-destructive' : ''}" />
				<span class="sr-only">{m.nav_favorites()}</span>
			</button>
		</div>

		{#if product.has_video}
			<div class="absolute bottom-2 start-2 pointer-events-none" title="Video">
				<span
					class="size-7 inline-flex items-center justify-center rounded-lg bg-[#FF0000] text-white shadow-sm"
				>
					<svg class="size-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
						<path d="M8 5.5v13l11-6.5z" />
					</svg>
					<span class="sr-only">Video</span>
				</span>
			</div>
		{/if}

		{#if product.discount_percent || product.labels?.length || product.badges?.length}
			<div class="absolute top-0 inset-s-0 pt-2 ps-2 pointer-events-none">
				<div class="flex flex-col items-start gap-y-1">
					<ProductBadges badges={product.badges} />
					{#if product.labels?.includes('new') && !product.badges?.length}
						<p>
							<span
								class="py-0.5 px-2 inline-flex items-center gap-x-1.5 text-xs font-medium bg-primary-100 text-primary-800 rounded-full dark:bg-primary-600 dark:text-white"
							>
								{m.badge_new()}
							</span>
						</p>
					{/if}
					{#if product.discount_percent}
						<p>
							<span
								class="py-1 ps-1.5 pe-2 bg-layer font-medium text-xs text-layer-foreground rounded-full shadow-2xs"
							>
								-{product.discount_percent}%
							</span>
						</p>
					{/if}

				</div>
			</div>
		{/if}
	</div>

	<a class="after:z-1 after:absolute after:inset-0" {href} aria-label={product.name}></a>

	<div class="pt-3">
		{#if product.brand}
			<p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
				{product.brand.name}
			</p>
		{/if}
		<a {href} class="block text-sm md:text-base text-foreground line-clamp-2">{product.name}</a>
		{#if product.category}
			<p class="mt-2 text-sm text-muted-foreground-1">{product.category.name}</p>
		{/if}

		<p class="mt-1 text-sm">
			{#if product.compare_at_price}
				<span class="text-sm text-muted-foreground-1">
					<s>{formatMoney(product.compare_at_price)}</s>
				</span>
				<span class="text-sm text-destructive">
					{product.price_to ? m.ui_price_from({ price: formatMoney(product.price) }) : formatMoney(product.price)}
				</span>
			{:else}
				<span class="font-medium text-sm text-foreground">
					{product.price_to ? m.ui_price_from({ price: formatMoney(product.price) }) : formatMoney(product.price)}
				</span>
			{/if}
		</p>
	</div>
</div>
