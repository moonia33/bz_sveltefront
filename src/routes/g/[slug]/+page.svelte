<script lang="ts">
	import CatalogPage from '#lib/components/shop/CatalogPage.svelte';
	import { lh } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';
	import { jsonLd } from '#lib/seo';
	import { shopName } from '#lib/shop';
	import type { Snapshot } from './$types';

	let { data } = $props();
	let catalog = $state<ReturnType<typeof CatalogPage> | undefined>();
	export const snapshot: Snapshot = {
		capture: () => catalog?.capture(),
		restore: (v) => catalog?.restore(v)
	};

	const brand = $derived(data.brand);
	const title = $derived(
		data.seoTitle
			? `${data.seoTitle} — ${shopName(data.shopConfig)}`
			: `${brand.name} — ${shopName(data.shopConfig)}`
	);
	const canonical = $derived(`${data.origin}${data.pathname}`);
	const breadcrumbLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: m.ui_home(), item: `${data.origin}/` },
				{ '@type': 'ListItem', position: 2, name: m.brands_title(), item: `${data.origin}${lh('/gamintojai')}` },
				{ '@type': 'ListItem', position: 3, name: brand.name, item: canonical }
			]
		})
	);
	const brandLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'Brand',
			name: brand.name,
			...(data.logoUrl ? { logo: data.logoUrl } : {}),
			url: canonical
		})
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={data.description} />
	<link rel="canonical" href={canonical} />
	{#if data.noindex}
		<meta name="robots" content={data.nofollow ? 'noindex, nofollow' : 'noindex, follow'} />
	{/if}
	<meta property="og:title" content={title} />
	<meta property="og:description" content={data.description} />
	<meta property="og:type" content="website" />
	<meta property="og:url" content={canonical} />
	{@html breadcrumbLd}
	{@html brandLd}
</svelte:head>

<CatalogPage
	bind:this={catalog}
	title={data.title}
	logoUrl={data.logoUrl ?? undefined}
	description={data.description}
	products={data.products}
	facets={data.facets}
	params={new URLSearchParams(data.params)}
	pathname={data.pathname}
	fixedParams={{ brand_slug: brand.slug }}
	categoryFilter
	categoryPool={data.allCategories}
	hiddenFacets={['brands']}
	breadcrumbs={[
		{ name: m.ui_home(), href: '/' },
		{ name: m.brands_title(), href: lh('/gamintojai') },
		{ name: brand.name }
	]}
/>
