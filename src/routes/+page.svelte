<script lang="ts">
	import { marked } from 'marked';
	import { ShieldCheck, Truck, Undo2 } from '@lucide/svelte';
	import BlogPostCard from '#lib/components/blog/BlogPostCard.svelte';
	import HeroCarousel from '#lib/components/home/HeroCarousel.svelte';
	import ActivityTiles from '#lib/components/shop/ActivityTiles.svelte';
	import MissingFeature from '#lib/components/ui/MissingFeature.svelte';
	import ProductRow from '#lib/components/ui/ProductRow.svelte';
	import type { HomeSlide } from '#lib/api/endpoints';
	import type { CategoryOut, ProductListOut } from '#lib/api/types';
	import { lh } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';
	import { jsonLd } from '#lib/seo';
	import { shopName } from '#lib/shop';

	let { data } = $props();

	const brand = $derived(shopName(data.shopConfig));
	const home = $derived(data.home);
	const sections = $derived(home?.sections ?? []);
	const title = $derived(home?.seo_title || data.shopConfig?.default_title || m.home_title({ shop: brand }));
	const description = $derived(
		home?.seo_description ||
			m.home_desc()
	);
	const canonical = $derived(`${data.origin}/`);

	const heroSlides = $derived(
		sections
			.filter((s) => s.type === 'hero')
			.flatMap((s) => (s.payload?.slides ?? []) as HomeSlide[])
	);
	const hasHeroH1 = $derived(Boolean(heroSlides[0]?.title));
	const ogImage = $derived(heroSlides[0]?.image?.src || '');
	const hasProductGrid = $derived(
		sections.some((s) => s.type === 'product_grid' && (s.items?.length ?? 0) > 0)
	);

	const homeJsonLd = $derived({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'Organization',
				name: brand,
				url: canonical
			},
			{
				'@type': 'WebSite',
				name: brand,
				url: canonical,
				potentialAction: {
					'@type': 'SearchAction',
					target: `${data.origin}${lh('/katalogas')}?q={search_term_string}`,
					'query-input': 'required name=search_term_string'
				}
			}
		]
	});

	let nlEmail = $state('');
	let nlState = $state<'idle' | 'busy' | 'ok' | 'err'>('idle');
	let nlMsg = $state('');

	async function subscribeHome(e: SubmitEvent) {
		e.preventDefault();
		if (nlState === 'busy' || !nlEmail.trim()) return;
		nlState = 'busy';
		nlMsg = '';
		try {
			const res = await fetch('/api/v1/newsletter/subscribe', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email: nlEmail.trim(), source: 'home' })
			});
			const body = await res.json().catch(() => null);
			if (!res.ok) {
				nlState = 'err';
				nlMsg = body?.detail || m.newsletter_fail();
			} else {
				nlState = 'ok';
				nlEmail = '';
				nlMsg = m.newsletter_ok();
			}
		} catch {
			nlState = 'err';
			nlMsg = m.newsletter_fail();
		}
	}

	function productGridHref(payload: Record<string, unknown>): string {
		const source = payload?.source;
		if (!source || typeof source !== 'object') return '/katalogas';
		const p = new URLSearchParams();
		for (const k of ['category_slug', 'brand_slug', 'group_code', 'q', 'sort']) {
			const v = (source as Record<string, unknown>)[k];
			if (v != null && v !== '') p.set(k, String(v));
		}
		const s = p.toString();
		return s ? `/katalogas?${s}` : '/katalogas';
	}

	function md(payload: Record<string, unknown>): string {
		return marked.parse(String(payload?.markdown ?? ''), { async: false });
	}

	function initials(name: string): string {
		return (
			name
				.split(/\s+/)
				.filter(Boolean)
				.slice(0, 2)
				.map((w) => w[0])
				.join('')
				.toUpperCase() || '·'
		);
	}
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	<meta name="robots" content="index,follow" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:url" content={canonical} />
	{#if ogImage}
		<meta property="og:image" content={ogImage} />
	{/if}
	{@html jsonLd(homeJsonLd)}
</svelte:head>

{#if sections.length}
	{#if !hasHeroH1}
		<h1 class="sr-only">{title}</h1>
	{/if}
	{#each sections as section, i (i)}
		{#if section.type === 'hero'}
			<div class="pt-4 sm:pt-6 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
				<HeroCarousel slides={(section.payload?.slides ?? []) as HomeSlide[]} />
			</div>
		{:else if section.type === 'category_grid'}
			{@const items = (section.items ?? []) as unknown as CategoryOut[]}
			{#if items.length}
				<div class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
					{#if section.payload?.title}
						<h2 class="mb-6 font-semibold text-xl md:text-2xl text-center text-foreground">
							{String(section.payload.title)}
						</h2>
					{/if}
					<div class="flex flex-wrap justify-center gap-y-5 gap-x-3 md:gap-x-5">
						{#each items as item (item.id)}
							{@const img = item.menu_icon_url ?? item.hero_image_url}
							<a
								class="group relative block w-16 sm:w-20 lg:w-24 text-center focus:outline-hidden"
								href={lh(`/k/${item.slug}`)}
							>
								{#if img}
									<img
										class="size-16 sm:size-20 lg:size-24 mx-auto object-cover bg-surface rounded-full ring-2 ring-offset-4 ring-offset-layer ring-transparent group-hover:ring-line-3"
										src={img}
										alt={item.name}
										width="96"
										height="96"
										loading="lazy"
										decoding="async"
									/>
								{:else}
									<span
										class="size-16 sm:size-20 lg:size-24 mx-auto inline-flex items-center justify-center bg-surface rounded-full ring-2 ring-offset-4 ring-offset-layer ring-transparent group-hover:ring-line-3 font-semibold text-lg text-surface-foreground"
										>{initials(item.name)}</span
									>
								{/if}
								<span class="mt-3 block text-sm break-words text-foreground">{item.name}</span>
							</a>
						{/each}
					</div>
				</div>
			{/if}
		{:else if section.type === 'product_grid'}
			{@const products = (section.items ?? []) as unknown as ProductListOut[]}
			{#if products.length}
				<div class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
					<ProductRow
						{products}
						title={String(section.payload?.title ?? '') || undefined}
						href={lh(productGridHref(section.payload ?? {}))}
					/>
				</div>
			{/if}
		{:else if section.type === 'rich_text'}
			<div class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
				<div class="prose max-w-none dark:prose-invert">
					{@html md(section.payload ?? {})}
				</div>
			</div>
		{:else if section.type === 'newsletter'}
			<div class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
				<div class="max-w-md mx-auto">
					<div class="mb-2 flex items-center justify-center gap-x-2">
						<label for="home-newsletter" class="font-medium text-foreground"
							>{String(section.payload?.title ?? m.nl_subscribe_title())}</label
						>
					</div>
					<form class="flex items-center gap-2" onsubmit={subscribeHome}>
						<input
							id="home-newsletter"
							type="email"
							required
							bind:value={nlEmail}
							disabled={nlState === 'busy'}
							placeholder={String(section.payload?.placeholder ?? m.nl_email_ph())}
							class="py-3 px-4 block w-full bg-layer border border-layer-line rounded-lg sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-primary-focus focus-visible:ring-2 focus-visible:ring-primary-focus/25"
						/>
						<button
							type="submit"
							disabled={nlState === 'busy'}
							class="py-3 px-4 whitespace-nowrap inline-flex justify-center items-center gap-x-2 sm:text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
							>{m.nl_subscribe()}</button
						>
					</form>
					{#if nlMsg}
						<p
							role={nlState === 'err' ? 'alert' : 'status'}
							class="mt-2 text-center text-xs {nlState === 'err'
								? 'text-destructive'
								: 'text-muted-foreground-1'}"
						>
							{nlMsg}
						</p>
					{/if}
				</div>
			</div>
		{:else}
			<div class="pt-10 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
				<MissingFeature feature={'Home sekcija: ' + section.type} />
			</div>
		{/if}
	{/each}
	{#if !hasProductGrid && data.newest?.items?.length}
		<div class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
			<ProductRow
				products={data.newest.items}
				title={m.home_newest()}
				href={lh('/katalogas?sort=-created')}
			/>
		</div>
	{/if}
{:else}
	<!-- Fallback: homebuilder page not configured -->
	<div class="pt-4 sm:pt-6 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
		<div
			class="h-64 md:h-96 rounded-xl bg-linear-to-r from-primary-800 to-primary-950 flex flex-col justify-center items-center text-center px-6"
		>
			<h1 class="font-semibold text-3xl sm:text-4xl lg:text-5xl text-white">{brand}</h1>
			<p class="mt-3 max-w-xl text-sm md:text-base text-white/85">
				{m.home_tagline()}
			</p>
			<a
				href={lh('/katalogas')}
				class="mt-5 md:mt-8 text-sm md:text-base text-white underline underline-offset-4 hover:text-white/80 focus:outline-hidden focus:text-white/80"
				>{m.home_to_catalog()}</a
			>
		</div>
		<div class="mt-4">
			<MissingFeature
				feature="Pradžios puslapio turinys"
				endpoint="GET /home (homebuilder nekonfigūruotas)"
			/>
		</div>
	</div>
	{#if data.newest?.items?.filter((p) => (p.images?.length ?? 0) > 0).length}
		<div class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
			<ProductRow
				products={data.newest.items.filter((p) => (p.images?.length ?? 0) > 0)}
				title={m.home_newest()}
				href={lh('/katalogas?sort=-created')}
			/>
		</div>
	{/if}
{/if}

{#each data.activityAreas as area (area.code)}
	<section class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
		<div class="flex items-baseline justify-between gap-3">
			<h2 class="font-semibold text-xl md:text-2xl text-foreground">{area.name}</h2>
			<a
				href={lh(`/veiklos/${area.slug || area.code}`)}
				class="text-sm text-muted-foreground-1 hover:text-foreground">{m.all_products()}</a
			>
		</div>
		<ActivityTiles class="mt-4" activities={area.children.filter((c) => c.visible)} />
	</section>
{/each}

{#if data.recentlyViewed.length}
	<div class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
		<ProductRow products={data.recentlyViewed} title={m.home_recent()} />
	</div>
{/if}

{#if data.blogPosts?.results?.length}
	<section class="pt-14 lg:pt-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
		<div class="flex items-baseline justify-between gap-3">
			<h2 class="font-semibold text-xl md:text-2xl text-foreground">{m.home_blog_title()}</h2>
			<a
				href={lh('/patarimai')}
				class="text-sm text-muted-foreground-1 hover:text-foreground">{m.home_blog_all()}</a
			>
		</div>
		<div class="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
			{#each data.blogPosts.results as post (post.id)}
				<BlogPostCard {post} />
			{/each}
		</div>
	</section>
{/if}

<!-- USP icon section -->
<div class="py-14 lg:py-20 w-full max-w-340 px-4 sm:px-6 lg:px-8 mx-auto">
	<div class="grid grid-cols-1 md:grid-cols-3 gap-y-10 gap-x-4">
		<div class="max-w-xs lg:max-w-full mx-auto text-center lg:px-4 xl:px-10">
			<ShieldCheck class="shrink-0 size-7 mx-auto text-foreground" stroke-width="1.5" />
			<p class="mt-3 font-medium text-foreground">{m.pdp_secure_payment()}</p>
			<p class="mt-2 text-sm text-muted-foreground-1">
				{m.home_secure_desc()}
			</p>
		</div>
		<div class="max-w-xs lg:max-w-full mx-auto text-center lg:px-4 xl:px-10">
			<Truck class="shrink-0 size-7 mx-auto text-foreground" stroke-width="1.5" />
			<p class="mt-3 font-medium text-foreground">{m.home_free_ship()}</p>
			<p class="mt-2 text-sm text-muted-foreground-1">
				{m.home_free_ship_desc()}
			</p>
		</div>
		<div class="max-w-xs lg:max-w-full mx-auto text-center lg:px-4 xl:px-10">
			<Undo2 class="shrink-0 size-7 mx-auto text-foreground" stroke-width="1.5" />
			<p class="mt-3 font-medium text-foreground">{m.home_returns()}</p>
			<p class="mt-2 text-sm text-muted-foreground-1">
				{m.home_returns_desc()}
			</p>
		</div>
	</div>
</div>
<!-- End USP icon section -->
