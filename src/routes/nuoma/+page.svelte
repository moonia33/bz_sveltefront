<script lang="ts">
	import { Store } from '@lucide/svelte';
	import { lh } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';
	import { money } from '#lib/api/rentals';
	import { shopName } from '#lib/shop';
	import { jsonLd } from '#lib/seo';

	let { data } = $props();
	const canonical = $derived(`${data.origin}/nuoma`);
	const listLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'ItemList',
			name: m.rent_title(),
			itemListElement: data.items.map((it, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				url: `${data.origin}/nuoma/${it.slug}`,
				name: it.name
			}))
		})
	);
</script>

<svelte:head>
	<title>{m.rent_title()} — {shopName(data.shopConfig)}</title>
	<meta name="description" content={m.rent_desc()} />
	<link rel="canonical" href={canonical} />
	<meta property="og:title" content={`${m.rent_title()} — ${shopName(data.shopConfig)}`} />
	<meta property="og:description" content={m.rent_desc()} />
	<meta property="og:url" content={canonical} />
	{#if data.items[0]?.image}<meta property="og:image" content={data.items[0].image.url} />{/if}
	{@html listLd}
</svelte:head>

<div class="mx-auto w-full max-w-340 px-4 py-10 sm:px-6 lg:px-8">
	<h1 class="text-2xl font-bold text-foreground sm:text-3xl">{m.rent_title()}</h1>
	<p class="mt-2 max-w-2xl text-sm text-muted-foreground-1">{m.rent_desc()}</p>
	<p class="mt-3 inline-flex items-center gap-x-2 text-sm text-foreground">
		<Store class="size-4 text-primary" />
		{m.rent_hours({ days: m.rent_workdays(), from: data.settings.open_time, to: data.settings.close_time, address: data.settings.pickup_address })}
	</p>

	{#if !data.items.length}
		<p class="mt-10 text-muted-foreground-1">{m.rent_empty()}</p>
	{:else}
		<div class="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{#each data.items as it (it.id)}
				<a href={lh(`/nuoma/${it.slug}`)} class="group flex flex-col overflow-hidden rounded-xl border border-card-line bg-card transition hover:shadow-md focus:outline-hidden">
					<div class="aspect-4/3 overflow-hidden bg-surface">
						{#if it.image}
							<img src={it.image.url} alt={it.image.alt || it.name} loading="lazy" class="size-full object-cover transition duration-300 group-hover:scale-105" />
						{/if}
					</div>
					<div class="flex flex-1 flex-col p-5">
						<h2 class="font-semibold text-foreground group-hover:text-primary">{it.name}</h2>
						{#if it.short_description}<p class="mt-1 line-clamp-2 text-sm text-muted-foreground-1">{it.short_description}</p>{/if}
						<div class="mt-auto flex items-end justify-between pt-4">
							{#if it.from_price_gross}<span class="text-lg font-semibold text-foreground">{m.rent_from({ price: money(it.from_price_gross) })}</span>{/if}
							<span class="text-xs text-muted-foreground-1">{m.rent_deposit({ amount: money(it.deposit_gross) })}</span>
						</div>
					</div>
				</a>
			{/each}
		</div>
	{/if}
</div>
