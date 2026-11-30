<script lang="ts">
	import { page } from '$app/state';
	import { DEFAULT_LOCALE, instanceLocale } from '#lib/i18n/instance';
	import { alternateUrls, OG_LOCALES, type AltPaths } from '#lib/seo/hreflang';

	// Puslapio load gali grąžinti `hreflang` (kalba → kelias). Dinaminiai route'ai
	// be jo nerodo alternatyvų: kitos kalbos slug'as gali skirtis.
	const links = $derived.by(() => {
		if (page.status !== 200) return [];
		const locales = page.data.shopConfig?.locales ?? [];
		if (locales.length < 2) return [];
		const paths = page.data.hreflang as AltPaths | null | undefined;
		if (paths === undefined && page.route.id?.includes('[')) return [];
		return alternateUrls(locales, paths ?? null, page.url.pathname, page.url.search);
	});
	const xDefault = $derived(links.find((l) => l.language_code === DEFAULT_LOCALE));
	const current = instanceLocale();
</script>

<svelte:head>
	<meta property="og:locale" content={OG_LOCALES[current] ?? current} />
	{#each links as l (l.language_code)}
		<link rel="alternate" hreflang={l.language_code} href={l.href} />
		{#if l.language_code !== current && OG_LOCALES[l.language_code]}
			<meta property="og:locale:alternate" content={OG_LOCALES[l.language_code]} />
		{/if}
	{/each}
	{#if xDefault}
		<link rel="alternate" hreflang="x-default" href={xDefault.href} />
	{/if}
</svelte:head>
