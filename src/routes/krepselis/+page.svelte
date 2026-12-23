<script lang="ts">
	import { lh } from '#lib/i18n/instance';
	import { shopName } from '#lib/shop';
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { formatMoney } from '#lib/money';
	import { m } from '#lib/paraglide/messages';
	import { Heart, RotateCcw, ShieldCheck, ShoppingBag, Trash2, Truck } from '@lucide/svelte';
	import {
		cartItemToGa4Item,
		trackAddToCart,
		trackAddToWishlist,
		trackRemoveFromCart,
		trackViewCart
	} from '#lib/analytics';
	import type { CartItemOut } from '#lib/api/types';

	let { data, form } = $props();
	const cart = $derived(data.cart);
	const items = $derived(cart?.items ?? []);

	let viewCartTracked = false;
	$effect(() => {
		if (!viewCartTracked && cart?.items?.length) {
			viewCartTracked = true;
			trackViewCart(cart);
		}
	});

	// Eilutė, kuriai klausiama „perkelti į mėgstamas?" prieš šalinant.
	let confirmRemoveId = $state<number | null>(null);
	let couponCode = $state('');

	const removeEnhance = (itemId: number, moveToFav: boolean) => () => {
		const current = items.find((i) => i.id === itemId);
		const cur = current?.unit_price?.currency || cart?.currency || 'EUR';
		return async ({ result }: { result: { type: string } }) => {
			if (result.type === 'success') {
				if (current) {
					trackRemoveFromCart(cartItemToGa4Item(current, current.qty), cur);
					if (moveToFav) trackAddToWishlist(cartItemToGa4Item(current, 1), cur);
				}
				await invalidateAll();
			}
		};
	};

	const updateQtyEnhance = (itemId: number) => ({ formData }: { formData: FormData }) => {
		const current = items.find((i) => i.id === itemId);
		const nextQty = Number(formData.get('qty') ?? current?.qty ?? 0);
		const delta = current ? nextQty - current.qty : 0;
		const cur = current?.unit_price?.currency || cart?.currency || 'EUR';
		return async ({ result }: { result: { type: string } }) => {
			if (result.type === 'success') {
				if (current && delta > 0) trackAddToCart(cartItemToGa4Item(current, delta), cur);
				else if (current && delta < 0)
					trackRemoveFromCart(cartItemToGa4Item(current, Math.abs(delta)), cur);
				await invalidateAll();
			}
		};
	};

	const applyCoupon = () => {
		const c = couponCode.trim();
		if (c) goto(`/checkout?coupon=${encodeURIComponent(c)}`);
		else goto('/checkout');
	};
</script>

<svelte:head>
	<title>{m.nav_cart()} — {shopName(data.shopConfig)}</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<div class="mx-auto max-w-340 px-4 py-8 sm:px-6 lg:px-8">
	<h1 class="mb-6 text-2xl font-semibold tracking-tight text-foreground">{m.nav_cart()}</h1>

	{#if cart && items.length}
		<div class="grid grid-cols-1 gap-10 lg:grid-cols-3">
			<!-- Prekių sąrašas -->
			<div class="lg:col-span-2">
				<ul class="divide-y divide-line-2">
					{#each items as item (item.id)}
						<li class="flex gap-x-5 py-6 first:pt-0">
							<!-- Thumb -->
							<div class="relative shrink-0">
								<a href="/p/{item.product_slug}" class="block rounded-xl">
									{#if item.image}
										<picture>
											{#if item.image.avif_url}<source
													srcset={item.image.avif_url}
													type="image/avif"
												/>{/if}
											{#if item.image.webp_url}<source
													srcset={item.image.webp_url}
													type="image/webp"
												/>{/if}
											<img
												src={item.image.url}
												alt={item.image.alt_text || item.name}
												width="112"
												height="112"
												loading="lazy"
												decoding="async"
												class="size-24 rounded-xl border border-line-2 bg-surface object-cover sm:size-28"
											/>
										</picture>
									{:else}
										<div
											class="size-24 rounded-xl border border-line-2 bg-surface sm:size-28"
										></div>
									{/if}
								</a>
							</div>

							<!-- Info -->
							<div class="flex min-w-0 grow flex-col">
								<div class="flex items-start justify-between gap-x-3">
									<div class="min-w-0">
										<p class="text-sm font-medium text-foreground">
											<a href="/p/{item.product_slug}" class="hover:underline underline-offset-4"
												>{item.name}</a
											>
										</p>
										{#if item.variant_name && item.variant_name !== item.name}
											<p class="mt-0.5 text-sm text-muted-foreground-2">
												{item.variant_name}
											</p>
										{/if}
										<p class="mt-1 text-sm text-muted-foreground-1">
											{#if item.compare_at_price}
												<s class="me-1">{formatMoney(item.compare_at_price)}</s>
											{/if}
											<span
												class={item.compare_at_price
													? 'font-semibold text-destructive'
													: 'font-medium text-foreground'}
												>{formatMoney(item.unit_price)}</span
											>
											<span class="text-xs"> {m.cart_per_unit()}</span>
										</p>
										{#if item.stock_available > 0 && item.stock_available <= Math.max(5, item.qty)}
											<p class="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
												{m.cart_low_stock({ count: item.stock_available })}
											</p>
										{/if}
									</div>

									<!-- Remove (su „į mėgstamas?" prompt'u) -->
									{#if confirmRemoveId === item.id}
										<span class="flex shrink-0 items-center gap-1.5 text-xs">
											<span class="text-muted-foreground-1"
												>{m.cart_move_to_fav()}</span
											>
											<form
												method="POST"
												action="?/fav_remove"
												use:enhance={removeEnhance(item.id, true)}
											>
												<input type="hidden" name="item_id" value={item.id} />
												<input
													type="hidden"
													name="variant_id"
													value={item.variant_id}
												/>
												<button
													type="submit"
													class="rounded-md bg-secondary px-2 py-1 font-medium text-secondary-foreground hover:bg-secondary-hover"
													>{m.ui_yes()}</button
												>
											</form>
											<form method="POST" action="?/remove" use:enhance={removeEnhance(item.id, false)}>
												<input type="hidden" name="item_id" value={item.id} />
												<button
													type="submit"
													class="rounded-md border border-layer-line bg-layer px-2 py-1 text-muted-foreground-1 hover:bg-layer-hover hover:text-foreground"
													>{m.ui_no()}</button
												>
											</form>
										</span>
									{:else}
										<button
											type="button"
											onclick={() => (confirmRemoveId = item.id)}
											class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground-1 transition-colors hover:bg-layer-hover hover:text-destructive"
											aria-label={m.ui_remove()}><Trash2 class="size-4" /></button
										>
									{/if}
								</div>

								<!-- Variantas + kiekis + remove -->
								<div class="mt-auto flex flex-wrap items-end gap-x-8 gap-y-2 pt-3">
									{#if item.options?.length}
										<div>
											<p class="text-xs text-muted-foreground-1">{m.cart_variant()}</p>
											<p class="mt-0.5 text-sm text-foreground">
												{#each item.options as opt, oi}
													{opt.option_value_label}{oi < item.options.length - 1
														? ' · '
														: ''}
												{/each}
											</p>
										</div>
									{/if}
									<div>
										<label for="cart-qty-{item.id}" class="block text-xs text-muted-foreground-1">{m.cart_qty()}</label>
										<form method="POST" action="?/update" use:enhance={updateQtyEnhance(item.id)} class="mt-0.5">
											<input type="hidden" name="item_id" value={item.id} />
											<select
												id="cart-qty-{item.id}"
												name="qty"
												aria-label="{m.cart_qty()} — {item.name}"
												onchange={(e) =>
													(e.target as HTMLSelectElement).form?.requestSubmit()}
												class="rounded-lg border border-layer-line bg-layer px-2.5 py-1.5 text-sm text-foreground"
											>
												{#each Array(Math.min(99, Math.max(10, item.qty))) as _, i}
													<option value={i + 1} selected={item.qty === i + 1}
														>{i + 1}</option
													>
												{/each}
											</select>
										</form>
									</div>
									<div class="ms-auto text-end">
										<p class="text-xs text-muted-foreground-1">{m.cart_line_total()}</p>
										<p class="mt-0.5 font-semibold text-foreground">
											{formatMoney(item.line_total)}
										</p>
									</div>
								</div>
							</div>
						</li>
					{/each}
				</ul>
			</div>

			<!-- Order summary -->
			<aside
				class="h-fit rounded-xl border border-card-line bg-surface p-6"
			>
				<h2 class="text-base font-semibold text-foreground">
					{m.cart_summary()}
				</h2>
				<dl class="mt-4 space-y-2.5 text-sm">
					<div class="flex justify-between">
						<dt class="text-muted-foreground-1">{m.cart_items()}</dt>
						<dd class="font-medium text-foreground">
							{formatMoney(cart.items_total)}
						</dd>
					</div>
					<div class="flex justify-between">
						<dt class="text-muted-foreground-1">{m.cart_shipping()}</dt>
						<dd class="text-muted-foreground-1">{m.cart_shipping_calc()}</dd>
					</div>
					<div>
						<dt><label for="cart-coupon" class="text-muted-foreground-1">{m.cart_coupon()}</label></dt>
						<dd class="mt-1.5">
							<div class="flex gap-2">
								<input
									id="cart-coupon"
									type="text"
									bind:value={couponCode}
									placeholder={m.cart_coupon_ph()}
									class="min-w-0 grow rounded-lg border border-layer-line bg-layer px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
								/>
								<button
									type="button"
									onclick={applyCoupon}
									class="shrink-0 rounded-lg border border-layer-line bg-layer px-3 py-2 text-sm font-medium text-layer-foreground hover:bg-layer-hover"
									>{m.cart_apply()}</button
								>
							</div>
						</dd>
					</div>
					<div
						class="flex justify-between border-t border-line-2 pt-3"
					>
						<dt class="font-semibold text-foreground">{m.cart_total()}</dt>
						<dd class="text-lg font-semibold text-foreground">
							{formatMoney(cart.items_total)}
						</dd>
					</div>
				</dl>

				{#if cart.delivery_window}
					<p class="mt-3 text-xs text-muted-foreground-1">
						{m.cart_eta({
							from: cart.delivery_window.min_date,
							to: cart.delivery_window.max_date
						})}
					</p>
				{/if}
				<a
					href="/checkout"
					class="mt-4 block rounded-lg bg-primary px-6 py-3 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
					>{m.cart_checkout()}</a
				>
			</aside>
		</div>

		<!-- Trust badges -->
		<div
			class="mt-12 grid grid-cols-1 gap-4 border-t border-line-2 pt-8 sm:grid-cols-3"
		>
			<div class="flex items-center gap-x-3">
				<ShieldCheck class="size-6 shrink-0 text-muted-foreground-1" />
				<div>
					<p class="text-sm font-medium text-foreground">
						{m.trust_secure()}
					</p>
					<p class="text-xs text-muted-foreground-1">
						{m.trust_secure_desc()}
					</p>
				</div>
			</div>
			<div class="flex items-center gap-x-3">
				<Truck class="size-6 shrink-0 text-muted-foreground-1" />
				<div>
					<p class="text-sm font-medium text-foreground">
						{m.trust_delivery()}
					</p>
					<p class="text-xs text-muted-foreground-1">
						{m.trust_delivery_desc()}
					</p>
				</div>
			</div>
			<div class="flex items-center gap-x-3">
				<RotateCcw class="size-6 shrink-0 text-muted-foreground-1" />
				<div>
					<p class="text-sm font-medium text-foreground">
						{m.trust_returns()}
					</p>
					<p class="text-xs text-muted-foreground-1">
						{m.trust_returns_desc()}
					</p>
				</div>
			</div>
		</div>
	{:else}
		<div
			class="rounded-xl border border-dashed border-line-3 bg-surface/40 py-20 text-center"
		>
			<ShoppingBag class="mx-auto size-12 text-muted-foreground-1" />
			<p class="mt-4 text-muted-foreground-1">{m.cart_empty()}</p>
			<a
				href={lh('/katalogas')}
				class="mt-4 inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
				>{m.cart_continue()}</a
			>
		</div>
	{/if}

	{#if form?.error}
		<p role="alert" class="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{form.error}</p>
	{/if}
</div>
