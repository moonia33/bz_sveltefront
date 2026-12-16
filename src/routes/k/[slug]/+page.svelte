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

	const cat = $derived(data.category);
	const title = $derived(`${cat.seo_title || cat.name} — ${shopName(data.shopConfig)}`);
	const description = $derived(cat.seo_description || cat.description || m.cat_fallback_desc({ name: cat.name }));
	const canonical = $derived(`${data.origin}${data.pathname}`);

	const breadcrumbs = $derived<{ name: string; href?: string }[]>([
		{ name: m.ui_home(), href: '/' },
		{ name: m.flt_categories(), href: lh('/kategorijos') },
		...data.parentChain.map((c) => ({ name: c.name, href: `/k/${c.slug}` })),
		{ name: cat.name }
	]);

	const breadcrumbLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: breadcrumbs.map((b, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				name: b.name,
				item: `${data.origin}${b.href ?? data.pathname}`
			}))
		})
	);
	const itemListLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'ItemList',
			itemListElement: (data.products?.items ?? []).map((p, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				url: `${data.origin}/p/${p.slug}`,
				name: p.name,
				image: p.images?.[0]?.url
			}))
		})
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	{#if data.noindex}
		<meta name="robots" content={data.nofollow ? 'noindex, nofollow' : 'noindex, follow'} />
	{/if}
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:url" content={canonical} />
	{@html breadcrumbLd}
	{@html itemListLd}
</svelte:head>

<CatalogPage
	bind:this={catalog}
	title={cat.name}
	description={cat.description || undefined}
	products={data.products}
	facets={data.facets}
	params={new URLSearchParams(data.params)}
	pathname={data.pathname}
	{breadcrumbs}
	categoryChips={data.categoryChips}
	categoryLinks={data.categoryLinks}
	heroUrl={cat.hero_image_url || undefined}
	heroImage={cat.hero_image}
	chipPool={data.chipPool}
	fixedParams={{ category_slug: cat.slug }}
	listTemplate={cat.list_template}
/>
