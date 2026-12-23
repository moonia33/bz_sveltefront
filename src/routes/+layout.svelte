<script lang="ts">
	import Header from '#lib/components/layout/Header.svelte';
	import Footer from '#lib/components/layout/Footer.svelte';
	import BackToTop from '#lib/components/ui/BackToTop.svelte';
	import NavProgress from '#lib/components/ui/NavProgress.svelte';
	import Toasts from '#lib/components/ui/Toasts.svelte';
	import CookieBanner from '#lib/components/consent/CookieBanner.svelte';
	import { consentHeadScript, trackingConfig } from '#lib/consent';
	import LegalReconsent from '#lib/components/account/LegalReconsent.svelte';
	import Hreflang from '#lib/components/seo/Hreflang.svelte';
	import { attachCopyAttribution } from '#lib/copyAttribution';
	import { shopName } from '#lib/shop';
	import { m } from '#lib/paraglide/messages';
	import './layout.css';
	import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';

	let { data, children } = $props();

	const tracking = $derived(trackingConfig(data.shopConfig));

	$effect(() =>
		attachCopyAttribution(() => ({
			label: m.copy_source_label(),
			siteName: shopName(data.shopConfig)
		}))
	);
</script>

<svelte:head>
	<!-- Šriftas iš karto: be swap'o nėra layout shift (CLS). -->
	<link rel="preload" as="font" type="font/woff2" href={interLatin} crossorigin="anonymous" />
	{#if data.shopConfig?.favicon_url}
		<link rel="icon" type="image/png" href={data.shopConfig.favicon_url} />
		<link rel="apple-touch-icon" href={data.shopConfig.favicon_url} />
	{/if}
	{@html consentHeadScript(tracking)}
</svelte:head>

<Hreflang />

{#if tracking.gtm}
	<noscript>
		<iframe
			src="https://www.googletagmanager.com/ns.html?id={tracking.gtm}"
			height="0"
			width="0"
			style="display:none;visibility:hidden"
			title="Google Tag Manager"
		></iframe>
	</noscript>
{/if}

<div class="flex min-h-screen flex-col pb-14 md:pb-0">
	<Header
		categories={data.categories}
		cart={data.cart}
		me={data.me}
		favoriteCount={data.favorite_count}
		navigation={data.navigation}
		shopConfig={data.shopConfig}
	/>
	<main id="content" class="grow">
		{@render children()}
	</main>
	<Footer categories={data.categories} navigation={data.navigation} shopConfig={data.shopConfig} />
	<BackToTop />
	<NavProgress />
	<Toasts />
	<CookieBanner
		version={tracking.version}
		initial={data.cookieConsent}
		privacyUrl={data.shopConfig?.privacy_url || '/info/privatumas'}
	/>
	{#if data.me?.legal_pending?.length}
		<LegalReconsent pending={data.me.legal_pending} account={data.me.email} />
	{/if}
</div>
