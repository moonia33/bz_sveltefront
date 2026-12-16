<script lang="ts">
	import { shopName } from '#lib/shop';
	import CatalogPage from '#lib/components/shop/CatalogPage.svelte';
	import { m } from '#lib/paraglide/messages';
	import { jsonLd } from '#lib/seo';
	import { lh } from '#lib/i18n/instance';
	import type { Snapshot } from './$types';

	let { data } = $props();
	let catalog = $state<ReturnType<typeof CatalogPage> | undefined>();
	export const snapshot: Snapshot = {
		capture: () => catalog?.capture(),
		restore: (v) => catalog?.restore(v)
	};
	const title = $derived(`${data.title} — ${shopName(data.shopConfig)}`);
	const canonical = $derived(`${data.origin}${data.pathname}`);
	const breadcrumbLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: m.ui_home(), item: `${data.origin}/` },
				{ '@type': 'ListItem', position: 2, name: m.coll_title(), item: `${data.origin}${lh('/kolekcijos')}` },
				{ '@type': 'ListItem', position: 3, name: data.title, item: canonical }
			]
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
	<meta property="og:url" content={canonical} />
	{@html breadcrumbLd}
</svelte:head>

<CatalogPage
	bind:this={catalog}
	title={data.title}
	description={data.description}
	products={data.products}
	facets={data.facets}
	params={new URLSearchParams(data.params)}
	pathname={data.pathname}
	fixedParams={{ group_code: data.group.code }}
	hiddenFacets={['groups']}
	heroUrl={data.group.hero_image_url ?? undefined}
	heroImage={data.group.hero_image}
	breadcrumbs={[
		{ name: m.ui_home(), href: '/' },
		{ name: m.coll_title(), href: lh('/kolekcijos') },
		{ name: data.title }
	]}
/>
