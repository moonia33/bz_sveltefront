<script lang="ts" module>
	// Dovanų kortelė – viena prekė (CMS meniu „/p/dovanu-kortele“).
	export const GIFT_CARD_PATH = '/p/dovanu-kortele';
</script>

<script lang="ts">
	import { page } from '$app/state';
	import CatalogPage from '#lib/components/shop/CatalogPage.svelte';
	import { lh } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';
	import { jsonLd } from '#lib/seo';
	import { shopName } from '#lib/shop';
	import type { ComponentProps } from 'svelte';

	type Tab = { href: string; label: string; current: boolean };
	type Crumb = { name: string; href?: string };

	let {
		data,
		fixedParams,
		defaultParams,
		parents = [],
		tabs = [],
		tabsLabel = '',
		...rest
	}: {
		data: {
			title: string;
			description: string;
			products: ComponentProps<typeof CatalogPage>['products'];
			facets: ComponentProps<typeof CatalogPage>['facets'];
			params: Record<string, string>;
			noindex: boolean;
			nofollow: boolean;
			origin: string;
			pathname: string;
		};
		fixedParams: Record<string, string>;
		defaultParams?: Record<string, string>;
		// Tarpiniai breadcrumb'ai tarp „Pradžia“ ir puslapio.
		parents?: Crumb[];
		tabs?: Tab[];
		tabsLabel?: string;
		hiddenFacets?: ComponentProps<typeof CatalogPage>['hiddenFacets'];
		heroUrl?: string;
		heroImage?: ComponentProps<typeof CatalogPage>['heroImage'];
	} = $props();

	let catalog = $state<ReturnType<typeof CatalogPage> | undefined>();
	export function capture() {
		return catalog?.capture();
	}
	export function restore(v: Parameters<NonNullable<typeof catalog>['restore']>[0]) {
		catalog?.restore(v);
	}

	const title = $derived(`${data.title} — ${shopName(page.data.shopConfig)}`);
	const canonical = $derived(`${data.origin}${data.pathname}`);
	const crumbs = $derived<Crumb[]>([
		{ name: m.ui_home(), href: '/' },
		...parents,
		{ name: data.title }
	]);
	const breadcrumbLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: crumbs.map((c, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				name: c.name,
				item: c.href ? `${data.origin}${lh(c.href)}` : canonical
			}))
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

{#snippet tabNav()}
	<nav aria-label={tabsLabel} class="flex gap-x-6 border-b border-layer-line">
		{#each tabs as t (t.href)}
			<a
				href={lh(t.href)}
				aria-current={t.current ? 'page' : undefined}
				class="-mb-px border-b-2 py-2.5 text-sm transition-colors {t.current
					? 'border-foreground font-medium text-foreground'
					: 'border-transparent text-muted-foreground-1 hover:text-foreground'}">{t.label}</a
			>
		{/each}
	</nav>
{/snippet}

<CatalogPage
	bind:this={catalog}
	title={data.title}
	description={data.description}
	products={data.products}
	facets={data.facets}
	params={new URLSearchParams(data.params)}
	pathname={data.pathname}
	{fixedParams}
	{defaultParams}
	breadcrumbs={crumbs.map((c) => (c.href ? { ...c, href: lh(c.href) } : c))}
	intro={tabs.length ? tabNav : undefined}
	{...rest}
/>
