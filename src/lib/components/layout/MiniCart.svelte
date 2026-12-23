<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { Minus, Plus, Trash2, X } from '@lucide/svelte';
	import { formatMoney } from '#lib/money';
	import type { CartOut } from '#lib/api/types';
	import Overlay from '#lib/components/ui/Overlay.svelte';
	import { m } from '#lib/paraglide/messages';
	import { lh } from '#lib/i18n/instance';
	import { pushToast } from '#lib/toast';
	import { cartItemToGa4Item, trackAddToCart, trackRemoveFromCart } from '#lib/analytics';

	let {
		open = $bindable(false),
		cart = null
	}: {
		open?: boolean;
		cart?: CartOut | null;
	} = $props();

	const count = $derived(cart?.items?.reduce((s, i) => s + i.qty, 0) ?? 0);
	let busyId = $state<number | null>(null);

	async function updateQty(itemId: number, qty: number) {
		if (busyId !== null) return;
		const existing = cart?.items?.find((i) => i.id === itemId);
		const delta = existing ? qty - existing.qty : 0;
		busyId = itemId;
		try {
			const res =
				qty <= 0
					? await fetch(`/api/v1/checkout/cart/items/${itemId}`, {
							method: 'DELETE',
							credentials: 'include'
						})
					: await fetch(`/api/v1/checkout/cart/items/${itemId}`, {
							method: 'PATCH',
							credentials: 'include',
							headers: { 'Content-Type': 'application/json' },
							body: JSON.stringify({ qty })
						});
			if (res.ok) {
				if (existing) {
					const cur = existing.unit_price?.currency || cart?.currency || 'EUR';
					if (qty <= 0 || delta < 0) {
						const removedQty = qty <= 0 ? existing.qty : Math.abs(delta);
						trackRemoveFromCart(cartItemToGa4Item(existing, removedQty), cur);
					} else if (delta > 0) {
						trackAddToCart(cartItemToGa4Item(existing, delta), cur);
					}
				}
				await invalidateAll();
			} else {
				const err = await res.json().catch(() => null);
				pushToast(err?.detail || m.cart_update_failed(), 'error');
				if (res.status === 404 || res.status === 401) {
					await invalidateAll();
				}
			}
		} catch {
			pushToast(m.cart_update_failed(), 'error');
		} finally {
			busyId = null;
		}
	}
</script>

<Overlay bind:open side="end" label={m.nav_cart()}>
	<div class="py-3 px-6 flex justify-between items-center border-b border-overlay-divider">
		<h2 class="font-medium text-foreground">{m.cart_title_count({ count })}</h2>
		<button
			type="button"
			onclick={() => (open = false)}
			class="py-1.5 px-2 inline-flex justify-center items-center gap-x-1 rounded-full bg-layer border border-layer-line text-xs text-foreground hover:bg-muted-hover focus:outline-hidden focus:bg-muted-focus"
		>
			<span class="hidden lg:block">Esc</span>
			<span class="block lg:hidden">{m.ui_close()}</span>
			<X class="shrink-0 size-4" />
		</button>
	</div>

	<div class="h-full overflow-y-auto">
		{#if cart?.items?.length}
			<div class="p-6 divide-y divide-line-1">
				{#each cart.items as item (item.id)}
					{@const optSummary = item.options?.map((o) => o.option_value_label).join(' · ') ?? ''}
					{@const showVariantName =
						Boolean(item.variant_name) &&
						item.variant_name !== item.name &&
						item.variant_name !== optSummary}
					<div class="flex gap-x-4 py-5 first:pt-0 last:pb-0">
						{#if item.image}
							<a
								href={lh(`/p/${item.product_slug}`)}
								onclick={() => (open = false)}
								class="shrink-0 rounded-lg border border-card-line bg-surface/70 p-1.5 dark:bg-white/95"
							>
								<picture>
									{#if item.image.avif_url}<source srcset={item.image.avif_url} type="image/avif" />{/if}
									{#if item.image.webp_url}<source srcset={item.image.webp_url} type="image/webp" />{/if}
									<img
										src={item.image.url}
										alt={item.image.alt_text || item.name}
										width="64"
										height="64"
										loading="lazy"
										decoding="async"
										class="size-14 object-contain mix-blend-multiply dark:mix-blend-normal"
									/>
								</picture>
							</a>
						{/if}
						<div class="grow flex flex-col min-w-0">
							<div class="flex items-start justify-between gap-2">
								<p class="text-sm font-medium text-foreground">
									{#if item.product_slug}
										<a
											href={lh(`/p/${item.product_slug}`)}
											onclick={() => (open = false)}
											class="hover:underline underline-offset-4">{item.name}</a
										>
									{:else}
										{item.name}
									{/if}
								</p>
								<button
									type="button"
									disabled={busyId === item.id}
									onclick={() => updateQty(item.id, 0)}
									aria-label={m.ui_remove()}
									class="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground-1 transition-colors hover:bg-layer-hover hover:text-destructive disabled:opacity-50"
								>
									<Trash2 class="size-3.5" />
								</button>
							</div>
							{#if showVariantName}
								<p class="mt-0.5 text-xs text-muted-foreground-2">{item.variant_name}</p>
							{/if}
							{#if item.options?.length}
								<p class="mt-0.5 text-xs text-muted-foreground-1">
									{#each item.options as opt, oi}
										{opt.option_type_name}: {opt.option_value_label}{oi < item.options.length - 1 ? ' · ' : ''}
									{/each}
								</p>
							{/if}
							<div class="mt-2.5 flex items-center justify-between gap-2">
								<div class="inline-flex items-center rounded-lg border border-layer-line bg-layer">
									<button
										type="button"
										disabled={busyId === item.id}
										onclick={() => updateQty(item.id, item.qty - 1)}
										aria-label="−"
										class="inline-flex size-7 items-center justify-center text-muted-foreground-1 hover:text-foreground disabled:opacity-50"
									>
										<Minus class="size-3.5" />
									</button>
									<span class="min-w-6 text-center text-xs font-medium text-foreground"
										>{item.qty}</span
									>
									<button
										type="button"
										disabled={busyId === item.id}
										onclick={() => updateQty(item.id, item.qty + 1)}
										aria-label="+"
										class="inline-flex size-7 items-center justify-center text-muted-foreground-1 hover:text-foreground disabled:opacity-50"
									>
										<Plus class="size-3.5" />
									</button>
								</div>
								<span class="text-sm font-semibold text-foreground"
									>{formatMoney(item.line_total)}</span
								>
							</div>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="p-6 text-center">
				<p class="text-sm text-muted-foreground-1">{m.cart_empty()}</p>
				<a
					href={lh('/katalogas')}
					onclick={() => (open = false)}
					class="mt-3 inline-flex items-center text-sm text-foreground underline underline-offset-4 hover:text-primary-hover"
					>{m.nav_to_catalog()}</a
				>
			</div>
		{/if}
	</div>

	{#if cart?.items?.length}
		<div class="py-4 px-6 border-t border-overlay-divider space-y-2.5">
			<div class="flex justify-between items-center text-sm">
				<span class="text-muted-foreground-1">{m.cart_subtotal()}</span>
				<span class="text-base font-semibold text-foreground">{formatMoney(cart.items_total)}</span>
			</div>
			<a
				href={lh('/checkout')}
				onclick={() => (open = false)}
				class="w-full py-3 px-4 inline-flex justify-center items-center gap-x-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary-hover"
				>{m.cart_checkout()}</a
			>
			<a
				href={lh('/krepselis')}
				onclick={() => (open = false)}
				class="w-full py-2.5 px-4 inline-flex justify-center items-center gap-x-2 text-sm font-medium rounded-lg border border-layer-line bg-layer text-layer-foreground transition-colors hover:bg-layer-hover"
				>{m.cart_view()}</a
			>
		</div>
	{/if}
</Overlay>
